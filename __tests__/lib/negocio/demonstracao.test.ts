import { describe, it, expect } from 'vitest'
import { diaUtil, proximoSabado } from '@/lib/negocio/demonstracao'

describe('datas do negócio de demonstração', () => {
  const sexta = new Date(2026, 11, 4) // sexta-feira, 04/12/2026
  const sabado = new Date(2026, 11, 5)

  it('conta só dias úteis', () => {
    expect(diaUtil(sexta, 0)).toBe('2026-12-04')
    expect(diaUtil(sexta, 1)).toBe('2026-12-07')
    expect(diaUtil(sexta, -1)).toBe('2026-12-03')
    expect(diaUtil(sabado, 0)).toBe('2026-12-07')
  })

  it('acha o próximo sábado', () => {
    expect(proximoSabado(sexta)).toBe('2026-12-05')
    expect(proximoSabado(sabado)).toBe('2026-12-05')
  })
})
