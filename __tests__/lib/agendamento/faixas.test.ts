import { describe, it, expect } from 'vitest'
import {
  erroDasFaixas,
  faixasDaGrade,
  gradeBateComFaixas,
  horariosDasFaixas,
  resumoFaixas,
  textoDuracao,
} from '@/lib/agendamento/faixas'

const l = (dia: number, ini: string, fim: string, ativo = true) => ({
  dia_semana: dia,
  hora_inicio: `${ini}:00`,
  hora_fim: `${fim}:00`,
  ativo,
})

describe('faixasDaGrade', () => {
  it('junta horários seguidos numa faixa e acha a duração mais comum', () => {
    const { duracao, dias } = faixasDaGrade([
      l(1, '09:00', '10:00'),
      l(1, '10:00', '11:00', false),
      l(1, '11:00', '12:00'),
      l(1, '14:00', '15:00'),
      l(3, '08:00', '09:00'),
    ])
    expect(duracao).toBe(60)
    expect(dias[1]).toEqual([
      { inicio: '09:00', fim: '12:00' },
      { inicio: '14:00', fim: '15:00' },
    ])
    expect(dias[3]).toEqual([{ inicio: '08:00', fim: '09:00' }])
    expect(dias[2]).toBeUndefined()
  })

  it('sem grade, a duração padrão é 1 hora', () => {
    expect(faixasDaGrade([]).duracao).toBe(60)
  })
})

describe('horariosDasFaixas', () => {
  it('põe os horários um atrás do outro enquanto couberem', () => {
    const h = horariosDasFaixas([{ inicio: '09:00', fim: '12:00' }], 50)
    expect(h).toEqual([
      { inicio: '09:00', fim: '09:50' },
      { inicio: '09:50', fim: '10:40' },
      { inicio: '10:40', fim: '11:30' },
    ])
  })
})

describe('erroDasFaixas', () => {
  it('aceita faixas válidas', () => {
    expect(erroDasFaixas([{ inicio: '09:00', fim: '12:00' }, { inicio: '14:00', fim: '18:00' }], 60)).toBeNull()
  })
  it('recusa fim antes do início, faixa curta demais e sobreposição', () => {
    expect(erroDasFaixas([{ inicio: '12:00', fim: '09:00' }], 60)).toMatch(/depois do início/)
    expect(erroDasFaixas([{ inicio: '09:00', fim: '09:30' }], 60)).toMatch(/mais curto que um atendimento \(1 hora\)/)
    expect(erroDasFaixas([{ inicio: '09:00', fim: '12:00' }, { inicio: '11:00', fim: '13:00' }], 60)).toMatch(/sobrepõem/)
  })
})

it('resumoFaixas', () => {
  expect(resumoFaixas([{ inicio: '09:00', fim: '12:00' }, { inicio: '14:00', fim: '18:00' }])).toBe(
    'das 09:00 às 12:00 e das 14:00 às 18:00'
  )
})

describe('gradeBateComFaixas', () => {
  it('avisa quando salvar pelas faixas mudaria horários (durações misturadas)', () => {
    expect(gradeBateComFaixas([l(1, '09:00', '10:00'), l(1, '10:00', '11:00')])).toBe(true)
    expect(gradeBateComFaixas([l(1, '09:00', '10:00'), l(1, '10:00', '10:30')])).toBe(false)
  })

  it('dia com todos os horários desligados não conta como dia de atendimento', () => {
    expect(faixasDaGrade([l(2, '09:00', '10:00', false)]).dias[2]).toBeUndefined()
  })
})

it('textoDuracao', () => {
  expect(textoDuracao(50)).toBe('50 minutos')
  expect(textoDuracao(60)).toBe('1 hora')
  expect(textoDuracao(90)).toBe('1 hora e 30 minutos')
  expect(textoDuracao(120)).toBe('2 horas')
})
