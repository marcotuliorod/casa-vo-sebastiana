import { describe, expect, it } from 'vitest'
import { PRAZO_SUSPENSAO_DIAS, situacaoDaCobranca, suspendeEm } from '@/lib/negocio/suspensao'

describe('suspensão por atraso na mensalidade', () => {
  it('o prazo é de 15 dias de atraso', () => {
    expect(PRAZO_SUSPENSAO_DIAS).toBe(15)
    // Venceu em 01/12: dia 16/12 são 15 dias de atraso; suspende no dia seguinte
    expect(suspendeEm('2026-12-01')).toBe('2026-12-17')
    expect(suspendeEm('2026-12-20')).toBe('2027-01-05')
  })

  it('sem assinatura, sem atraso ou em dia: nada muda', () => {
    expect(situacaoDaCobranca(null, '2026-12-04')).toEqual({ tipo: 'em-dia' })
    expect(situacaoDaCobranca({ situacao: 'aguardando', atrasadaDesde: null }, '2026-12-04')).toEqual({ tipo: 'em-dia' })
    // Pagou: situação ativa vale mesmo que a data de atraso tenha ficado para trás
    expect(situacaoDaCobranca({ situacao: 'ativa', atrasadaDesde: '2026-10-01' }, '2026-12-04')).toEqual({
      tipo: 'em-dia',
    })
  })

  it('atrasada dentro do prazo: avisa a data da suspensão', () => {
    expect(situacaoDaCobranca({ situacao: 'atrasada', atrasadaDesde: '2026-12-01' }, '2026-12-16')).toEqual({
      tipo: 'atrasada',
      vencidaEm: '2026-12-01',
      suspendeEm: '2026-12-17',
    })
  })

  it('passado o prazo: suspensa', () => {
    expect(situacaoDaCobranca({ situacao: 'atrasada', atrasadaDesde: '2026-12-01' }, '2026-12-17')).toEqual({
      tipo: 'suspensa',
      vencidaEm: '2026-12-01',
      suspensaDesde: '2026-12-17',
    })
  })

  it('cancelar ou contratar de novo não tira a suspensão; só o pagamento tira', () => {
    expect(situacaoDaCobranca({ situacao: 'cancelada', atrasadaDesde: '2026-11-01' }, '2026-12-04').tipo).toBe(
      'suspensa'
    )
    expect(situacaoDaCobranca({ situacao: 'aguardando', atrasadaDesde: '2026-11-01' }, '2026-12-04').tipo).toBe(
      'suspensa'
    )
  })
})
