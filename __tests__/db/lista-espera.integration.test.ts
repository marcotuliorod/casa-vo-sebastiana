// @vitest-environment node
// Lista de espera da Calmarca contra Postgres real: a inscrição grava pela
// operação geral, um e-mail só entra uma vez e o papel dos negócios não enxerga
// a lista (ela é da plataforma, não de um negócio).
//
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq, like } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'
import { NEGOCIO_CASA_ID, comNegocio } from '@/lib/negocio/contexto'

vi.mock('next/server', () => ({ after: () => {} }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))

import { entrarNaListaDeEspera } from '@/lib/actions/lista-espera'
import { db } from '@/lib/db'
import { zerarLimites } from '@/lib/rate-limit'

const DATABASE_URL = process.env.DATABASE_URL

describe.skipIf(!DATABASE_URL)('lista de espera — integração com Postgres real', () => {
  let client: postgres.Sql
  let dono: PostgresJsDatabase<typeof schema>
  const marca = Date.now()
  const email = `espera-${marca}@teste.com`

  function form(emailDigitado: string) {
    const fd = new FormData()
    fd.set('nome', 'Ana Ribeiro')
    fd.set('email', emailDigitado)
    fd.set('atividade', 'Psicóloga')
    fd.set('formato', 'espaco')
    fd.set('consentimento', 'sim')
    return fd
  }

  beforeAll(() => {
    client = postgres(DATABASE_URL!, { max: 1 })
    dono = drizzle(client, { schema })
    zerarLimites()
  })

  afterAll(async () => {
    await dono.delete(schema.listaEspera).where(like(schema.listaEspera.email, `espera-${marca}%`))
    await client.end()
  })

  it('grava a inscrição uma vez só, mesmo enviada de novo', async () => {
    expect(await entrarNaListaDeEspera(null, form(email))).toEqual({ ok: true, nome: 'Ana' })
    expect(await entrarNaListaDeEspera(null, form(email.toUpperCase()))).toEqual({ ok: true, nome: 'Ana' })

    const linhas = await dono.select().from(schema.listaEspera).where(eq(schema.listaEspera.email, email))
    expect(linhas).toHaveLength(1)
    expect(linhas[0]).toMatchObject({ nome: 'Ana Ribeiro', formato: 'espaco', whatsapp: null, cidade: null })
    expect(linhas[0]).toMatchObject({ aceitaNovidades: false, novidadesAutorizadasEm: null })
  })

  it('quem já está na lista e depois marca as novidades fica com a autorização guardada', async () => {
    const outro = `espera-${marca}-novidades@teste.com`
    await entrarNaListaDeEspera(null, form(outro))
    const fd = form(outro)
    fd.set('novidades', 'sim')
    expect(await entrarNaListaDeEspera(null, fd)).toEqual({ ok: true, nome: 'Ana' })

    const [linha] = await dono.select().from(schema.listaEspera).where(eq(schema.listaEspera.email, outro))
    expect(linha.aceitaNovidades).toBe(true)
    expect(linha.novidadesAutorizadasEm).toBeInstanceOf(Date)

    // Marcar de novo não troca a data da primeira autorização
    await entrarNaListaDeEspera(null, fd)
    const [depois] = await dono.select().from(schema.listaEspera).where(eq(schema.listaEspera.email, outro))
    expect(depois.novidadesAutorizadasEm).toEqual(linha.novidadesAutorizadasEm)
  })

  it('um negócio não lê nem grava na lista', async () => {
    const lidas = await comNegocio(NEGOCIO_CASA_ID, () => db.select().from(schema.listaEspera))
    expect(lidas).toEqual([])
    await expect(
      comNegocio(NEGOCIO_CASA_ID, () =>
        db.insert(schema.listaEspera).values({ nome: 'X', email: `espera-${marca}-b@teste.com`, atividade: 'Y', formato: 'sozinho' })
      )
    ).rejects.toThrow()
  })
})
