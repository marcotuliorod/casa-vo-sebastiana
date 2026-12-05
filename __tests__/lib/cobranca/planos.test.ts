import { describe, expect, it } from 'vitest'
import { LIMITES, limitesDoPlano, profissionaisExtras, valorDaMensalidade } from '@/lib/cobranca/planos'

describe('limites dos planos (aprovados em 05/12/2026)', () => {
  it('Espaço inclui 5 profissionais, vai até 15 e dá 10 acessos ao painel', () => {
    expect(LIMITES.espaco).toMatchObject({
      profissionaisIncluidas: 5,
      profissionaisMax: 15,
      acessosPainel: 10,
      avisosWhatsapp: 1000,
      avisosPorExtra: 150,
    })
  })

  it('Fundador tem os mesmos limites do Solo', () => {
    expect(limitesDoPlano('fundador')).toEqual(LIMITES.solo)
    expect(LIMITES.solo).toMatchObject({ profissionaisMax: 1, acessosPainel: 2, avisosWhatsapp: 300 })
  })

  it('plano desconhecido fica com os limites do Solo', () => {
    expect(limitesDoPlano('outro')).toEqual(LIMITES.solo)
  })

  it('cobra R$ 19,90 por profissional ativa acima das 5 do Espaço', () => {
    expect(profissionaisExtras('espaco', 3)).toBe(0)
    expect(profissionaisExtras('espaco', 5)).toBe(0)
    expect(profissionaisExtras('espaco', 7)).toBe(2)
    expect(valorDaMensalidade('espaco', 5)).toBe(9990)
    expect(valorDaMensalidade('espaco', 7)).toBe(9990 + 2 * 1990)
    expect(valorDaMensalidade('solo', 1)).toBe(4990)
    expect(valorDaMensalidade('fundador', 1)).toBe(2990)
  })
})
