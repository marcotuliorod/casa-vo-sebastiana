// @vitest-environment node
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
    getInfoCasa.mockResolvedValue({ ...INFO_CASA_VAZIA, emailContato: 'lgpd@mtrm.tech', emailRepasse: 'dono@gmail.com' })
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
      expect.objectContaining({ assunto: '[Contato do site] Pedido' }),
      { responderPara: 'consulente@gmail.com' }
    )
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
})
