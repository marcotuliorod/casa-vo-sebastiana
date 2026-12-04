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

import {
  assinaturaDoNegocio,
  cancelar,
  contratar,
  encerrarAssinaturasVencidas,
  tratarEventoAsaas,
} from '@/lib/cobranca/assinatura'
import { hojeBr } from '@/lib/utils/date'
import { NEGOCIO_CASA_ID } from '@/lib/negocio/contexto'
import { cancelarAssinatura, cobrancasDaAssinatura } from '@/lib/cobranca/asaas'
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
    // O atraso conta do vencimento: é dele que saem os 15 dias até a suspensão
    expect(await assinaturaDoNegocio(negocioId)).toMatchObject({ situacao: 'atrasada', atrasadaDesde: '2027-01-04' })
    // Outra cobrança vencida não adia a contagem
    await tratarEventoAsaas(evento('PAYMENT_OVERDUE', { status: 'OVERDUE', dueDate: '2027-02-04' }))
    expect((await assinaturaDoNegocio(negocioId))?.atrasadaDesde).toBe('2027-01-04')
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
    // Pagou: acaba o atraso (e a suspensão, se já tivesse começado)
    expect(await assinaturaDoNegocio(negocioId)).toMatchObject({ situacao: 'ativa', pagoAte: '2027-02-04', atrasadaDesde: null })
  })

  it('cancelar apaga no Asaas e marca como cancelada; avisos depois disso não reativam', async () => {
    // Pago até 2027-02-04: o negócio só sai do ar se essa data já passou
    expect(await cancelar(negocioId)).toEqual({ desligado: hojeBr() >= '2027-02-04' })
    expect(cancelarAssinatura).toHaveBeenCalledWith(assinaturaId)
    expect((await assinaturaDoNegocio(negocioId))?.situacao).toBe('cancelada')
    expect(await tratarEventoAsaas(evento('PAYMENT_RECEIVED', { status: 'RECEIVED', dueDate: '2027-02-04' }))).toBe(
      'assinatura cancelada'
    )
  })

  describe('fim da conta depois do cancelamento', () => {
    const negocio = async () =>
      (await dono.select().from(schema.negocios).where(eq(schema.negocios.id, negocioId)))[0]

    beforeAll(async () => {
      // Volta ao ponto logo depois do cancelamento, seja qual for a data de hoje
      await dono.update(schema.negocios).set({ ativo: true, desligadoEm: null }).where(eq(schema.negocios.id, negocioId))
      await dono.update(schema.assinaturas).set({ encerradaEm: null }).where(eq(schema.assinaturas.negocioId, negocioId))
    })

    it('o negócio segue no ar até o fim do período pago', async () => {
      expect(await encerrarAssinaturasVencidas('2027-02-03', negocioId)).toBe(0)
      expect((await negocio()).ativo).toBe(true)
    })

    it('no fim do período pago, o negócio é desligado e começa o prazo de 30 dias', async () => {
      expect(await encerrarAssinaturasVencidas('2027-02-04', negocioId)).toBe(1)
      const n = await negocio()
      expect(n.ativo).toBe(false)
      expect(Math.abs(n.desligadoEm!.getTime() - Date.now())).toBeLessThan(60_000)
      expect((await assinaturaDoNegocio(negocioId))?.encerradaEm).not.toBeNull()
    })

    it('não desliga de novo (a plataforma pode religar)', async () => {
      await dono.update(schema.negocios).set({ ativo: true, desligadoEm: null }).where(eq(schema.negocios.id, negocioId))
      expect(await encerrarAssinaturasVencidas('2027-06-01', negocioId)).toBe(0)
      expect((await negocio()).ativo).toBe(true)
    })

    it('assinar de novo zera o encerramento', async () => {
      await contratar({ negocioId, plano: 'solo', nome: 'Ana', documento: '52998224725', email: 'ana@teste.com' })
      expect((await assinaturaDoNegocio(negocioId))?.encerradaEm).toBeNull()
    })

    it('nunca desliga o negócio principal do site', async () => {
      await dono
        .insert(schema.assinaturas)
        .values({ negocioId: NEGOCIO_CASA_ID, plano: 'solo', valorCentavos: 4990, situacao: 'cancelada', pagoAte: '2027-01-01' })
        .onConflictDoNothing()
      try {
        expect(await encerrarAssinaturasVencidas('2027-06-01', NEGOCIO_CASA_ID)).toBe(0)
        const [casa] = await dono.select().from(schema.negocios).where(eq(schema.negocios.id, NEGOCIO_CASA_ID))
        expect(casa.ativo).toBe(true)
      } finally {
        await dono.delete(schema.assinaturas).where(eq(schema.assinaturas.negocioId, NEGOCIO_CASA_ID))
      }
    })
  })

  describe('pagamento com outra mensalidade ainda vencida', () => {
    const outroId = '77777777-7777-4777-8777-' + String(marca).slice(-12).padStart(12, '0')
    const sub = `sub_dupla_${marca}`
    const aviso = (event: string, payment: Record<string, unknown>) => ({
      id: `evt_${marca}_${++n}`,
      event,
      payment: { subscription: sub, ...payment },
    })
    const situacao = async () =>
      (await dono.select().from(schema.assinaturas).where(eq(schema.assinaturas.negocioId, outroId)))[0]

    beforeAll(async () => {
      await dono.insert(schema.negocios).values({ id: outroId, slug: `dupla-${marca}`, nome: 'Estúdio Duas Contas' })
      await dono
        .insert(schema.assinaturas)
        .values({ negocioId: outroId, plano: 'solo', valorCentavos: 4990, situacao: 'ativa', asaasAssinaturaId: sub })
    })

    afterAll(async () => {
      await dono.delete(schema.negocios).where(eq(schema.negocios.id, outroId))
    })

    it('pagar só a mais nova não apaga o atraso da antiga; pagar a antiga apaga', async () => {
      await tratarEventoAsaas(
        aviso('PAYMENT_OVERDUE', { id: 'pay_nov', status: 'OVERDUE', dueDate: '2026-11-01', invoiceUrl: 'https://sandbox.asaas.com/i/nov' })
      )
      // A cobrança nova (ainda no prazo) não troca o link da vencida
      await tratarEventoAsaas(
        aviso('PAYMENT_CREATED', { id: 'pay_dez', status: 'PENDING', dueDate: '2026-12-01', invoiceUrl: 'https://sandbox.asaas.com/i/dez' })
      )
      expect(await situacao()).toMatchObject({ atrasadaDesde: '2026-11-01', linkPagamento: 'https://sandbox.asaas.com/i/nov' })

      vi.mocked(cobrancasDaAssinatura).mockResolvedValueOnce([
        { id: 'pay_dez', status: 'RECEIVED', dueDate: '2026-12-01' },
        { id: 'pay_nov', status: 'OVERDUE', dueDate: '2026-11-01', invoiceUrl: 'https://sandbox.asaas.com/i/nov' },
      ])
      expect(await tratarEventoAsaas(aviso('PAYMENT_RECEIVED', { id: 'pay_dez', status: 'RECEIVED', dueDate: '2026-12-01' }))).toBe(
        'pagamento recebido, ainda com cobrança vencida'
      )
      expect(await situacao()).toMatchObject({
        situacao: 'atrasada',
        atrasadaDesde: '2026-11-01',
        linkPagamento: 'https://sandbox.asaas.com/i/nov',
      })

      vi.mocked(cobrancasDaAssinatura).mockResolvedValueOnce([
        { id: 'pay_dez', status: 'RECEIVED', dueDate: '2026-12-01' },
        { id: 'pay_nov', status: 'RECEIVED', dueDate: '2026-11-01' },
      ])
      await tratarEventoAsaas(aviso('PAYMENT_RECEIVED', { id: 'pay_nov', status: 'RECEIVED', dueDate: '2026-11-01' }))
      expect(await situacao()).toMatchObject({ situacao: 'ativa', atrasadaDesde: null, linkPagamento: null })
    })
  })
})
