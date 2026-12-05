// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { atualizarValorAssinatura, cobrancaDeTeste, cobrancasDaAssinatura, criarAssinatura, ErroAsaas } from '@/lib/cobranca/asaas'

function mockFetch(status: number, corpo: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(corpo), { status }))
  vi.stubGlobal('fetch', fn)
  return fn
}

beforeEach(() => {
  process.env.ASAAS_API_KEY = 'chave-teste'
  delete process.env.ASAAS_API_URL
})
afterEach(() => vi.unstubAllGlobals())

describe('cliente do Asaas', () => {
  it('usa o ambiente de testes por padrão e manda a chave no cabeçalho access_token', async () => {
    const fetch = mockFetch(200, { id: 'sub_1' })
    const id = await criarAssinatura({
      clienteId: 'cus_1',
      valorCentavos: 4990,
      primeiroVencimento: '2026-12-04',
      descricao: 'Plano Solo',
      negocioId: 'n1',
    })
    expect(id).toBe('sub_1')
    expect(cobrancaDeTeste()).toBe(true)
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit & { headers: Record<string, string> }]
    expect(url).toBe('https://api-sandbox.asaas.com/v3/subscriptions')
    expect(init.headers.access_token).toBe('chave-teste')
    expect(JSON.parse(init.body as string)).toMatchObject({
      customer: 'cus_1',
      billingType: 'UNDEFINED',
      value: 49.9,
      nextDueDate: '2026-12-04',
      cycle: 'MONTHLY',
      externalReference: 'n1',
    })
  })

  it('conta real quando ASAAS_API_URL aponta para a produção', () => {
    process.env.ASAAS_API_URL = 'https://api.asaas.com/'
    expect(cobrancaDeTeste()).toBe(false)
  })

  it('erro do Asaas vira ErroAsaas com a descrição dele', async () => {
    mockFetch(400, { errors: [{ code: 'invalid_cpfCnpj', description: 'O CPF/CNPJ informado é inválido.' }] })
    await expect(
      criarAssinatura({ clienteId: 'c', valorCentavos: 1, primeiroVencimento: '2026-12-04', descricao: 'x', negocioId: 'n' })
    ).rejects.toThrow(new ErroAsaas('O CPF/CNPJ informado é inválido.'))
  })

  it('sem chave, não chama o Asaas', async () => {
    delete process.env.ASAAS_API_KEY
    const fetch = mockFetch(200, {})
    await expect(cobrancasDaAssinatura('sub_1')).rejects.toBeInstanceOf(ErroAsaas)
    expect(fetch).not.toHaveBeenCalled()
  })

  it('lista as cobranças da mais recente para a mais antiga', async () => {
    mockFetch(200, {
      data: [
        { id: 'p1', status: 'RECEIVED', dueDate: '2026-11-04' },
        { id: 'p2', status: 'PENDING', dueDate: '2026-12-04', invoiceUrl: 'https://sandbox.asaas.com/i/2' },
      ],
    })
    expect((await cobrancasDaAssinatura('sub_1')).map((c) => c.id)).toEqual(['p2', 'p1'])
  })

  it('muda o valor da assinatura com PUT, valendo também para a cobrança em aberto', async () => {
    const fetch = mockFetch(200, { id: 'sub_1' })
    await atualizarValorAssinatura('sub_1', 11980)
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api-sandbox.asaas.com/v3/subscriptions/sub_1')
    expect(init.method).toBe('PUT')
    expect(JSON.parse(String(init.body))).toEqual({ value: 119.8, updatePendingPayments: true })
  })
})
