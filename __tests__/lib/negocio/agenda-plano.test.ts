import { describe, expect, it } from 'vitest'
import { podeTerAgendaPorProfissional } from '@/lib/negocio/agenda-plano'

describe('podeTerAgendaPorProfissional', () => {
  it('plano Solo não inclui; Espaço e Fundador incluem; sem assinatura (cadastrado pela plataforma) pode', () => {
    expect(podeTerAgendaPorProfissional({ plano: 'solo' })).toBe(false)
    expect(podeTerAgendaPorProfissional({ plano: 'espaco' })).toBe(true)
    expect(podeTerAgendaPorProfissional({ plano: 'fundador' })).toBe(true)
    expect(podeTerAgendaPorProfissional(null)).toBe(true)
  })
})
