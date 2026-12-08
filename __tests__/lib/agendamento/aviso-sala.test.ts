import { beforeEach, describe, expect, it, vi } from 'vitest'

const findFirst = vi.fn()
vi.mock('@/lib/db', () => ({ db: { query: { agendamentos: { findFirst: (...a: unknown[]) => findFirst(...a) } } } }))
vi.mock('@/lib/negocio/contexto', () => ({ doNegocio: vi.fn(() => undefined) }))
vi.mock('@/lib/negocio/atual', () => ({ urlDoNegocio: vi.fn(async () => 'https://calmarca.com/espaco') }))
vi.mock('@/lib/queries/casa', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/queries/casa')>()
  return { ...real, getInfoCasa: vi.fn(async () => ({ ...real.INFO_CASA_VAZIA, linkSala: 'https://meet.google.com/negocio' })) }
})
vi.mock('@/lib/queries/mediuns', () => ({
  getLinkSalaDoMedium: vi.fn(async (id: string) => (id === 'ana' ? 'https://zoom.us/j/ana' : null)),
}))
vi.mock('@/lib/email/envio', () => ({ enviarEmailComFila: vi.fn(async () => undefined) }))

import { avisarSeSalaMudou, salaAtual } from '@/lib/agendamento/aviso-sala'
import { enviarEmailComFila } from '@/lib/email/envio'

const AG = {
  id: 'ag-1',
  online: true,
  status: 'confirmado',
  mediumId: 'ana',
  dataAgendada: '2026-12-10',
  horaInicio: '14:00:00',
  horaFim: '15:00:00',
  tokenPublico: 'tok',
  cliente: { nome: 'Maria', email: 'maria@exemplo.com' },
}

beforeEach(() => vi.clearAllMocks())

describe('aviso de sala nova', () => {
  it('sala atual: a do profissional, senão a do negócio; presencial não tem', async () => {
    findFirst.mockResolvedValueOnce({ online: true, mediumId: null })
    expect(await salaAtual('ag-1')).toBe('https://meet.google.com/negocio')
    findFirst.mockResolvedValueOnce({ online: false, mediumId: 'ana' })
    expect(await salaAtual('ag-1')).toBeNull()
  })

  it('confirmado e online com sala nova: reenvia a confirmação com o link novo', async () => {
    findFirst.mockResolvedValueOnce(AG)
    await avisarSeSalaMudou('ag-1', 'https://meet.google.com/negocio')
    expect(enviarEmailComFila).toHaveBeenCalledTimes(1)
    const envio = vi.mocked(enviarEmailComFila).mock.calls[0][0]
    expect(envio.para).toEqual(['maria@exemplo.com'])
    expect(envio.email.texto).toContain('https://zoom.us/j/ana')
  })

  it('não manda nada se a sala é a mesma, se é pendente ou presencial', async () => {
    findFirst.mockResolvedValueOnce(AG)
    await avisarSeSalaMudou('ag-1', 'https://zoom.us/j/ana')
    findFirst.mockResolvedValueOnce({ ...AG, status: 'pendente' })
    await avisarSeSalaMudou('ag-1', null)
    findFirst.mockResolvedValueOnce({ ...AG, online: false })
    await avisarSeSalaMudou('ag-1', null)
    expect(enviarEmailComFila).not.toHaveBeenCalled()
  })
})
