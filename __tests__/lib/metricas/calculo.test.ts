import { describe, expect, it } from 'vitest'
import {
  calcularMetricas,
  diaBrasilia,
  faseNaData,
  inicioDaSemana,
  situacaoDoIndicador,
  type DadosMetricas,
} from '@/lib/metricas/calculo'

const DIA = 24 * 60 * 60 * 1000
// Sexta, 04/12/2026, 19h em Brasília
const HOJE = new Date('2026-12-04T22:00:00Z')
const diasAtras = (n: number) => new Date(HOJE.getTime() - n * DIA)

function dados(parcial: Partial<DadosMetricas> = {}): DadosMetricas {
  return { negocios: [], agendamentos: [], assinaturas: [], listaEspera: [], negociosComHorario: [], ...parcial }
}

describe('datas', () => {
  it('usa o dia de Brasília', () => {
    expect(diaBrasilia(new Date('2026-12-05T02:00:00Z'))).toBe('2026-12-04')
  })
  it('semana começa na segunda, 0h de Brasília', () => {
    expect(inicioDaSemana(HOJE).toISOString()).toBe('2026-11-30T03:00:00.000Z')
    // Domingo à noite ainda é a mesma semana
    expect(inicioDaSemana(new Date('2026-12-07T02:30:00Z')).toISOString()).toBe('2026-11-30T03:00:00.000Z')
  })
  it('fases do roteiro', () => {
    expect(faseNaData(HOJE).id).toBe(0)
    expect(faseNaData(new Date('2027-01-19T23:00:00Z')).id).toBe(0)
    expect(faseNaData(new Date('2027-01-20T12:00:00Z')).id).toBe(1)
    expect(faseNaData(new Date('2027-07-01T12:00:00Z')).id).toBe(2)
  })
})

describe('situacaoDoIndicador', () => {
  const base = { id: 'x', titulo: '', explicacao: '', formato: 'numero' as const, metaTexto: '', alertaTexto: '' }
  it('meta mínima', () => {
    const def = { ...base, sentido: 'min' as const, meta: 10, alerta: 5 }
    expect(situacaoDoIndicador({ ...def, valor: 10 }, HOJE)).toBe('na_meta')
    expect(situacaoDoIndicador({ ...def, valor: 7 }, HOJE)).toBe('abaixo')
    expect(situacaoDoIndicador({ ...def, valor: 4 }, HOJE)).toBe('alerta')
    expect(situacaoDoIndicador({ ...def, valor: null }, HOJE)).toBe('sem_dados')
  })
  it('meta máxima', () => {
    const def = { ...base, sentido: 'max' as const, meta: 3, alerta: 7 }
    expect(situacaoDoIndicador({ ...def, valor: 2 }, HOJE)).toBe('na_meta')
    expect(situacaoDoIndicador({ ...def, valor: 8 }, HOJE)).toBe('alerta')
  })
  it('alerta com data só vale a partir dela', () => {
    const def = { ...base, sentido: 'min' as const, meta: 15, alerta: 8, alertaAPartirDe: '2027-01-10', valor: 2 }
    expect(situacaoDoIndicador(def, HOJE)).toBe('abaixo')
    expect(situacaoDoIndicador(def, new Date('2027-01-11T12:00:00Z'))).toBe('alerta')
  })
})

describe('calcularMetricas', () => {
  it('sem dados, nada quebra', () => {
    const r = calcularMetricas(dados(), HOJE)
    expect(r.agendamentos7d).toBe(0)
    expect(r.semanas).toHaveLength(8)
    expect(r.indicadores.find((i) => i.id === 'ativacao')?.situacao).toBe('sem_dados')
  })

  it('conta o indicador principal, ativação, uso e semanas', () => {
    const r = calcularMetricas(
      dados({
        negocios: [
          { id: 'a', nome: 'A', criadoEm: diasAtras(20), ativo: true },
          { id: 'b', nome: 'B', criadoEm: diasAtras(15), ativo: true },
          { id: 'c', nome: 'C', criadoEm: diasAtras(2), ativo: true },
        ],
        agendamentos: [
          // A: 1º agendamento 2 dias depois do cadastro, e mais 3 nesta semana
          { negocioId: 'a', criadoEm: diasAtras(18) },
          { negocioId: 'a', criadoEm: diasAtras(1) },
          { negocioId: 'a', criadoEm: diasAtras(2) },
          { negocioId: 'a', criadoEm: diasAtras(3) },
          // B: 1º agendamento 10 dias depois do cadastro (não ativou no prazo)
          { negocioId: 'b', criadoEm: diasAtras(5) },
          { negocioId: 'b', criadoEm: diasAtras(4) },
        ],
        listaEspera: [{ criadoEm: diasAtras(1) }, { criadoEm: diasAtras(30) }],
      }),
      HOJE,
    )
    expect(r.agendamentos7d).toBe(5)
    expect(r.agendamentos7dAnteriores).toBe(0)
    expect(r.negociosEmUso).toBe(2)
    expect(r.negociosAtivos7d).toBe(2)
    expect(r.listaEspera7d).toBe(1)
    expect(r.semanas.reduce((s, x) => s + x.total, 0)).toBe(6)
    const porId = Object.fromEntries(r.indicadores.map((i) => [i.id, i]))
    // C ainda está no prazo de 7 dias: só A e B contam, e só A ativou
    expect(porId.ativacao.valor).toBe(50)
    expect(porId['em-uso'].valor).toBe(2)
    expect(porId['com-3'].valor).toBe(1)
    expect(porId['por-ativo'].valor).toBe(2.5)
    // Mediana de 2 e 10 dias
    expect(porId['tempo-primeiro'].valor).toBe(6)
  })

  it('fase 1: pagantes, receita e atraso', () => {
    const hoje = new Date('2027-03-15T12:00:00Z')
    const r = calcularMetricas(
      dados({
        negocios: [
          { id: 'a', nome: 'A', criadoEm: new Date('2026-12-10T12:00:00Z'), ativo: true },
          { id: 'b', nome: 'B', criadoEm: new Date('2026-12-10T12:00:00Z'), ativo: true },
        ],
        assinaturas: [
          { negocioId: 'a', plano: 'fundador', valorCentavos: 2990, situacao: 'ativa' },
          { negocioId: 'b', plano: 'solo', valorCentavos: 4990, situacao: 'atrasada' },
        ],
      }),
      hoje,
    )
    const porId = Object.fromEntries(r.indicadores.map((i) => [i.id, i]))
    expect(r.fase.id).toBe(1)
    expect(porId.pagantes.valor).toBe(1)
    expect(porId.pagantes.metaTexto).toBe('30 até 30/04')
    expect(porId.receita.valor).toBe(2990)
    expect(porId.atraso.valor).toBe(50)
    expect(porId.atraso.situacao).toBe('alerta')
    expect(porId['plano-espaco']).toBeUndefined()
  })
})

describe('ativação, retenção e planos', () => {
  it('monta o funil de ativação e a mistura de planos', () => {
    const r = calcularMetricas(
      dados({
        negocios: [
          { id: 'a', nome: 'A', criadoEm: diasAtras(20), ativo: true },
          { id: 'b', nome: 'B', criadoEm: diasAtras(20), ativo: true },
        ],
        negociosComHorario: ['a', 'b'],
        agendamentos: [{ negocioId: 'a', criadoEm: diasAtras(19) }],
        assinaturas: [{ negocioId: 'a', plano: 'fundador', valorCentavos: 2990, situacao: 'ativa' }],
      }),
      HOJE,
    )
    expect(r.funilAtivacao.map((p) => p.total)).toEqual([2, 2, 1, 0])
    expect(r.planos.find((p) => p.plano === 'fundador')).toEqual({ plano: 'fundador', total: 1, receitaCentavos: 2990 })
  })

  it('retenção por semana de entrada, com semanas futuras vazias', () => {
    // Os dois entraram na segunda, 16/11 (18 dias antes de HOJE); hoje é a 3ª semana deles
    const entrada = new Date('2026-11-16T15:00:00Z')
    const r = calcularMetricas(
      dados({
        negocios: [
          { id: 'a', nome: 'A', criadoEm: entrada, ativo: true },
          { id: 'b', nome: 'B', criadoEm: entrada, ativo: true },
        ],
        agendamentos: [
          { negocioId: 'a', criadoEm: new Date(entrada.getTime() + 2 * DIA) },
          { negocioId: 'b', criadoEm: new Date(entrada.getTime() + 3 * DIA) },
          { negocioId: 'a', criadoEm: new Date(entrada.getTime() + 9 * DIA) },
        ],
      }),
      HOJE,
    )
    const coorte = r.coortes.find((c) => c.semana === '2026-11-16')
    expect(coorte?.negocios).toBe(2)
    expect(coorte?.semanas.slice(0, 3)).toEqual([100, 50, null])
  })
})
