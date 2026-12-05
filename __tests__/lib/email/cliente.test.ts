// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { emailConfigurado, enviarEmail, listaDeEmails, remetenteComNome } from '@/lib/email/cliente'

const EMAIL = { assunto: 'Assunto', texto: 'texto', html: '<p>html</p>' }
/** E-mail do negócio padrão (a Casa): sai de EMAIL_FROM */
const EMAIL_CASA = { ...EMAIL, doNegocioPadrao: true }

function mockFetch(status: number, corpo: unknown) {
  const fn = vi.fn(async () => new Response(JSON.stringify(corpo), { status }))
  vi.stubGlobal('fetch', fn)
  return fn
}

beforeEach(() => {
  process.env.RESEND_API_KEY = 're_teste'
  process.env.EMAIL_FROM = 'Casa <contato@exemplo.com>'
  delete process.env.AUTH_EMAIL_FROM
  delete process.env.EMAIL_REPLY_TO
  delete process.env.EMAIL_FROM_CALMARCA
})
afterEach(() => vi.unstubAllGlobals())

describe('listaDeEmails', () => {
  it('separa por vírgula, tira espaços e vazios', () => {
    expect(listaDeEmails(' a@x.com , b@y.com,, ')).toEqual(['a@x.com', 'b@y.com'])
  })
  it('null/undefined/vazio → lista vazia', () => {
    expect(listaDeEmails(null)).toEqual([])
    expect(listaDeEmails(undefined)).toEqual([])
    expect(listaDeEmails('')).toEqual([])
  })
})

describe('emailConfigurado', () => {
  it('exige chave e remetente', () => {
    expect(emailConfigurado()).toBe(true)
    delete process.env.RESEND_API_KEY
    expect(emailConfigurado()).toBe(false)
  })
  it('usa AUTH_EMAIL_FROM como remetente quando não há EMAIL_FROM', () => {
    delete process.env.EMAIL_FROM
    expect(emailConfigurado()).toBe(false)
    process.env.AUTH_EMAIL_FROM = 'Login <login@exemplo.com>'
    expect(emailConfigurado()).toBe(true)
  })
})

describe('enviarEmail', () => {
  it('chama a API do Resend com remetente, destinatários e conteúdo', async () => {
    const fetchMock = mockFetch(200, { id: 'msg-1' })

    const resultado = await enviarEmail(['a@x.com', 'b@y.com'], EMAIL_CASA)

    expect(resultado).toEqual({ sucesso: true, idMensagem: 'msg-1' })
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.resend.com/emails')
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer re_teste')
    expect(JSON.parse(init.body as string)).toEqual({
      from: 'Casa <contato@exemplo.com>',
      to: ['a@x.com', 'b@y.com'],
      subject: 'Assunto',
      html: '<p>html</p>',
      text: 'texto',
    })
  })

  it('limita o tempo de espera do Resend (sinal de cancelamento na chamada)', async () => {
    const fetchMock = mockFetch(200, { id: 'msg-1' })

    await enviarEmail(['a@x.com'], EMAIL)

    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(init.signal).toBeInstanceOf(AbortSignal)
  })

  it('quando o Resend não responde a tempo, lança (e o envio cai na fila de reenvio)', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new DOMException('The operation was aborted due to timeout', 'TimeoutError')
    }))

    await expect(enviarEmail(['a@x.com'], EMAIL)).rejects.toThrow(/timeout/)
  })

  it('na Casa, inclui reply_to quando EMAIL_REPLY_TO está definido', async () => {
    process.env.EMAIL_REPLY_TO = 'casa@exemplo.com'
    const fetchMock = mockFetch(200, { id: 'msg-1' })

    await enviarEmail(['a@x.com'], EMAIL_CASA)

    const init = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1]
    expect(JSON.parse(init.body as string).reply_to).toBe('casa@exemplo.com')
  })

  it('fora da Casa, sai de contato@calmarca.com e as respostas vão para o e-mail da Calmarca', async () => {
    process.env.EMAIL_REPLY_TO = 'casa@exemplo.com'
    const fetchMock = mockFetch(200, { id: 'msg-1' })

    await enviarEmail(['a@x.com'], { ...EMAIL, remetenteNome: 'Espaço Respiro' })

    const corpo = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)
    expect(corpo.from).toBe('"Espaço Respiro" <contato@calmarca.com>')
    expect(corpo.reply_to).toBe('calmarca.agenda@gmail.com')
  })

  it('o "responder para" do próprio e-mail (contato do negócio) vale mais que o padrão', async () => {
    const fetchMock = mockFetch(200, { id: 'msg-1' })

    await enviarEmail(['a@x.com'], { ...EMAIL, responderPara: 'contato@respiro.com' })

    const corpo = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)
    expect(corpo.reply_to).toBe('contato@respiro.com')
  })

  it('EMAIL_FROM_CALMARCA troca o remetente da Calmarca', async () => {
    process.env.EMAIL_FROM_CALMARCA = 'Calmarca <avisos@calmarca.com>'
    const fetchMock = mockFetch(200, { id: 'msg-1' })

    await enviarEmail(['a@x.com'], EMAIL)

    const corpo = JSON.parse((fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].body as string)
    expect(corpo.from).toBe('Calmarca <avisos@calmarca.com>')
  })

  it('erro da API volta como sucesso:false com a mensagem do Resend', async () => {
    mockFetch(403, { name: 'validation_error', message: 'Domínio não verificado' })

    expect(await enviarEmail(['a@x.com'], EMAIL)).toEqual({ sucesso: false, erro: 'Domínio não verificado' })
  })

  it('lança quando não está configurado (vira item da fila em quem chama)', async () => {
    delete process.env.RESEND_API_KEY
    const fetchMock = mockFetch(200, {})

    await expect(enviarEmail(['a@x.com'], EMAIL)).rejects.toThrow(/RESEND_API_KEY/)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('remetente com o nome do negócio', () => {
  it('troca o nome e mantém o endereço', () => {
    expect(remetenteComNome('Casa <contato@exemplo.com>', 'Estúdio Luz')).toBe('"Estúdio Luz" <contato@exemplo.com>')
    expect(remetenteComNome('contato@exemplo.com', 'Estúdio Luz')).toBe('"Estúdio Luz" <contato@exemplo.com>')
  })

  it('sem nome, fica o remetente do servidor', () => {
    expect(remetenteComNome('Casa <contato@exemplo.com>', '')).toBe('Casa <contato@exemplo.com>')
    expect(remetenteComNome('Casa <contato@exemplo.com>', undefined)).toBe('Casa <contato@exemplo.com>')
  })

  it('limpa aspas, sinais de endereço e quebras de linha do nome', () => {
    expect(remetenteComNome('x@exemplo.com', 'A "B" <c@d>\r\nBcc: e@f')).toBe('"A B c@d Bcc: e@f" <x@exemplo.com>')
  })

  it('o envio usa o nome que veio no e-mail', async () => {
    const fetch = mockFetch(200, { id: 'm1' })
    await enviarEmail(['a@b.com'], { ...EMAIL_CASA, remetenteNome: 'Casa de Vó Sebastiana' })
    const corpo = JSON.parse((fetch.mock.calls[0] as unknown as [string, { body: string }])[1].body)
    expect(corpo.from).toBe('"Casa de Vó Sebastiana" <contato@exemplo.com>')
  })

  it('aceita outro remetente no lugar de EMAIL_FROM (repasse da Calmarca)', async () => {
    const fetch = mockFetch(200, { id: 'm1' })
    await enviarEmail(['a@b.com'], { ...EMAIL_CASA, remetenteNome: 'Calmarca' }, { remetente: 'Outro <outro@calmarca.com>' })
    const corpo = JSON.parse((fetch.mock.calls[0] as unknown as [string, { body: string }])[1].body)
    expect(corpo.from).toBe('"Calmarca" <outro@calmarca.com>')
  })
})
