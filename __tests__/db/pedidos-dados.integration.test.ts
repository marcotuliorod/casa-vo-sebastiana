// Pedidos sobre dados pessoais (LGPD, art. 18) contra Postgres real: cada negócio só
// vê os próprios pedidos, o cliente vê só os dele, e marcar como atendido não mexe
// em pedido de outro negócio. Cria um negócio só para o teste.
//
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq, inArray } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'
import { db as dbSistema } from '@/lib/db'
import { NEGOCIO_CASA_ID, comNegocio, doNegocio } from '@/lib/negocio/contexto'
import {
  contarPedidosAbertos,
  dadosDoClientePorEmail,
  listarPedidosDados,
  pedidosDoEmail,
} from '@/lib/queries/pedidos-dados'

const DATABASE_URL = process.env.DATABASE_URL

describe.skipIf(!DATABASE_URL)('pedidos sobre dados — integração com Postgres real', () => {
  let client: postgres.Sql
  let db: PostgresJsDatabase<typeof schema>
  const marca = `pedidos-${Date.now()}`
  const email = `${marca}@exemplo.com`
  let outroId = ''
  let pedidoCasaId = ''
  let pedidoOutroId = ''

  const comoOutro = <T>(fn: () => Promise<T>) => comNegocio(outroId, fn)
  const comoCasa = <T>(fn: () => Promise<T>) => comNegocio(NEGOCIO_CASA_ID, fn)

  beforeAll(async () => {
    client = postgres(DATABASE_URL!, { max: 1 })
    db = drizzle(client, { schema })
    const [outro] = await db.insert(schema.negocios).values({ slug: marca, nome: `${marca} Estúdio` }).returning()
    outroId = outro.id
    await db.insert(schema.clientes).values([
      { negocioId: NEGOCIO_CASA_ID, nome: 'Maria Casa', telefone: `${marca}-1`, email: email.toUpperCase() },
      { negocioId: outroId, nome: 'Maria Outro', telefone: `${marca}-2`, email },
    ])
    const [casa, doOutro] = await db
      .insert(schema.pedidosDados)
      .values([
        { negocioId: NEGOCIO_CASA_ID, email, tipo: 'correcao', mensagem: 'Telefone novo' },
        { negocioId: outroId, email, tipo: 'exclusao' },
      ])
      .returning()
    pedidoCasaId = casa.id
    pedidoOutroId = doOutro.id
  })

  afterAll(async () => {
    await db.delete(schema.pedidosDados).where(inArray(schema.pedidosDados.id, [pedidoCasaId, pedidoOutroId]))
    await db.delete(schema.clientes).where(inArray(schema.clientes.telefone, [`${marca}-1`, `${marca}-2`]))
    await db.delete(schema.negocios).where(eq(schema.negocios.id, outroId))
    await client.end()
  })

  it('o painel de cada negócio lista só os próprios pedidos', async () => {
    const doOutro = await comoOutro(() => listarPedidosDados())
    expect(doOutro.map((p) => p.id)).toEqual([pedidoOutroId])
    expect(await comoOutro(() => contarPedidosAbertos())).toBe(1)
    const daCasa = await comoCasa(() => listarPedidosDados())
    expect(daCasa.map((p) => p.id)).toContain(pedidoCasaId)
    expect(daCasa.map((p) => p.id)).not.toContain(pedidoOutroId)
  })

  it('o cliente vê só os dados e os pedidos do negócio em que está, ignorando maiúsculas', async () => {
    const dadosCasa = await comoCasa(() => dadosDoClientePorEmail(` ${email.toUpperCase()} `))
    expect(dadosCasa.map((d) => d.nome)).toEqual(['Maria Casa'])
    const pedidosOutro = await comoOutro(() => pedidosDoEmail(email))
    expect(pedidosOutro.map((p) => p.tipo)).toEqual(['exclusao'])
  })

  it('a barreira do banco não deixa um negócio marcar pedido de outro', async () => {
    const alterados = await comoOutro(() =>
      dbSistema
        .update(schema.pedidosDados)
        .set({ situacao: 'atendido' })
        .where(eq(schema.pedidosDados.id, pedidoCasaId))
        .returning()
    )
    expect(alterados).toHaveLength(0)
    const [linha] = await db.select().from(schema.pedidosDados).where(eq(schema.pedidosDados.id, pedidoCasaId))
    expect(linha.situacao).toBe('aberto')
    // E com o filtro do próprio negócio, o pedido dele muda
    const proprios = await comoOutro(() =>
      dbSistema
        .update(schema.pedidosDados)
        .set({ situacao: 'atendido', atendidoEm: new Date() })
        .where(doNegocio(schema.pedidosDados))
        .returning()
    )
    expect(proprios.map((p) => p.id)).toEqual([pedidoOutroId])
  })

  it('o banco recusa tipo desconhecido e e-mail com maiúsculas', async () => {
    await expect(
      db.insert(schema.pedidosDados).values({ negocioId: outroId, email, tipo: 'outro' })
    ).rejects.toThrow()
    await expect(
      db.insert(schema.pedidosDados).values({ negocioId: outroId, email: email.toUpperCase(), tipo: 'correcao' })
    ).rejects.toThrow()
  })
})
