import { describe, it, expect, vi, beforeEach } from 'vitest'

// after() roda o callback depois da resposta; aqui guardamos para rodar no teste
const pendentes: Array<() => Promise<void>> = []
vi.mock('next/server', () => ({ after: (fn: () => Promise<void>) => pendentes.push(fn) }))
vi.mock('next/headers', () => ({ cookies: vi.fn() }))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/navigation', () => ({ redirect: vi.fn(), notFound: vi.fn(), unstable_rethrow: vi.fn() }))
vi.mock('@/lib/email/cliente', () => ({ enviarEmail: vi.fn() }))
vi.mock('@/lib/negocio/avisos', () => ({ emailsDeAviso: vi.fn() }))
vi.mock('@/lib/negocio/atual', () => ({
  negocioAtual: vi.fn(async () => '00000000-0000-4000-8000-000000000009'),
  caminhoDoNegocio: vi.fn(async (c: string) => `/estudio${c}`),
}))
vi.mock('@/lib/queries/casa', async (orig) => ({
  ...(await orig<typeof import('@/lib/queries/casa')>()),
  getInfoCasa: vi.fn(async () => (await orig<typeof import('@/lib/queries/casa')>()).INFO_CASA_VAZIA),
}))
vi.mock('@/lib/queries/pedidos-dados', () => ({ dadosDoClientePorEmail: vi.fn() }))
vi.mock('@/lib/auth/admin', () => ({ getAdminUser: vi.fn() }))

const inserir = vi.fn()
const atualizar = vi.fn()
vi.mock('@/lib/db', () => ({
  db: {
    insert: () => ({ values: (v: unknown) => ({ returning: () => inserir(v) }) }),
    update: () => ({ set: (v: unknown) => ({ where: () => ({ returning: () => atualizar(v) }) }) }),
  },
}))

import { cookies } from 'next/headers'
import { enviarEmail } from '@/lib/email/cliente'
import { emailsDeAviso } from '@/lib/negocio/avisos'
import { dadosDoClientePorEmail } from '@/lib/queries/pedidos-dados'
import { getAdminUser } from '@/lib/auth/admin'
import { gerarTokenHistorico } from '@/lib/historico/token'
import { marcarPedidoAtendido, pedirSobreDados } from '@/lib/actions/pedidos-dados'
import { MENSAGEM_LIMITE, zerarLimites } from '@/lib/rate-limit'

const mockCookies = vi.mocked(cookies)
const mockEnviar = vi.mocked(enviarEmail)
const mockDados = vi.mocked(dadosDoClientePorEmail)

function comAcesso(token: string | null) {
  mockCookies.mockResolvedValue({ get: () => (token ? { value: token } : undefined) } as never)
}

function form(tipo: string, mensagem = '') {
  const fd = new FormData()
  fd.set('tipo', tipo)
  fd.set('mensagem', mensagem)
  return fd
}

async function rodarPendentes() {
  while (pendentes.length) await pendentes.shift()!()
}

const CADASTRO = {
  nome: 'Maria',
  telefone: '+5531999990000',
  email: 'maria@exemplo.com',
  notas: null,
  criadoEm: new Date(),
  consentimentoEm: new Date(),
  whatsappAutorizadoEm: null,
}

describe('pedirSobreDados', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    zerarLimites()
    pendentes.length = 0
    process.env.AUTH_SECRET = 'segredo-de-teste'
    process.env.NEXT_PUBLIC_BASE_URL = 'https://calmarca.exemplo'
    comAcesso(gerarTokenHistorico('maria@exemplo.com'))
    mockDados.mockResolvedValue([CADASTRO])
    inserir.mockResolvedValue([{ criadoEm: new Date('2026-12-05T12:00:00Z') }])
    vi.mocked(emailsDeAviso).mockResolvedValue(['dono@estudio.com'])
    mockEnviar.mockResolvedValue({ sucesso: true, idMensagem: 'm1' })
  })

  it('sem o link de acesso válido, não registra nada', async () => {
    comAcesso(null)
    expect(await pedirSobreDados(null, form('exclusao'))).toHaveProperty('erro')
    comAcesso('token-falso.assinatura')
    expect(await pedirSobreDados(null, form('exclusao'))).toHaveProperty('erro')
    expect(inserir).not.toHaveBeenCalled()
  })

  it('recusa tipo desconhecido e correção sem explicação', async () => {
    expect(await pedirSobreDados(null, form('vender'))).toHaveProperty('erro')
    expect(await pedirSobreDados(null, form('correcao', ' '))).toEqual({ erro: 'Conte o que precisa ser corrigido.' })
    expect(inserir).not.toHaveBeenCalled()
  })

  it('sem cadastro com o e-mail neste negócio, não registra', async () => {
    mockDados.mockResolvedValue([])
    expect(await pedirSobreDados(null, form('exclusao'))).toHaveProperty('erro')
    expect(inserir).not.toHaveBeenCalled()
  })

  it('registra com o e-mail do link (não um digitado), responde o prazo e avisa o negócio depois', async () => {
    const fd = form('correcao', 'Meu telefone mudou')
    fd.set('email', 'outra@pessoa.com')
    const estado = await pedirSobreDados(null, fd)

    expect(estado).toEqual({ enviado: true, prazo: '2026-12-20T12:00:00.000Z' })
    expect(inserir).toHaveBeenCalledWith(
      expect.objectContaining({ email: 'maria@exemplo.com', tipo: 'correcao', mensagem: 'Meu telefone mudou' })
    )
    expect(mockEnviar).not.toHaveBeenCalled()

    await rodarPendentes()
    expect(mockEnviar).toHaveBeenCalledTimes(1)
    const [para, email] = mockEnviar.mock.calls[0]
    expect(para).toEqual(['dono@estudio.com'])
    expect(email.assunto).toBe('Pedido para corrigir dados: maria@exemplo.com')
    expect(email.texto).toContain('Meu telefone mudou')
    expect(email.texto).toContain('20 de dezembro')
    expect(email.texto).toContain('https://calmarca.exemplo/admin/pedidos-dados')
  })

  it('no e-mail, o prazo usa o horário de Brasília, mesmo para pedido feito à noite', async () => {
    // 05/12 às 22h30 em Brasília (já é 06/12 em UTC): prazo em 20/12, e não 21/12
    inserir.mockResolvedValue([{ criadoEm: new Date('2026-12-06T01:30:00Z') }])
    await pedirSobreDados(null, form('exclusao'))
    await rodarPendentes()
    expect(mockEnviar.mock.calls[0][1].texto).toContain('Responda até 20 de dezembro')
  })

  it('exclusão sem mensagem é aceita', async () => {
    expect(await pedirSobreDados(null, form('exclusao'))).toHaveProperty('enviado', true)
    expect(inserir).toHaveBeenCalledWith(expect.objectContaining({ tipo: 'exclusao', mensagem: null }))
  })

  it('limita a quantidade de pedidos por e-mail', async () => {
    for (let i = 0; i < 5; i++) expect(await pedirSobreDados(null, form('exclusao'))).toHaveProperty('enviado')
    expect(await pedirSobreDados(null, form('exclusao'))).toEqual({ erro: MENSAGEM_LIMITE })
    expect(inserir).toHaveBeenCalledTimes(5)
  })
})

describe('marcarPedidoAtendido', () => {
  const ID = '6f1c2a4e-0000-4000-8000-000000000001'
  beforeEach(() => vi.clearAllMocks())

  it('só quem entra no painel marca', async () => {
    vi.mocked(getAdminUser).mockResolvedValue(null)
    expect(await marcarPedidoAtendido(ID)).toEqual({ erro: 'Não autorizado.' })
    expect(atualizar).not.toHaveBeenCalled()
  })

  it('guarda quando e por quem; avisa quando o pedido não existe ou já foi atendido', async () => {
    vi.mocked(getAdminUser).mockResolvedValue({ id: 'u1', email: 'dono@estudio.com', plataforma: false })
    atualizar.mockResolvedValue([{ id: ID }])
    expect(await marcarPedidoAtendido(ID)).toEqual({})
    expect(atualizar).toHaveBeenCalledWith(
      expect.objectContaining({ situacao: 'atendido', atendidoPor: 'dono@estudio.com', atendidoEm: expect.any(Date) })
    )
    atualizar.mockResolvedValue([])
    expect(await marcarPedidoAtendido(ID)).toHaveProperty('erro')
    expect(await marcarPedidoAtendido('nao-e-uuid')).toEqual({ erro: 'Pedido não encontrado.' })
  })
})
