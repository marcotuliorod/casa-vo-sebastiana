// Exportação em planilha contra Postgres real: cada negócio baixa só os próprios dados.
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'
import { comNegocio } from '@/lib/negocio/contexto'
import { TERMOS_PADRAO } from '@/lib/negocio/identidade'
import { gerarPlanilha } from '@/lib/exportacao/planilhas'

const DATABASE_URL = process.env.DATABASE_URL

describe.skipIf(!DATABASE_URL)('exportação em planilha — integração com Postgres real', () => {
  let client: postgres.Sql
  let db: PostgresJsDatabase<typeof schema>
  const marcador = `TESTE_EXPORT_${Date.now()}`
  const ids: string[] = []

  const linhas = (csv: string) => csv.replace(/^﻿/, '').trim().split('\r\n')

  beforeAll(async () => {
    client = postgres(DATABASE_URL!)
    db = drizzle(client, { schema })
    for (const n of ['a', 'b']) {
      const [negocio] = await db
        .insert(schema.negocios)
        .values({ slug: `${marcador.toLowerCase()}-${n}`, nome: `${marcador} ${n}` })
        .returning()
      ids.push(negocio.id)
      const [prof] = await db.insert(schema.mediuns).values({ negocioId: negocio.id, nome: `Prof ${n}` }).returning()
      const [cliente] = await db
        .insert(schema.clientes)
        .values({ negocioId: negocio.id, nome: `Cliente ${n}`, telefone: '+5531999998888', email: `${n}@exemplo.com` })
        .returning()
      await db.insert(schema.agendamentos).values({
        negocioId: negocio.id,
        clienteId: cliente.id,
        mediumId: prof.id,
        dataAgendada: '2035-01-10',
        horaInicio: '09:00',
        horaFim: '10:00',
        status: 'confirmado',
        notas: 'Observação; com "aspas"',
      })
    }
  })

  afterAll(async () => {
    for (const id of ids) {
      for (const tabela of [schema.agendamentos, schema.clientes, schema.mediuns] as const) {
        await db.delete(tabela).where(eq(tabela.negocioId, id))
      }
      await db.delete(schema.negocios).where(eq(schema.negocios.id, id))
    }
    await client.end()
  })

  it('agendamentos: uma linha por agendamento, só do negócio, com cliente e profissional', async () => {
    const csv = await comNegocio(ids[0], () => gerarPlanilha('agendamentos', TERMOS_PADRAO))
    const [cabecalho, ...resto] = linhas(csv)
    expect(cabecalho).toBe(
      'Data;Início;Fim;Situação;Cliente;Telefone;E-mail;Profissional;Evento;Observações;Motivo do cancelamento;Marcado em'
    )
    expect(resto).toHaveLength(1)
    expect(resto[0]).toMatch(
      /^10\/01\/2035;09:00;10:00;Confirmado;Cliente a;\(31\) 99999-8888;a@exemplo\.com;Prof a;;"Observação; com ""aspas""";;/
    )
  })

  it('clientes e profissionais: só os do negócio', async () => {
    const clientes = linhas(await comNegocio(ids[1], () => gerarPlanilha('clientes', TERMOS_PADRAO)))
    expect(clientes.slice(1).map((l) => l.split(';')[0])).toEqual(['Cliente b'])
    const profs = linhas(await comNegocio(ids[1], () => gerarPlanilha('profissionais', TERMOS_PADRAO)))
    expect(profs.slice(1).map((l) => l.split(';')[0])).toEqual(['Prof b'])
    const eventos = linhas(await comNegocio(ids[1], () => gerarPlanilha('eventos', TERMOS_PADRAO)))
    expect(eventos).toHaveLength(1)
  })
})
