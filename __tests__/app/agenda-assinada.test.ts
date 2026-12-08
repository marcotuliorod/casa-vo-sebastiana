import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('@/lib/queries/agenda-assinada', () => ({
  donoDaAgenda: vi.fn(),
  compromissosDaAgenda: vi.fn(async () => [
    { titulo: 'Atendimento · Maria', data: '2026-12-10', inicio: '14:00', fim: '15:00', local: null, detalhes: null, uid: 'equipe-t1' },
  ]),
}))
vi.mock('@/lib/queries/casa', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/queries/casa')>()
  return {
    ...real,
    getInfoCasa: vi.fn(async () => ({ ...real.INFO_CASA_VAZIA, identidade: { ...real.INFO_CASA_VAZIA.identidade, nome: 'Espaço Respiro' } })),
  }
})

import { GET } from '@/app/portal/agenda/[codigo]/route'
import { donoDaAgenda } from '@/lib/queries/agenda-assinada'

const CODIGO = 'a'.repeat(48)
const chamar = (codigo: string) => GET(new Request('https://x'), { params: Promise.resolve({ codigo }) })

beforeEach(() => vi.mocked(donoDaAgenda).mockReset())

describe('link de assinatura da agenda', () => {
  it('código desconhecido: 404, sem dizer nada da agenda', async () => {
    vi.mocked(donoDaAgenda).mockResolvedValue(null)
    const r = await chamar(`${CODIGO}.ics`)
    expect(r.status).toBe(404)
    expect(donoDaAgenda).toHaveBeenCalledWith(CODIGO)
  })

  it('agenda do profissional: nome com o negócio, formato iCalendar e sem cache', async () => {
    vi.mocked(donoDaAgenda).mockResolvedValue({ tipo: 'profissional', id: 'p1', nome: 'Ana' })
    const r = await chamar(`${CODIGO}.ics`)
    expect(r.status).toBe(200)
    expect(r.headers.get('Content-Type')).toContain('text/calendar')
    expect(r.headers.get('Cache-Control')).toContain('no-store')
    expect(r.headers.get('X-Robots-Tag')).toBe('noindex')
    const corpo = await r.text()
    expect(corpo).toContain('X-WR-CALNAME:Ana · Espaço Respiro')
    expect(corpo).toContain('UID:equipe-t1')
  })

  it('agenda do negócio leva só o nome do negócio', async () => {
    vi.mocked(donoDaAgenda).mockResolvedValue({ tipo: 'negocio' })
    const corpo = await (await chamar(CODIGO)).text()
    expect(corpo).toContain('X-WR-CALNAME:Espaço Respiro')
  })
})
