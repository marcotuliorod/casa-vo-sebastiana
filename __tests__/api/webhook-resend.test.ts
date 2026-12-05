// @vitest-environment node
import { createHmac } from 'node:crypto'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NextRequest } from 'next/server'

const getInfoCasa = vi.fn()
vi.mock('@/lib/queries/casa', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/queries/casa')>()),
  getInfoCasa: () => getInfoCasa(),
}))
const enviarEmail = vi.fn()
vi.mock('@/lib/email/cliente', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/email/cliente')>()),
  enviarEmail: (...a: unknown[]) => enviarEmail(...a),
}))

import { POST } from '@/app/api/webhooks/resend/route'
import { INFO_CASA_VAZIA } from '@/lib/queries/casa'

let contador = 0
function aviso(id = `email-${++contador}`, type = 'email.received') {
  return new NextRequest('http://localhost/api/webhooks/resend', {
    method: 'POST',
    body: JSON.stringify({ type, data: { email_id: id } }),
  })
}

const mensagem = {
  id: 'x',
  from: 'consulente@gmail.com',
  to: ['lgpd@mtrm.tech'],
  subject: 'Pedido',
  text: 'Quero meus dados',
  html: null,
}

describe('webhook do Resend (repasse do e-mail de contato)', () => {
  const fetchMock = vi.fn()
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    vi.stubEnv('RESEND_API_KEY', 're_teste')
    vi.stubEnv('EMAIL_FROM', 'Casa <contato@mtrm.tech>')
    fetchMock.mockReset().mockResolvedValue(new Response(JSON.stringify(mensagem), { status: 200 }))
    enviarEmail.mockReset().mockResolvedValue({ sucesso: true })
    getInfoCasa.mockResolvedValue({ ...INFO_CASA_VAZIA, emailContato: 'lgpd@mtrm.tech', emailRepasse: 'dono@gmail.com', negocioPadrao: true })
    vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('busca a mensagem na API e repassa, com resposta para quem escreveu', async () => {
    const res = await POST(aviso('abc-1'))
    expect(res.status).toBe(200)
    expect(fetchMock.mock.calls[0][0]).toBe('https://api.resend.com/emails/receiving/abc-1')
    expect(enviarEmail).toHaveBeenCalledWith(
      ['dono@gmail.com'],
      expect.objectContaining({ assunto: '[Contato do site] Pedido', doNegocioPadrao: true }),
      { responderPara: 'consulente@gmail.com' }
    )
  })

  it('repassa o que chega no contato LGPD da Calmarca para o e-mail da Calmarca', async () => {
    getInfoCasa.mockClear()
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ...mensagem, to: ['Calmarca <LGPD@calmarca.com>'] }), { status: 200 })
    )
    const res = await POST(aviso('calmarca-1'))
    expect(await res.json()).toEqual({ repassado: true })
    expect(getInfoCasa).not.toHaveBeenCalled()
    expect(enviarEmail).toHaveBeenCalledWith(
      ['calmarca.agenda@gmail.com'],
      expect.objectContaining({
        remetenteNome: 'Calmarca',
        doNegocioPadrao: false,
        texto: expect.stringContaining('lgpd@calmarca.com'),
      }),
      { responderPara: 'consulente@gmail.com' }
    )
  })

  it('repassa o que chega em contato@calmarca.com (respostas aos e-mails) para o e-mail da Calmarca', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ ...mensagem, to: ['contato@calmarca.com'] }), { status: 200 }))
    const res = await POST(aviso('calmarca-contato'))
    expect(await res.json()).toEqual({ repassado: true })
    expect(enviarEmail).toHaveBeenCalledWith(
      ['calmarca.agenda@gmail.com'],
      expect.objectContaining({ doNegocioPadrao: false, texto: expect.stringContaining('contato@calmarca.com') }),
      { responderPara: 'consulente@gmail.com' }
    )
  })

  it('não repassa para a Calmarca o que saiu da própria Calmarca (evita repasse em círculo)', async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ ...mensagem, from: 'Calmarca <contato@calmarca.com>', to: ['contato@calmarca.com'] }), {
        status: 200,
      })
    )
    await POST(aviso('calmarca-circulo'))
    expect(enviarEmail).not.toHaveBeenCalled()
  })

  it('não repassa o mesmo aviso duas vezes', async () => {
    await POST(aviso('repetido'))
    await POST(aviso('repetido'))
    expect(enviarEmail).toHaveBeenCalledTimes(1)
  })

  it('ignora outros eventos e ids que a API não conhece (aviso falso)', async () => {
    await POST(aviso(undefined, 'email.sent'))
    fetchMock.mockResolvedValueOnce(new Response('{}', { status: 404 }))
    const res = await POST(aviso())
    expect(res.status).toBe(200)
    expect(enviarEmail).not.toHaveBeenCalled()
  })

  it('não repassa sem e-mail para repasse no painel', async () => {
    getInfoCasa.mockResolvedValue({ ...INFO_CASA_VAZIA, emailContato: 'lgpd@mtrm.tech' })
    await POST(aviso())
    expect(enviarEmail).not.toHaveBeenCalled()
  })

  it('falha no envio responde 500 para o Resend tentar de novo', async () => {
    enviarEmail.mockResolvedValue({ sucesso: false, erro: 'limite' })
    const res = await POST(aviso())
    expect(res.status).toBe(500)
  })

  describe('com RESEND_WEBHOOK_SECRET (assinatura do Resend)', () => {
    const chave = Buffer.from('segredo-de-teste-com-tamanho-bom')
    const segredo = `whsec_${chave.toString('base64')}`

    function assinado(corpo: string, opcoes: { id?: string; quando?: number; chaveUsada?: Buffer } = {}) {
      const id = opcoes.id ?? 'msg_1'
      const quando = String(opcoes.quando ?? Math.floor(Date.now() / 1000))
      const assinatura = createHmac('sha256', opcoes.chaveUsada ?? chave)
        .update(`${id}.${quando}.${corpo}`)
        .digest('base64')
      return new NextRequest('http://localhost/api/webhooks/resend', {
        method: 'POST',
        body: corpo,
        headers: { 'svix-id': id, 'svix-timestamp': quando, 'svix-signature': `v1,${assinatura}` },
      })
    }
    const corpo = () => JSON.stringify({ type: 'email.received', data: { email_id: `assinado-${++contador}` } })

    beforeEach(() => vi.stubEnv('RESEND_WEBHOOK_SECRET', segredo))

    it('aceita aviso assinado pelo Resend', async () => {
      const res = await POST(assinado(corpo()))
      expect(res.status).toBe(200)
      expect(enviarEmail).toHaveBeenCalledTimes(1)
    })

    it('recusa aviso sem assinatura', async () => {
      const res = await POST(aviso())
      expect(res.status).toBe(401)
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('recusa assinatura feita com outra chave', async () => {
      const res = await POST(assinado(corpo(), { chaveUsada: Buffer.from('outra-chave') }))
      expect(res.status).toBe(401)
      expect(enviarEmail).not.toHaveBeenCalled()
    })

    it('recusa aviso com corpo trocado depois de assinado', async () => {
      const original = assinado(corpo())
      const trocado = new NextRequest(original.url, {
        method: 'POST',
        headers: original.headers,
        body: JSON.stringify({ type: 'email.received', data: { email_id: 'outro' } }),
      })
      expect((await POST(trocado)).status).toBe(401)
    })

    it('recusa aviso antigo (mais de 5 minutos)', async () => {
      const res = await POST(assinado(corpo(), { quando: Math.floor(Date.now() / 1000) - 600 }))
      expect(res.status).toBe(401)
    })
  })
})
