import { describe, expect, it } from 'vitest'
import {
  PRAZO_EXPORTACAO_DIAS,
  apagarEm,
  limiteDeExclusao,
  assinaturaTerminou,
  exportarAte,
  situacaoDoNegocio,
} from '@/lib/negocio/encerramento'

const DIA = 24 * 60 * 60 * 1000

describe('situacaoDoNegocio', () => {
  const desligadoEm = new Date('2027-03-10T15:00:00Z')

  it('negócio ativo: painel completo', () => {
    expect(situacaoDoNegocio({ ativo: true, desligadoEm: null })).toEqual({ tipo: 'ativo' })
  })

  it('desligado há menos de 30 dias: só exportação, até 30 dias depois', () => {
    const agora = new Date(desligadoEm.getTime() + 29 * DIA)
    expect(situacaoDoNegocio({ ativo: false, desligadoEm }, agora)).toEqual({
      tipo: 'exportacao',
      ate: new Date(desligadoEm.getTime() + PRAZO_EXPORTACAO_DIAS * DIA),
    })
    expect(exportarAte(desligadoEm).toISOString()).toBe('2027-04-09T15:00:00.000Z')
  })

  it('passados os 30 dias, o acesso termina', () => {
    const agora = new Date(desligadoEm.getTime() + 30 * DIA)
    expect(situacaoDoNegocio({ ativo: false, desligadoEm }, agora)).toEqual({ tipo: 'encerrado' })
  })

  it('desligado sem data: sem acesso', () => {
    expect(situacaoDoNegocio({ ativo: false, desligadoEm: null })).toEqual({ tipo: 'encerrado' })
  })
})

describe('assinaturaTerminou', () => {
  const cancelada = { situacao: 'cancelada', pagoAte: '2027-04-15', encerradaEm: null }

  it('cancelada desliga quando o período pago acaba', () => {
    expect(assinaturaTerminou(cancelada, '2027-04-14')).toBe(false)
    expect(assinaturaTerminou(cancelada, '2027-04-15')).toBe(true)
    expect(assinaturaTerminou(cancelada, '2027-05-01')).toBe(true)
  })

  it('não desliga de novo o que já foi encerrado', () => {
    expect(assinaturaTerminou({ ...cancelada, encerradaEm: new Date() }, '2027-05-01')).toBe(false)
  })

  it('assinatura em uso ou atrasada não desliga', () => {
    expect(assinaturaTerminou({ ...cancelada, situacao: 'ativa' }, '2027-05-01')).toBe(false)
    expect(assinaturaTerminou({ ...cancelada, situacao: 'atrasada' }, '2027-05-01')).toBe(false)
  })

  it('cancelada antes de pagar nada não desliga (fica como quem nunca assinou)', () => {
    expect(assinaturaTerminou({ ...cancelada, pagoAte: null }, '2027-05-01')).toBe(false)
  })
})

describe('exclusão definitiva', () => {
  it('os dados são apagados 90 dias depois do desligamento', () => {
    const desligadoEm = new Date('2027-03-10T15:00:00Z')
    expect(apagarEm(desligadoEm).toISOString()).toBe('2027-06-08T15:00:00.000Z')
    expect(limiteDeExclusao(apagarEm(desligadoEm)).getTime()).toBe(desligadoEm.getTime())
  })
})
