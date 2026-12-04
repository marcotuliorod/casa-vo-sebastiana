// @vitest-environment node
// Donos de negócio (entrada por convite) contra Postgres real: quem pode entrar,
// qual negócio o painel abre e para quem vão os avisos de novo agendamento.
//
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { inArray } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'
import { CABECALHO_PAINEL } from '@/lib/negocio/rotas'
import { NEGOCIO_CASA_ID, comNegocio } from '@/lib/negocio/contexto'

const req = vi.hoisted(() => ({ cabecalhos: new Headers(), cookie: undefined as string | undefined, email: '' }))
vi.mock('next/headers', () => ({
  headers: async () => req.cabecalhos,
  cookies: async () => ({ get: () => (req.cookie ? { value: req.cookie } : undefined) }),
}))
vi.mock('@/lib/auth/config', () => ({ auth: async () => ({ user: { email: req.email } }) }))
vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND')
  },
  redirect: (destino: string) => {
    throw new Error(`NEXT_REDIRECT ${destino}`)
  },
  unstable_rethrow: () => {},
}))

import { negociosDoMembro } from '@/lib/negocio/membros'
import { emailsDeAviso } from '@/lib/negocio/avisos'
import { negocioAtual } from '@/lib/negocio/atual'

const DATABASE_URL = process.env.DATABASE_URL

describe.skipIf(!DATABASE_URL)('donos de negócio — integração com Postgres real', () => {
  let client: postgres.Sql
  let dono: PostgresJsDatabase<typeof schema>
  const marca = Date.now()
  const ativoId = '33333333-3333-4333-8333-' + String(marca).slice(-12).padStart(12, '0')
  const desligadoId = '44444444-4444-4444-8444-' + String(marca).slice(-12).padStart(12, '0')
  const emailDona = `dona-${marca}@teste.com`

  beforeAll(async () => {
    client = postgres(DATABASE_URL!, { max: 1 })
    dono = drizzle(client, { schema })
    await dono.insert(schema.negocios).values([
      { id: ativoId, slug: `ativo-${marca}`, nome: 'Estúdio Ativo' },
      { id: desligadoId, slug: `desligado-${marca}`, nome: 'Estúdio Desligado', ativo: false },
    ])
    await dono.insert(schema.membrosNegocio).values([
      { negocioId: ativoId, email: emailDona },
      { negocioId: desligadoId, email: emailDona },
    ])
  })

  afterAll(async () => {
    await dono.delete(schema.negocios).where(inArray(schema.negocios.id, [ativoId, desligadoId]))
    await client.end()
  })

  beforeEach(() => {
    req.cabecalhos = new Headers()
    req.cookie = undefined
    req.email = ''
    delete process.env.ADMIN_EMAILS
    delete process.env.ADMIN_EMAIL_NOTIFICACOES
  })

  it('a dona só tem acesso aos negócios ativos, com o e-mail em qualquer caixa', async () => {
    const lista = await negociosDoMembro(emailDona.toUpperCase())
    expect(lista.map((n) => n.id)).toEqual([ativoId])
  })

  it('o banco recusa e-mail com maiúsculas e cadastro repetido', async () => {
    await expect(
      dono.insert(schema.membrosNegocio).values({ negocioId: ativoId, email: 'Maiuscula@teste.com' })
    ).rejects.toThrow()
    await expect(dono.insert(schema.membrosNegocio).values({ negocioId: ativoId, email: emailDona })).rejects.toThrow()
  })

  it('avisos vão para a dona; no negócio padrão, também para a lista do servidor', async () => {
    process.env.ADMIN_EMAIL_NOTIFICACOES = 'Avisos@Casa.com'
    expect(await comNegocio(ativoId, () => emailsDeAviso())).toEqual([emailDona])
    expect(await comNegocio(NEGOCIO_CASA_ID, () => emailsDeAviso())).toContain('avisos@casa.com')
  })

  describe('negócio aberto no painel', () => {
    beforeEach(() => {
      req.cabecalhos = new Headers({ [CABECALHO_PAINEL]: '1' })
    })

    it('a dona abre o negócio dela, mesmo com o cookie apontando para outro', async () => {
      req.email = emailDona
      expect(await negocioAtual()).toBe(ativoId)
      req.cookie = NEGOCIO_CASA_ID
      expect(await negocioAtual()).toBe(ativoId)
    })

    it('quem não administra nada volta para o login', async () => {
      req.email = `ninguem-${marca}@teste.com`
      await expect(negocioAtual()).rejects.toThrow('NEXT_REDIRECT /auth/login')
    })

    it('a plataforma abre o padrão, ou o negócio escolhido', async () => {
      process.env.ADMIN_EMAILS = 'plataforma@teste.com'
      req.email = 'plataforma@teste.com'
      expect(await negocioAtual()).toBe(NEGOCIO_CASA_ID)
      req.cookie = desligadoId
      expect(await negocioAtual()).toBe(desligadoId)
    })
  })
})
