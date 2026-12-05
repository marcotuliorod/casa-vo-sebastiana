import { describe, it, expect, beforeEach } from 'vitest'
import { MAX_AVISOS_POR_HORA, podeAvisar, zerarAvisos } from '@/lib/erros/registro'

describe('podeAvisar', () => {
  beforeEach(() => zerarAvisos())

  it('limita os avisos por hora e libera depois de uma hora', () => {
    const t = 1_000_000_000
    for (let i = 0; i < MAX_AVISOS_POR_HORA; i++) expect(podeAvisar(t + i)).toBe(true)
    expect(podeAvisar(t + 100)).toBe(false)
    expect(podeAvisar(t + 60 * 60 * 1000 + 1)).toBe(true)
  })
})

describe('limite dos avisos de erros do navegador', () => {
  beforeEach(() => zerarAvisos())

  it('tem um limite à parte, que não consome o dos erros do servidor', async () => {
    const { MAX_AVISOS_NAVEGADOR_POR_HORA } = await import('@/lib/erros/registro')
    const t = 2_000_000_000
    for (let i = 0; i < MAX_AVISOS_NAVEGADOR_POR_HORA; i++) expect(podeAvisar(t, 'navegador')).toBe(true)
    expect(podeAvisar(t, 'navegador')).toBe(false)
    expect(podeAvisar(t, 'servidor')).toBe(true)
  })
})
