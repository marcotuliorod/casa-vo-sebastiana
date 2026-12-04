import { describe, expect, it, vi, beforeEach } from 'vitest'

vi.mock('@/lib/auth/admin', () => ({ getUsuarioDoPainel: vi.fn() }))
vi.mock('@/lib/negocio/identidade-servidor', async () => {
  const { IDENTIDADE_NEUTRA } = await import('@/lib/negocio/identidade')
  return { getIdentidade: vi.fn(async () => IDENTIDADE_NEUTRA) }
})
vi.mock('@/lib/exportacao/planilhas', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/exportacao/planilhas')>()),
  gerarPlanilha: vi.fn(async () => '﻿Nome\r\n'),
}))

import { getUsuarioDoPainel } from '@/lib/auth/admin'
import { GET } from '@/app/admin/exportar/[planilha]/route'

const pedir = (planilha: string) => GET(new Request('http://x'), { params: Promise.resolve({ planilha }) })

describe('download das planilhas (/admin/exportar/<planilha>)', () => {
  beforeEach(() => vi.clearAllMocks())

  it('recusa quem não administra', async () => {
    vi.mocked(getUsuarioDoPainel).mockResolvedValue(null)
    expect((await pedir('clientes')).status).toBe(401)
  })

  it('planilha desconhecida: 404', async () => {
    vi.mocked(getUsuarioDoPainel).mockResolvedValue({ id: '1', email: 'a@b.c', plataforma: false, soExportacao: false, suspenso: false, precisaAceitar: false })
    expect((await pedir('senhas')).status).toBe(404)
  })

  it('entrega o CSV como arquivo para baixar', async () => {
    vi.mocked(getUsuarioDoPainel).mockResolvedValue({ id: '1', email: 'a@b.c', plataforma: false, soExportacao: false, suspenso: false, precisaAceitar: false })
    const r = await pedir('clientes')
    expect(r.status).toBe(200)
    expect(r.headers.get('Content-Type')).toContain('text/csv')
    expect(r.headers.get('Content-Disposition')).toMatch(/^attachment; filename="clientes-\d{4}-\d{2}-\d{2}\.csv"$/)
  })

  it('dono de negócio desligado há menos de 30 dias ainda baixa', async () => {
    vi.mocked(getUsuarioDoPainel).mockResolvedValue({ id: '1', email: 'a@b.c', plataforma: false, soExportacao: true, suspenso: false, precisaAceitar: false })
    expect((await pedir('agendamentos')).status).toBe(200)
  })
})
