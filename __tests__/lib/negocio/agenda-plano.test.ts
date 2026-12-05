import { describe, expect, it } from 'vitest'
import { podeTerAgendaPorProfissional } from '@/lib/negocio/agenda-plano'

describe('podeTerAgendaPorProfissional', () => {
  it('planos Solo e Fundador não incluem; Espaço inclui; sem assinatura (cadastrado pela plataforma) pode', () => {
    expect(podeTerAgendaPorProfissional({ plano: 'solo' })).toBe(false)
    expect(podeTerAgendaPorProfissional({ plano: 'espaco' })).toBe(true)
    expect(podeTerAgendaPorProfissional({ plano: 'fundador' })).toBe(false)
    expect(podeTerAgendaPorProfissional(null)).toBe(true)
  })
})
