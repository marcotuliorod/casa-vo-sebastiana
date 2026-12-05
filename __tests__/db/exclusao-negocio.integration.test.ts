// @vitest-environment node
// Exclusão definitiva 90 dias depois de desligado, contra Postgres real: o negócio
// vencido some com todos os dados; o que ainda está no prazo fica. (A Casa não é
// mexida aqui: os outros testes usam ela ao mesmo tempo.)
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq, inArray } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'
import { apagarNegociosEncerrados } from '@/lib/negocio/exclusao'

const DATABASE_URL = process.env.DATABASE_URL
const DIA = 24 * 60 * 60 * 1000

describe.skipIf(!DATABASE_URL)('exclusão de negócio encerrado — integração com Postgres real', () => {
  let client: postgres.Sql
  let db: PostgresJsDatabase<typeof schema>
  const marca = `apagar-${Date.now()}`
  let vencidoId = ''
  let noPrazoId = ''

  async function negocioComDados(slug: string, desligadoHaDias: number): Promise<string> {
    const [negocio] = await db
      .insert(schema.negocios)
      .values({ slug, nome: slug, ativo: false, desligadoEm: new Date(Date.now() - desligadoHaDias * DIA) })
      .returning()
    const [prof] = await db.insert(schema.mediuns).values({ negocioId: negocio.id, nome: 'Prof' }).returning()
    const [cliente] = await db
      .insert(schema.clientes)
      .values({ negocioId: negocio.id, nome: 'Cliente', telefone: '+5531999998888', email: `${slug}@exemplo.com` })
      .returning()
    await db.insert(schema.agendamentos).values({
      negocioId: negocio.id,
      clienteId: cliente.id,
      mediumId: prof.id,
      dataAgendada: '2035-01-10',
      horaInicio: '09:00',
      horaFim: '10:00',
      status: 'confirmado',
    })
    await db.insert(schema.membrosNegocio).values({ negocioId: negocio.id, email: `dono-${slug}@exemplo.com` })
    await db.insert(schema.pedidosDados).values({ negocioId: negocio.id, email: `${slug}@exemplo.com`, tipo: 'exclusao' })
    await db
      .insert(schema.assinaturas)
      .values({ negocioId: negocio.id, plano: 'solo', valorCentavos: 4990, situacao: 'cancelada', pagoAte: '2026-01-01' })
    return negocio.id
  }

  beforeAll(async () => {
    client = postgres(DATABASE_URL!, { max: 1 })
    db = drizzle(client, { schema })
    vencidoId = await negocioComDados(`${marca}-vencido`, 91)
    noPrazoId = await negocioComDados(`${marca}-prazo`, 89)
  })

  afterAll(async () => {
    const ids = [vencidoId, noPrazoId]
    await db.delete(schema.pedidosDados).where(inArray(schema.pedidosDados.negocioId, ids))
    await db.delete(schema.agendamentos).where(inArray(schema.agendamentos.negocioId, ids))
    await db.delete(schema.clientes).where(inArray(schema.clientes.negocioId, ids))
    await db.delete(schema.mediuns).where(inArray(schema.mediuns.negocioId, ids))
    await db.delete(schema.negocios).where(inArray(schema.negocios.id, ids))
    await client.end()
  })

  it('apaga só o negócio desligado há mais de 90 dias, com todos os dados', async () => {
    expect(await apagarNegociosEncerrados()).toBeGreaterThanOrEqual(1)

    for (const tabela of [schema.agendamentos, schema.clientes, schema.mediuns, schema.membrosNegocio, schema.assinaturas, schema.pedidosDados]) {
      expect(await db.select().from(tabela).where(eq(tabela.negocioId, vencidoId))).toHaveLength(0)
      expect(await db.select().from(tabela).where(eq(tabela.negocioId, noPrazoId))).toHaveLength(1)
    }
    expect(await db.select().from(schema.negocios).where(eq(schema.negocios.id, vencidoId))).toHaveLength(0)
    expect(await db.select().from(schema.negocios).where(eq(schema.negocios.id, noPrazoId))).toHaveLength(1)
  })
})
