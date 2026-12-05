import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const podeEntrar = vi.hoisted(() => vi.fn(async () => true))
vi.mock('@/lib/auth/acesso-login', () => ({ podeEntrarNoPainel: podeEntrar }))

import { montarUrlDeConfirmacao, enviarLinkDeAcesso } from '@/lib/auth/link-email'
import { zerarLimites } from '@/lib/rate-limit'

const URL_AUTHJS =
  'https://agenda.mtrm.tech/api/auth/callback/resend?callbackUrl=https%3A%2F%2Fagenda.mtrm.tech&token=abc123&email=a%40b.com'

describe('montarUrlDeConfirmacao', () => {
  it('aponta para /auth/confirmar no mesmo host e preserva token, email e callbackUrl', () => {
    const url = new URL(montarUrlDeConfirmacao(URL_AUTHJS))
    expect(url.origin).toBe('https://agenda.mtrm.tech')
    expect(url.pathname).toBe('/auth/confirmar')
    expect(url.searchParams.get('token')).toBe('abc123')
    expect(url.searchParams.get('email')).toBe('a@b.com')
    expect(url.searchParams.get('callbackUrl')).toBe('https://agenda.mtrm.tech')
  })

  it('não expõe o endpoint de callback (que consome o token) no link do e-mail', () => {
    expect(montarUrlDeConfirmacao(URL_AUTHJS)).not.toContain('/api/auth/callback')
  })
})

describe('enviarLinkDeAcesso', () => {
  const fetchMock = vi.fn()

  // O envio roda depois da resposta: espera as tarefas pendentes terminarem
  const esvaziar = () => new Promise((r) => setTimeout(r, 0))

  beforeEach(() => {
    zerarLimites()
    vi.stubGlobal('fetch', fetchMock)
    podeEntrar.mockReset().mockResolvedValue(true)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    fetchMock.mockReset()
    vi.restoreAllMocks()
  })

  it('envia o e-mail pela API do Resend com o link de confirmação', async () => {
    fetchMock.mockResolvedValue({ ok: true })
    await enviarLinkDeAcesso({
      identifier: 'a@b.com',
      url: URL_AUTHJS,
      provider: { apiKey: 're_test', from: 'Casa <login@x.com>' },
    })
    await esvaziar()

    const [endpoint, init] = fetchMock.mock.calls[0]
    expect(endpoint).toBe('https://api.resend.com/emails')
    expect(init.headers.Authorization).toBe('Bearer re_test')
    const body = JSON.parse(init.body)
    expect(body.to).toBe('a@b.com')
    expect(body.text).toContain('/auth/confirmar?')
    expect(body.html).toContain('/auth/confirmar?')
    expect(body.html).not.toContain('/api/auth/callback')
    // O painel é da plataforma: remetente (calmarca.com), respostas, assunto e botão da Calmarca
    expect(body.from).toBe('"Calmarca" <contato@calmarca.com>')
    expect(body.reply_to).toBe('calmarca.agenda@gmail.com')
    expect(body.subject).toContain('Calmarca')
    expect(body.html).toContain('background:#2F5D55')
  })

  it('não espera o envio (mesmo tempo de resposta com e sem acesso) e registra a recusa do Resend no log', async () => {
    let responder: (v: unknown) => void = () => {}
    fetchMock.mockReturnValue(new Promise((r) => (responder = r)))
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    // Volta antes de o Resend responder
    await enviarLinkDeAcesso({ identifier: 'a@b.com', url: URL_AUTHJS, provider: { apiKey: 'x', from: 'y' } })
    await esvaziar()
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(erro).not.toHaveBeenCalled()

    responder({ ok: false, json: async () => ({ message: 'invalid' }) })
    await esvaziar()
    expect(erro).toHaveBeenCalledWith('[Login] Resend recusou o link de acesso:', expect.stringContaining('invalid'))
  })

  it('falha de rede vai para o log, sem derrubar nada', async () => {
    fetchMock.mockRejectedValue(new Error('timeout'))
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    await enviarLinkDeAcesso({ identifier: 'a@b.com', url: URL_AUTHJS, provider: { apiKey: 'x', from: 'y' } })
    await esvaziar()
    expect(erro).toHaveBeenCalledWith('[Login] Falha ao enviar o link de acesso:', 'timeout')
  })

  it('e-mail sem acesso ao painel: não envia nada', async () => {
    podeEntrar.mockResolvedValue(false)
    await enviarLinkDeAcesso({ identifier: 'curioso@b.com', url: URL_AUTHJS, provider: { apiKey: 'x', from: 'y' } })
    await esvaziar()
    expect(podeEntrar).toHaveBeenCalledWith('curioso@b.com')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('passa de 5 pedidos por hora para o mesmo e-mail: o 6º não é enviado', async () => {
    fetchMock.mockResolvedValue({ ok: true })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    const pedido = { identifier: 'Admin@Casa.org', url: URL_AUTHJS, provider: { apiKey: 're_test', from: 'Casa <login@x.com>' } }
    for (let i = 0; i < 5; i++) await enviarLinkDeAcesso(pedido)
    await esvaziar()
    expect(fetchMock).toHaveBeenCalledTimes(5)

    await enviarLinkDeAcesso({ ...pedido, identifier: 'admin@casa.org' })
    await esvaziar()
    expect(fetchMock).toHaveBeenCalledTimes(5)
  })
})
