// @vitest-environment node
// Limites dos planos ao contratar, contra Postgres real: o plano escolhido precisa
// comportar as profissionais ativas do negócio, e as extras do Espaço entram na
// mensalidade. O Asaas em si é simulado.
//
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'

vi.mock('@/lib/cobranca/asaas', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/cobranca/asaas')>()),
  criarCliente: vi.fn(async () => 'cus_teste'),
  criarAssinatura: vi.fn(async () => `sub_limite_${Date.now()}`),
  cobrancasDaAssinatura: vi.fn(async () => []),
}))

import { contratar } from '@/lib/cobranca/assinatura'
import { criarAssinatura } from '@/lib/cobranca/asaas'

const DATABASE_URL = process.env.DATABASE_URL

describe.skipIf(!DATABASE_URL)('limites dos planos ao contratar — integração com Postgres real', () => {
  let client: postgres.Sql
  let dono: PostgresJsDatabase<typeof schema>
  const marca = Date.now()
  const negocioId = '77777777-7777-4777-8777-' + String(marca).slice(-12).padStart(12, '0')
  const dados = { negocioId, nome: 'Ana', documento: '52998224725', email: 'ana@teste.com' }

  beforeAll(async () => {
    client = postgres(DATABASE_URL!, { max: 1 })
    dono = drizzle(client, { schema })
    await dono.insert(schema.negocios).values({ id: negocioId, slug: `limite-${marca}`, nome: 'Espaço Limite' })
    await dono.insert(schema.mediuns).values(
      Array.from({ length: 7 }, (_, i) => ({ negocioId, nome: `Profissional ${i + 1}` }))
    )
  })

  afterAll(async () => {
    await dono.delete(schema.mediuns).where(eq(schema.mediuns.negocioId, negocioId))
    await dono.delete(schema.membrosNegocio).where(eq(schema.membrosNegocio.negocioId, negocioId))
    await dono.delete(schema.assinaturas).where(eq(schema.assinaturas.negocioId, negocioId))
    await dono.delete(schema.negocios).where(eq(schema.negocios.id, negocioId))
    await client.end()
  })

  it('Solo e Fundador não aceitam um negócio com várias profissionais ativas', async () => {
    await expect(contratar({ ...dados, plano: 'solo' })).rejects.toThrow(/tem 1 vaga de profissional, e hoje há 7/)
    await expect(contratar({ ...dados, plano: 'fundador' })).rejects.toThrow(/tem 1 vaga de profissional/)
  })

  it('Espaço com vagas extras exige a confirmação do acréscimo', async () => {
    await expect(contratar({ ...dados, plano: 'espaco' })).rejects.toThrow(/2 vagas extras/)
    expect(vi.mocked(criarAssinatura)).not.toHaveBeenCalled()
  })

  it('Solo não aceita um negócio com mais de 2 acessos ao painel', async () => {
    await dono.update(schema.mediuns).set({ ativo: false }).where(eq(schema.mediuns.negocioId, negocioId))
    await dono.insert(schema.membrosNegocio).values(
      ['a', 'b', 'c'].map((l) => ({ negocioId, email: `${l}-${marca}@teste.com` }))
    )
    await expect(contratar({ ...dados, plano: 'solo' })).rejects.toThrow(/permite 2 pessoas com acesso ao painel, e hoje são 3/)
    await dono.delete(schema.membrosNegocio).where(eq(schema.membrosNegocio.negocioId, negocioId))
    await dono.update(schema.mediuns).set({ ativo: true }).where(eq(schema.mediuns.negocioId, negocioId))
  })

  it('Espaço soma as vagas extras confirmadas na mensalidade', async () => {
    const a = await contratar({ ...dados, plano: 'espaco', confirmouExtra: true })
    expect(a.valorCentavos).toBe(9990 + 2 * 1990)
    expect(vi.mocked(criarAssinatura)).toHaveBeenLastCalledWith(expect.objectContaining({ valorCentavos: 13970 }))
  })
})
