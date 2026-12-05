// Cliente mínimo da API v3 do Asaas para as assinaturas dos negócios.
//
// ASAAS_API_KEY: chave da conta (Integrações > Chaves de API). Sem ela, a cobrança
// fica desligada. ASAAS_API_URL: https://api-sandbox.asaas.com (testes, padrão) ou
// https://api.asaas.com (conta real).

export const TIMEOUT_ASAAS_MS = 10_000

export function cobrancaConfigurada(): boolean {
  return Boolean(process.env.ASAAS_API_KEY)
}

function base(): string {
  return (process.env.ASAAS_API_URL || 'https://api-sandbox.asaas.com').replace(/\/+$/, '')
}

/** true quando a cobrança usa o ambiente de testes do Asaas (nenhum dinheiro de verdade). */
export function cobrancaDeTeste(): boolean {
  return base().includes('sandbox')
}

export class ErroAsaas extends Error {}

async function chamar<T>(metodo: 'GET' | 'POST' | 'PUT' | 'DELETE', caminho: string, corpo?: unknown): Promise<T> {
  const chave = process.env.ASAAS_API_KEY
  if (!chave) throw new ErroAsaas('Cobrança não configurada (ASAAS_API_KEY).')

  const res = await fetch(`${base()}/v3${caminho}`, {
    method: metodo,
    signal: AbortSignal.timeout(TIMEOUT_ASAAS_MS),
    headers: {
      access_token: chave,
      'Content-Type': 'application/json',
      'User-Agent': 'agenda-online',
    },
    ...(corpo === undefined ? {} : { body: JSON.stringify(corpo) }),
  })
  const dados = (await res.json().catch(() => ({}))) as { errors?: { description?: string }[] }
  if (!res.ok) {
    const descricao = dados.errors?.map((e) => e.description).filter(Boolean).join(' ')
    throw new ErroAsaas(descricao || `O Asaas respondeu HTTP ${res.status}.`)
  }
  return dados as T
}

export async function criarCliente(dados: {
  nome: string
  documento: string
  email: string
  negocioId: string
}): Promise<string> {
  const cliente = await chamar<{ id: string }>('POST', '/customers', {
    name: dados.nome,
    cpfCnpj: dados.documento,
    email: dados.email,
    externalReference: dados.negocioId,
  })
  return cliente.id
}

export async function criarAssinatura(dados: {
  clienteId: string
  valorCentavos: number
  primeiroVencimento: string // YYYY-MM-DD
  descricao: string
  negocioId: string
}): Promise<string> {
  const assinatura = await chamar<{ id: string }>('POST', '/subscriptions', {
    customer: dados.clienteId,
    // Quem paga escolhe na página de pagamento: Pix, cartão ou boleto
    billingType: 'UNDEFINED',
    value: dados.valorCentavos / 100,
    nextDueDate: dados.primeiroVencimento,
    cycle: 'MONTHLY',
    description: dados.descricao,
    externalReference: dados.negocioId,
  })
  return assinatura.id
}

/**
 * Muda o valor mensal da assinatura (profissional extra no plano Espaço). Vale também
 * para a cobrança já gerada e ainda não paga, que passa a ser a próxima a pagar.
 */
export async function atualizarValorAssinatura(assinaturaId: string, valorCentavos: number): Promise<void> {
  await chamar('PUT', `/subscriptions/${encodeURIComponent(assinaturaId)}`, {
    value: valorCentavos / 100,
    updatePendingPayments: true,
  })
}

export async function cancelarAssinatura(assinaturaId: string): Promise<void> {
  await chamar('DELETE', `/subscriptions/${encodeURIComponent(assinaturaId)}`)
}

export interface CobrancaAsaas {
  id: string
  status: string
  dueDate: string
  invoiceUrl?: string
}

/** Cobranças já geradas da assinatura, mais recentes primeiro. */
export async function cobrancasDaAssinatura(assinaturaId: string): Promise<CobrancaAsaas[]> {
  const lista = await chamar<{ data?: CobrancaAsaas[] }>(
    'GET',
    `/subscriptions/${encodeURIComponent(assinaturaId)}/payments?limit=10`
  )
  return [...(lista.data ?? [])].sort((a, b) => b.dueDate.localeCompare(a.dueDate))
}
