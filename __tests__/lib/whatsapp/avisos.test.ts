import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

const getInfoCasa = vi.fn()
const findFirst = vi.fn()
const enviarWhatsApp = vi.fn()

vi.mock('@/lib/queries/casa', () => ({ getInfoCasa: () => getInfoCasa() }))
vi.mock('@/lib/db', () => ({ db: { query: { agendamentos: { findFirst: (...a: unknown[]) => findFirst(...a) } } } }))
vi.mock('@/lib/negocio/contexto', () => ({ doNegocio: () => undefined }))
vi.mock('@/lib/negocio/atual', () => ({ urlDoNegocio: async () => 'https://agenda.mtrm.tech/luz' }))
vi.mock('@/lib/whatsapp/cliente', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/whatsapp/cliente')>()),
  enviarWhatsApp: (...a: unknown[]) => enviarWhatsApp(...a),
}))

import { avisarClienteWhatsApp, avisarDonoWhatsApp, whatsappNoFormulario } from '@/lib/whatsapp/avisos'

const agendamento = (autorizado: boolean) => ({
  id: 'ag1',
  dataAgendada: '2026-12-11',
  horaInicio: '14:30:00',
  tokenPublico: 'tok1',
  cliente: { nome: 'Ana Souza', telefone: '+5531999998888', whatsappAutorizadoEm: autorizado ? new Date() : null },
})

function info(whatsappAvisos: boolean, whatsappDono: string | null = null) {
  return { whatsappAvisos, whatsappDono, identidade: { nome: 'Estúdio Luz' } }
}

describe('avisos pelo WhatsApp', () => {
  beforeEach(() => {
    vi.stubEnv('WHATSAPP_TOKEN', 'tok')
    vi.stubEnv('WHATSAPP_NUMERO_ID', '123')
    enviarWhatsApp.mockReset().mockResolvedValue({ sucesso: true })
    findFirst.mockReset()
  })
  afterEach(() => vi.unstubAllEnvs())

  it('sem credenciais no servidor: nada sai e o formulário não oferece', async () => {
    vi.stubEnv('WHATSAPP_TOKEN', '')
    getInfoCasa.mockResolvedValue(info(true, '+5531988887777'))
    findFirst.mockResolvedValue(agendamento(true))
    expect(await whatsappNoFormulario()).toBe(false)
    await avisarClienteWhatsApp('confirmado', 'ag1')
    await avisarDonoWhatsApp('novo', 'ag1')
    expect(enviarWhatsApp).not.toHaveBeenCalled()
  })

  it('negócio com os avisos desligados (como a Casa hoje): nada sai', async () => {
    getInfoCasa.mockResolvedValue(info(false, '+5531988887777'))
    findFirst.mockResolvedValue(agendamento(true))
    expect(await whatsappNoFormulario()).toBe(false)
    await avisarClienteWhatsApp('confirmado', 'ag1')
    await avisarDonoWhatsApp('novo', 'ag1')
    expect(enviarWhatsApp).not.toHaveBeenCalled()
  })

  it('cliente que não pediu os avisos não recebe', async () => {
    getInfoCasa.mockResolvedValue(info(true))
    findFirst.mockResolvedValue(agendamento(false))
    await avisarClienteWhatsApp('confirmado', 'ag1')
    expect(enviarWhatsApp).not.toHaveBeenCalled()
  })

  it('cliente que pediu recebe, com o link do agendamento no endereço do negócio', async () => {
    getInfoCasa.mockResolvedValue(info(true))
    findFirst.mockResolvedValue(agendamento(true))
    expect(await whatsappNoFormulario()).toBe(true)
    await avisarClienteWhatsApp('lembrete', 'ag1')
    expect(enviarWhatsApp).toHaveBeenCalledTimes(1)
    const [telefone, msg] = enviarWhatsApp.mock.calls[0]
    expect(telefone).toBe('+5531999998888')
    expect(msg.modelo).toBe('calmarca_lembrete_vespera')
    expect(msg.parametros).toContain('https://agenda.mtrm.tech/luz/agendamento/tok1')
  })

  it('dono só recebe quando há celular cadastrado', async () => {
    getInfoCasa.mockResolvedValue(info(true))
    findFirst.mockResolvedValue(agendamento(false))
    await avisarDonoWhatsApp('novo', 'ag1')
    expect(enviarWhatsApp).not.toHaveBeenCalled()

    getInfoCasa.mockResolvedValue(info(true, '+5531988887777'))
    await avisarDonoWhatsApp('cancelado', 'ag1')
    expect(enviarWhatsApp).toHaveBeenCalledWith('+5531988887777', expect.objectContaining({ modelo: 'calmarca_dono_cancelado' }))
  })

  it('erro no banco não escapa (o agendamento segue normal)', async () => {
    getInfoCasa.mockResolvedValue(info(true, '+5531988887777'))
    findFirst.mockRejectedValue(new Error('banco fora'))
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    await expect(avisarClienteWhatsApp('confirmado', 'ag1')).resolves.toBeUndefined()
    await expect(avisarDonoWhatsApp('novo', 'ag1')).resolves.toBeUndefined()
    erro.mockRestore()
  })
})
