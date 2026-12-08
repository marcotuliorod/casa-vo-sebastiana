import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { NEGOCIO_CASA_ID } from '@/lib/negocio/contexto'

// Cadastro de donos de negócio: ninguém cadastrado (só a allowlist da plataforma)
vi.mock('@/lib/negocio/membros', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/negocio/membros')>()),
  negociosDoMembro: vi.fn(async () => []),
  todosOsNegocios: vi.fn(async () => []),
  emailsDosDonos: vi.fn(async () => []),
}))
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
const onConflictDoUpdate = vi.fn()
const values = vi.fn(() => ({ onConflictDoUpdate }))
vi.mock('@/lib/db', () => ({ db: { insert: vi.fn(() => ({ values })) } }))
vi.mock('@/lib/auth/config', () => ({ auth: vi.fn() }))
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }))
const getInfoCasa = vi.fn()
vi.mock('@/lib/queries/casa', async (original) => ({
  ...(await original<typeof import('@/lib/queries/casa')>()),
  getInfoCasa: () => getInfoCasa(),
}))

import { auth } from '@/lib/auth/config'
import { enviarEmailTesteContato, salvarInfoCasa } from '@/lib/actions/casa'
import { INFO_CASA_VAZIA } from '@/lib/queries/casa'

/** A Casa é o negócio padrão do servidor: só ela usa o EMAIL_REPLY_TO como contato */
const CASA = { ...INFO_CASA_VAZIA, negocioPadrao: true }
import { zerarLimites } from '@/lib/rate-limit'

const mockAuth = auth as ReturnType<typeof vi.fn>

function form(campos: Record<string, string> = {}) {
  const fd = new FormData()
  const padrao = {
    endereco: 'Rua das Flores, 10 — Centro',
    link_mapa: 'https://maps.app.goo.gl/abc',
    email_contato: 'Contato@Casa.org',
    telefone_contato: '(11) 99999-9999',
    orientacoes: 'Chegue 15 minutos antes.',
    politica_cancelamento: '',
    responsavel_dados: 'Associação Casa de Vó Sebastiana',
  }
  Object.entries({ ...padrao, ...campos }).forEach(([k, v]) => fd.set(k, v))
  return fd
}

beforeEach(() => {
  vi.clearAllMocks()
  process.env.ADMIN_EMAILS = 'admin@test.com'
  mockAuth.mockResolvedValue({ user: { email: 'admin@test.com', id: 'u1' }, expires: '2099-01-01T00:00:00.000Z' })
  onConflictDoUpdate.mockResolvedValue([])
})

describe('salvarInfoCasa', () => {
  it('exige login de administrador', async () => {
    mockAuth.mockResolvedValue(null)
    expect(await salvarInfoCasa(null, form())).toEqual({ erro: 'Não autorizado.' })
    expect(values).not.toHaveBeenCalled()
  })

  it('salva a linha do negócio atual, com e-mail em minúsculas e campos vazios como null', async () => {
    expect(await salvarInfoCasa(null, form())).toEqual({ ok: true })
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        negocioId: expect.anything(), // o negócio da consulta, decidido no banco (negocioDaConsulta)
        endereco: 'Rua das Flores, 10 — Centro',
        emailContato: 'contato@casa.org',
        politicaCancelamento: null,
      })
    )
    expect(onConflictDoUpdate).toHaveBeenCalledWith(
      expect.objectContaining({ set: expect.objectContaining({ orientacoes: 'Chegue 15 minutos antes.' }) })
    )
  })

  it('sem os campos novos, fica presencial, sem sala e com a agenda discreta', async () => {
    expect(await salvarInfoCasa(null, form())).toEqual({ ok: true })
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({ modalidade: 'presencial', linkSala: null, agendaDetalhada: false })
    )
  })

  it('grava atendimento online, link da sala e agenda detalhada', async () => {
    const r = await salvarInfoCasa(
      null,
      form({ modalidade: 'ambos', link_sala: 'https://meet.google.com/abc-defg-hij', agenda_detalhada: 'sim' })
    )
    expect(r).toEqual({ ok: true })
    expect(values).toHaveBeenCalledWith(
      expect.objectContaining({
        modalidade: 'ambos',
        linkSala: 'https://meet.google.com/abc-defg-hij',
        agendaDetalhada: true,
      })
    )
  })

  it('recusa modalidade desconhecida e link de sala sem https', async () => {
    expect(await salvarInfoCasa(null, form({ modalidade: 'hibrido' }))).toEqual(
      expect.objectContaining({ campo: 'modalidade' })
    )
    expect(await salvarInfoCasa(null, form({ link_sala: 'meet.google.com/x' }))).toEqual(
      expect.objectContaining({ campo: 'link_sala' })
    )
    expect(values).not.toHaveBeenCalled()
  })

  it('aceita tudo em branco (apaga as informações)', async () => {
    const vazio = Object.fromEntries(
      ['endereco', 'link_mapa', 'email_contato', 'telefone_contato', 'orientacoes', 'politica_cancelamento', 'responsavel_dados'].map((c) => [c, ''])
    )
    expect(await salvarInfoCasa(null, form(vazio))).toEqual({ ok: true })
    expect(values).toHaveBeenCalledWith(expect.objectContaining({ endereco: null, linkMapa: null, emailContato: null }))
  })

  it.each(['http://maps.google.com/x', 'maps.google.com', 'javascript:alert(1)'])(
    'recusa link do mapa que não começa com https:// (%s)',
    async (link) => {
      const r = await salvarInfoCasa(null, form({ link_mapa: link }))
      expect(r?.campo).toBe('link_mapa')
      expect(values).not.toHaveBeenCalled()
    }
  )

  it('recusa e-mail de contato inválido', async () => {
    const r = await salvarInfoCasa(null, form({ email_contato: 'casa@' }))
    expect(r).toEqual({ erro: 'E-mail de contato inválido', campo: 'email_contato' })
  })

  it('recusa texto longo demais', async () => {
    const r = await salvarInfoCasa(null, form({ orientacoes: 'x'.repeat(2001) }))
    expect(r?.campo).toBe('orientacoes')
  })

  it('devolve o erro do banco', async () => {
    onConflictDoUpdate.mockRejectedValue(new Error('falha no banco'))
    expect(await salvarInfoCasa(null, form())).toEqual({ erro: 'falha no banco' })
  })
})

describe('enviarEmailTesteContato', () => {
  let fetchMock: ReturnType<typeof vi.fn>

  beforeEach(() => {
    zerarLimites()
    process.env.RESEND_API_KEY = 're_teste'
    process.env.EMAIL_FROM = 'Casa <nao-responda@casa.org>'
    delete process.env.EMAIL_REPLY_TO
    getInfoCasa.mockResolvedValue({ ...CASA, emailContato: 'contato@casa.org' })
    fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: 'msg_1' }), { status: 200 }))
    vi.stubGlobal('fetch', fetchMock)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function corpoEnviado() {
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit]
    return JSON.parse(String(init.body)) as { to: string[]; subject: string; text: string }
  }

  it('só administradores podem enviar', async () => {
    mockAuth.mockResolvedValue(null)
    expect(await enviarEmailTesteContato(null)).toEqual({ erro: 'Não autorizado.' })
    mockAuth.mockResolvedValue({ user: { email: 'intruso@x.com', id: 'u2' }, expires: '2099-01-01T00:00:00.000Z' })
    expect(await enviarEmailTesteContato(null)).toEqual({ erro: 'Não autorizado.' })
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('envia uma mensagem curta para o e-mail de contato e avisa que deu certo', async () => {
    expect(await enviarEmailTesteContato(null)).toEqual({ ok: true, para: 'contato@casa.org' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    const corpo = corpoEnviado()
    expect(corpo.to).toEqual(['contato@casa.org'])
    expect(corpo.subject).toContain('teste')
    expect(corpo.text).toContain('admin@test.com')
  })

  it('sem e-mail na tela da Casa, usa o EMAIL_REPLY_TO (o mesmo da página de Privacidade)', async () => {
    getInfoCasa.mockResolvedValue(CASA)
    process.env.EMAIL_REPLY_TO = 'Casa <respostas@casa.org>'
    expect(await enviarEmailTesteContato(null)).toEqual({ ok: true, para: 'respostas@casa.org' })
  })

  it('avisa quando não há e-mail de contato', async () => {
    getInfoCasa.mockResolvedValue(CASA)
    const r = await enviarEmailTesteContato(null)
    expect(r?.erro).toMatch(/Nenhum e-mail de contato/)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('avisa quando o envio de e-mails não está configurado no servidor', async () => {
    delete process.env.RESEND_API_KEY
    const r = await enviarEmailTesteContato(null)
    expect(r?.erro).toMatch(/não está configurado/)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('mostra o motivo quando o serviço de e-mail recusa', async () => {
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ message: 'Invalid `to` field' }), { status: 422 }))
    const r = await enviarEmailTesteContato(null)
    expect(r?.ok).toBeUndefined()
    expect(r?.erro).toContain('Invalid `to` field')
  })

  it('avisa quando o serviço de e-mail não responde', async () => {
    fetchMock.mockRejectedValue(new Error('timeout'))
    const r = await enviarEmailTesteContato(null)
    expect(r?.erro).toMatch(/não respondeu/)
  })

  it('limita a 3 envios por hora', async () => {
    for (let i = 0; i < 3; i++) expect(await enviarEmailTesteContato(null)).toMatchObject({ ok: true })
    const r = await enviarEmailTesteContato(null)
    expect(r?.erro).toMatch(/Aguarde/)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })
})
