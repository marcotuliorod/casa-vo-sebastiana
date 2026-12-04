import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { enviarWhatsApp, limparParametro, numeroParaWhatsApp, whatsappConfigurado } from '@/lib/whatsapp/cliente'
import { MODELOS, mensagemCliente, mensagemDono, totalParametros, type DadosAviso } from '@/lib/whatsapp/modelos'

const dados: DadosAviso = {
  nomeNegocio: 'Estúdio Luz',
  nomeCliente: 'Ana Maria Souza',
  telefoneCliente: '+5531999998888',
  dataAgendada: '2026-12-11',
  horaInicio: '14:30',
  link: 'https://agenda.mtrm.tech/estudio-luz/agendamento/abc',
}

describe('numeroParaWhatsApp', () => {
  it('aceita celular com e sem DDI e devolve só dígitos com 55', () => {
    expect(numeroParaWhatsApp('+55 (31) 99999-8888')).toBe('5531999998888')
    expect(numeroParaWhatsApp('(31) 99999-8888')).toBe('5531999998888')
    expect(numeroParaWhatsApp('3133334444')).toBe('553133334444')
  })
  it('recusa número curto ou vazio', () => {
    expect(numeroParaWhatsApp('9999-8888')).toBeNull()
    expect(numeroParaWhatsApp(null)).toBeNull()
  })
})

describe('limparParametro', () => {
  it('tira quebras de linha e espaços repetidos (a Meta recusa)', () => {
    expect(limparParametro('Ana\nMaria\t  Souza')).toBe('Ana Maria Souza')
  })
  it('nunca manda vazio', () => {
    expect(limparParametro('   ')).toBe('-')
  })
})

describe('modelos', () => {
  it('cada aviso ao cliente preenche todos os {{n}} do texto', () => {
    for (const tipo of ['recebido', 'confirmado', 'remarcado', 'cancelado', 'lembrete'] as const) {
      const msg = mensagemCliente(tipo, dados)
      expect(msg.modelo).toBe(MODELOS[tipo].nome)
      expect(msg.parametros).toHaveLength(totalParametros(MODELOS[tipo].corpo))
    }
  })
  it('aviso ao cliente usa o primeiro nome, o nome do negócio e a data por extenso', () => {
    const msg = mensagemCliente('confirmado', dados)
    expect(msg.parametros).toEqual(['Ana', 'Estúdio Luz', 'sexta-feira, 11 de dezembro', '14:30', dados.link])
  })
  it('aviso ao dono preenche todos os {{n}} e mostra o telefone formatado', () => {
    const corpos = { novo: MODELOS.donoNovo, remarcado: MODELOS.donoRemarcado, cancelado: MODELOS.donoCancelado }
    for (const tipo of ['novo', 'remarcado', 'cancelado'] as const) {
      const msg = mensagemDono(tipo, dados)
      expect(msg.modelo).toBe(corpos[tipo].nome)
      expect(msg.parametros).toHaveLength(totalParametros(corpos[tipo].corpo))
      expect(msg.parametros[2]).toBe('(31) 99999-8888')
    }
  })
  it('textos seguem as regras da Meta: não começam nem terminam com {{n}} e numeram na ordem', () => {
    for (const m of Object.values(MODELOS)) {
      expect(m.corpo).not.toMatch(/^\{\{\d+\}\}/)
      expect(m.corpo).not.toMatch(/\{\{\d+\}\}$/)
      const ordem = (m.corpo.match(/\{\{(\d+)\}\}/g) ?? []).map((v) => Number(v.replace(/\D/g, '')))
      expect(ordem).toEqual(ordem.map((_, i) => i + 1))
    }
  })
  it('nomes de modelo seguem a regra da Meta (minúsculas, números e _)', () => {
    for (const m of Object.values(MODELOS)) expect(m.nome).toMatch(/^[a-z0-9_]+$/)
  })
})

describe('enviarWhatsApp', () => {
  const fetchMock = vi.fn()
  beforeEach(() => {
    vi.stubGlobal('fetch', fetchMock)
    fetchMock.mockReset()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
  })

  it('desligado sem credenciais: não chama a API', async () => {
    vi.stubEnv('WHATSAPP_TOKEN', '')
    vi.stubEnv('WHATSAPP_NUMERO_ID', '')
    expect(whatsappConfigurado()).toBe(false)
    const r = await enviarWhatsApp('+5531999998888', mensagemCliente('confirmado', dados))
    expect(r.sucesso).toBe(false)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('envia o modelo em português com os parâmetros', async () => {
    vi.stubEnv('WHATSAPP_TOKEN', 'tok')
    vi.stubEnv('WHATSAPP_NUMERO_ID', '123')
    fetchMock.mockResolvedValue(new Response(JSON.stringify({ messages: [{ id: 'wamid.1' }] }), { status: 200 }))
    const r = await enviarWhatsApp('+5531999998888', mensagemCliente('confirmado', dados))
    expect(r).toEqual({ sucesso: true, idMensagem: 'wamid.1' })
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://graph.facebook.com/v24.0/123/messages')
    expect(init.headers.Authorization).toBe('Bearer tok')
    const corpo = JSON.parse(init.body)
    expect(corpo.to).toBe('5531999998888')
    expect(corpo.template.name).toBe('calmarca_agendamento_confirmado')
    expect(corpo.template.language.code).toBe('pt_BR')
    expect(corpo.template.components[0].parameters[1]).toEqual({ type: 'text', text: 'Estúdio Luz' })
  })

  it('erro da API volta como falha, sem lançar', async () => {
    vi.stubEnv('WHATSAPP_TOKEN', 'tok')
    vi.stubEnv('WHATSAPP_NUMERO_ID', '123')
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 132001, message: 'Template does not exist' } }), { status: 404 })
    )
    const r = await enviarWhatsApp('+5531999998888', mensagemCliente('confirmado', dados))
    expect(r.sucesso).toBe(false)
    expect(r.erro).toContain('132001')
  })

  it('falha de rede volta como falha, sem lançar', async () => {
    vi.stubEnv('WHATSAPP_TOKEN', 'tok')
    vi.stubEnv('WHATSAPP_NUMERO_ID', '123')
    fetchMock.mockRejectedValue(new Error('timeout'))
    const r = await enviarWhatsApp('+5531999998888', mensagemCliente('confirmado', dados))
    expect(r).toEqual({ sucesso: false, erro: 'timeout' })
  })
})
