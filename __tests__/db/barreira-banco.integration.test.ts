// @vitest-environment node
// Segunda barreira entre negócios, no próprio Postgres (migração 0009 e
// lib/db/isolamento.ts): mesmo uma consulta SEM filtro de negócio no código só
// enxerga e só altera linhas do negócio atual.
//
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq, like } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'
import { db } from '@/lib/db'
import { NEGOCIO_CASA_ID, comNegocio, comoOperacaoGeral } from '@/lib/negocio/contexto'

const DATABASE_URL = process.env.DATABASE_URL

describe.skipIf(!DATABASE_URL)('barreira de negócio no banco — integração com Postgres real', () => {
  let client: postgres.Sql
  let dono: PostgresJsDatabase<typeof schema>
  const marcador = `TESTE_BARREIRA_${Date.now()}`
  let outroId: string
  let clienteCasaId: string
  let clienteOutroId: string

  const comoOutro = <T>(fn: () => PromiseLike<T>) => comNegocio(outroId, fn)
  const doMarcador = like(schema.clientes.nome, `${marcador}%`)

  beforeAll(async () => {
    // Conexão direta, como dona das tabelas (sem a barreira), só para preparar os dados
    client = postgres(DATABASE_URL!)
    dono = drizzle(client, { schema })
    const [outro] = await dono
      .insert(schema.negocios)
      .values({ slug: marcador.toLowerCase(), nome: `${marcador} Estúdio` })
      .returning()
    outroId = outro.id
    const [casa] = await dono
      .insert(schema.clientes)
      .values({ negocioId: NEGOCIO_CASA_ID, nome: `${marcador} Casa`, telefone: '+5531900000001' })
      .returning()
    clienteCasaId = casa.id
    const [doOutro] = await dono
      .insert(schema.clientes)
      .values({ negocioId: outroId, nome: `${marcador} Estúdio`, telefone: '+5531900000001' })
      .returning()
    clienteOutroId = doOutro.id
  })

  afterAll(async () => {
    await dono.delete(schema.clientes).where(doMarcador)
    if (outroId) await dono.delete(schema.negocios).where(eq(schema.negocios.id, outroId))
    await client.end()
  })

  it('uma consulta sem filtro de negócio só traz as linhas do negócio atual', async () => {
    const doOutro = await comoOutro(() => db.select().from(schema.clientes).where(doMarcador))
    expect(doOutro.map((c) => c.id)).toEqual([clienteOutroId])

    const daCasa = await db.select().from(schema.clientes).where(doMarcador)
    expect(daCasa.map((c) => c.id)).toEqual([clienteCasaId])
  })

  it('não altera nem apaga linhas de outro negócio, mesmo pelo id', async () => {
    const alterados = await comoOutro(() =>
      db
        .update(schema.clientes)
        .set({ nome: `${marcador} Invadido` })
        .where(eq(schema.clientes.id, clienteCasaId))
        .returning()
    )
    expect(alterados).toEqual([])
    const apagados = await comoOutro(() =>
      db.delete(schema.clientes).where(eq(schema.clientes.id, clienteCasaId)).returning()
    )
    expect(apagados).toEqual([])

    const [aindaLa] = await dono.select().from(schema.clientes).where(eq(schema.clientes.id, clienteCasaId))
    expect(aindaLa.nome).toBe(`${marcador} Casa`)
  })

  it('recusa gravar uma linha em nome de outro negócio', async () => {
    await expect(
      comoOutro(() =>
        db
          .insert(schema.clientes)
          .values({ negocioId: NEGOCIO_CASA_ID, nome: `${marcador} Intruso`, telefone: '+5531900000002' })
      )
    ).rejects.toThrow()
  })

  it('a barreira também vale dentro de uma transação', async () => {
    const ids = await comoOutro(() =>
      db.transaction(async (tx) => (await tx.select().from(schema.clientes).where(doMarcador)).map((c) => c.id))
    )
    expect(ids).toEqual([clienteOutroId])
  })

  it('só a operação geral (manutenção) enxerga todos os negócios', async () => {
    const todos = await comoOperacaoGeral(() => db.select().from(schema.clientes).where(doMarcador))
    expect(todos.map((c) => c.id).sort()).toEqual([clienteCasaId, clienteOutroId].sort())
  })

  it('sem negócio definido, o papel do sistema não enxerga nada', async () => {
    const linhas = await client.begin(async (tx) => {
      await tx`set local role app_negocio`
      return tx`select id from clientes where nome like ${marcador + '%'}`
    })
    expect(linhas).toHaveLength(0)
  })

  it('o papel do sistema não tem como pular as regras', async () => {
    const [papel] = await client`select rolsuper, rolbypassrls from pg_roles where rolname = 'app_negocio'`
    expect(papel).toEqual({ rolsuper: false, rolbypassrls: false })
  })
})
