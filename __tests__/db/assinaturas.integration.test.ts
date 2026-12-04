// @vitest-environment node
// Assinatura do sistema (Asaas) contra Postgres real: contratar, avisos de
// pagamento e cancelamento. O Asaas em si é simulado.
//
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq, like } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'

vi.mock('@/lib/cobranca/asaas', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/cobranca/asaas')>()),
  criarCliente: vi.fn(async () => 'cus_teste'),
  criarAssinatura: vi.fn(async () => `sub_teste_${Date.now()}`),
  cobrancasDaAssinatura: vi.fn(async () => [
    { id: 'pay_1', status: 'PENDING', dueDate: '2026-12-04', invoiceUrl: 'https://sandbox.asaas.com/i/1' },
  ]),
  cancelarAssinatura: vi.fn(async () => undefined),
}))

import { assinaturaDoNegocio, cancelar, contratar, tratarEventoAsaas } from '@/lib/cobranca/assinatura'
import { cancelarAssinatura } from '@/lib/cobranca/asaas'
import { POST } from '@/app/api/webhooks/asaas/route'

const DATABASE_URL = process.env.DATABASE_URL

describe.skipIf(!DATABASE_URL)('assinaturas — integração com Postgres real', () => {
  let client: postgres.Sql
  let dono: PostgresJsDatabase<typeof schema>
  const marca = Date.now()
  const negocioId = '66666666-6666-4666-8666-' + String(marca).slice(-12).padStart(12, '0')
  let assinaturaId = ''
  let n = 0
  const evento = (event: string, payment: Record<string, unknown> = {}) => ({
    id: `evt_${marca}_${++n}`,
    event,
    payment: { subscription: assinaturaId, ...payment },
  })

  beforeAll(async () => {
    client = postgres(DATABASE_URL!, { max: 1 })
    dono = drizzle(client, { schema })
    await dono.insert(schema.negocios).values({ id: negocioId, slug: `assina-${marca}`, nome: 'Estúdio Assinante' })
  })

  afterAll(async () => {
    await dono.delete(schema.negocios).where(eq(schema.negocios.id, negocioId))
    await dono.delete(schema.eventosAsaas).where(like(schema.eventosAsaas.id, `evt_${marca}_%`))
    await client.end()
  })

  beforeEach(() => {
    process.env.ASAAS_WEBHOOK_TOKEN = 'x'.repeat(40)
  })

  it('contratar grava o plano, o link da primeira cobrança e fica aguardando', async () => {
    const a = await contratar({ negocioId, plano: 'solo', nome: 'Ana', documento: '52998224725', email: 'ana@teste.com' })
    assinaturaId = a.asaasAssinaturaId!
    expect(a).toMatchObject({
      plano: 'solo',
      valorCentavos: 4990,
      situacao: 'aguardando',
      asaasClienteId: 'cus_teste',
      linkPagamento: 'https://sandbox.asaas.com/i/1',
    })
  })

  it('não deixa contratar de novo com uma assinatura vigente', async () => {
    await expect(
      contratar({ negocioId, plano: 'espaco', nome: 'Ana', documento: '52998224725', email: 'ana@teste.com' })
    ).rejects.toThrow(/já tem uma assinatura/)
  })

  it('pagamento confirmado deixa em dia até um mês depois do vencimento; aviso repetido é ignorado', async () => {
    const pago = evento('PAYMENT_CONFIRMED', { status: 'CONFIRMED', dueDate: '2026-12-04' })
    expect(await tratarEventoAsaas(pago)).toBe('pagamento recebido')
    expect(await tratarEventoAsaas(pago)).toBe('já tratado')
    expect(await assinaturaDoNegocio(negocioId)).toMatchObject({ situacao: 'ativa', pagoAte: '2027-01-04', linkPagamento: null })

    // O "recebido" que vem depois do "confirmado" não muda nada de errado
    await tratarEventoAsaas(evento('PAYMENT_RECEIVED', { status: 'RECEIVED', dueDate: '2026-12-04' }))
    expect((await assinaturaDoNegocio(negocioId))?.pagoAte).toBe('2027-01-04')
  })

  it('nova cobrança traz o link; vencida fica atrasada', async () => {
    await tratarEventoAsaas(
      evento('PAYMENT_CREATED', { status: 'PENDING', dueDate: '2027-01-04', invoiceUrl: 'https://sandbox.asaas.com/i/2' })
    )
    expect(await assinaturaDoNegocio(negocioId)).toMatchObject({
      situacao: 'ativa',
      linkPagamento: 'https://sandbox.asaas.com/i/2',
      proximoVencimento: '2027-01-04',
    })
    await tratarEventoAsaas(evento('PAYMENT_OVERDUE', { status: 'OVERDUE', dueDate: '2027-01-04' }))
    expect((await assinaturaDoNegocio(negocioId))?.situacao).toBe('atrasada')
  })

  it('o aviso só é aceito com o token certo', async () => {
    const pedido = (token: string) =>
      new Request('http://x/api/webhooks/asaas', {
        method: 'POST',
        headers: { 'asaas-access-token': token, 'content-type': 'application/json' },
        body: JSON.stringify(evento('PAYMENT_RECEIVED', { status: 'RECEIVED', dueDate: '2027-01-04' })),
      })
    expect((await POST(pedido('errado') as never)).status).toBe(401)
    const certo = await POST(pedido('x'.repeat(40)) as never)
    expect(certo.status).toBe(200)
    expect(await certo.json()).toEqual({ resultado: 'pagamento recebido' })
    expect(await assinaturaDoNegocio(negocioId)).toMatchObject({ situacao: 'ativa', pagoAte: '2027-02-04' })
  })

  it('cancelar apaga no Asaas e marca como cancelada; avisos depois disso não reativam', async () => {
    await cancelar(negocioId)
    expect(cancelarAssinatura).toHaveBeenCalledWith(assinaturaId)
    expect((await assinaturaDoNegocio(negocioId))?.situacao).toBe('cancelada')
    expect(await tratarEventoAsaas(evento('PAYMENT_RECEIVED', { status: 'RECEIVED', dueDate: '2027-02-04' }))).toBe(
      'assinatura cancelada'
    )
  })
})
