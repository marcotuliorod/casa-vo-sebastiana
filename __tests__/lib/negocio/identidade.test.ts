import { describe, expect, it } from 'vitest'
import { IDENTIDADE_NEUTRA, ehDaCalmarca, identidadeSimples, maiuscula, referencias, tituloDoSite } from '@/lib/negocio/identidade'
import { IDENTIDADE_CASA } from '../../fixtures/casa'

describe('identidade do negócio', () => {
  it('a Casa continua com os mesmos textos de antes', () => {
    const r = referencias(IDENTIDADE_CASA)
    expect(r.naNome).toBe('na Casa de Vó Sebastiana')
    expect(r.pelaCurto).toBe('pela Casa')
    expect(r.daCurto).toBe('da Casa')
    expect(maiuscula(r.oNome)).toBe('A Casa de Vó Sebastiana')
    expect(tituloDoSite(IDENTIDADE_CASA)).toBe('Casa de Vó Sebastiana — Agendamento Espiritual')
  })

  it('nome masculino usa o/no/do/pelo', () => {
    const r = referencias({ ...identidadeSimples('Estúdio Luz'), genero: 'm' })
    expect([r.oNome, r.naNome, r.daNome, r.pelaNome]).toEqual([
      'o Estúdio Luz',
      'no Estúdio Luz',
      'do Estúdio Luz',
      'pelo Estúdio Luz',
    ])
  })

  it('nome sem artigo fica sem artigo, e o curto vira o nome quando não há apelido', () => {
    const r = referencias(identidadeSimples('Ana Souza Terapias'))
    expect([r.oCurto, r.naCurto, r.daCurto, r.pelaCurto]).toEqual([
      'Ana Souza Terapias',
      'em Ana Souza Terapias',
      'de Ana Souza Terapias',
      'por Ana Souza Terapias',
    ])
    expect(tituloDoSite(identidadeSimples('Ana Souza Terapias'))).toBe('Ana Souza Terapias — Agendamento online')
  })
})

describe('ehDaCalmarca', () => {
  it('reconhece a identidade da Calmarca mesmo copiada (como chega ao navegador)', () => {
    expect(ehDaCalmarca(IDENTIDADE_NEUTRA)).toBe(true)
    expect(ehDaCalmarca(JSON.parse(JSON.stringify(IDENTIDADE_NEUTRA)))).toBe(true)
  })

  it('um negócio, mesmo sem logo, não é a Calmarca', () => {
    expect(ehDaCalmarca(identidadeSimples('Espaço Respiro'))).toBe(false)
    expect(ehDaCalmarca(identidadeSimples('Calmarca'))).toBe(false)
  })
})
