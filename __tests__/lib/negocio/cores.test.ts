import { describe, expect, it } from 'vitest'
import {
  COR_CALMARCA,
  CONTRASTE_MINIMO,
  contrasteComBranco,
  estiloDaCor,
  normalizarCor,
  tomDaCor,
  variaveisDaCor,
} from '@/lib/negocio/cores'

describe('normalizarCor', () => {
  it('aceita com ou sem # e devolve em maiúsculas', () => {
    expect(normalizarCor('#2d69aa')).toBe('#2D69AA')
    expect(normalizarCor(' 2D69AA ')).toBe('#2D69AA')
  })

  it('recusa formatos inválidos e vazio', () => {
    expect(normalizarCor('azul')).toBeNull()
    expect(normalizarCor('#FFF')).toBeNull()
    expect(normalizarCor('')).toBeNull()
    expect(normalizarCor(null)).toBeNull()
  })
})

describe('contrasteComBranco', () => {
  it('a cor da Calmarca e a da Casa passam do mínimo', () => {
    expect(contrasteComBranco(COR_CALMARCA)).toBeGreaterThanOrEqual(CONTRASTE_MINIMO)
    expect(contrasteComBranco('#2D69AA')).toBeGreaterThanOrEqual(CONTRASTE_MINIMO)
  })

  it('cores claras ficam abaixo do mínimo', () => {
    expect(contrasteComBranco('#A7C7E7')).toBeLessThan(CONTRASTE_MINIMO)
    expect(contrasteComBranco('#FFFFFF')).toBeCloseTo(1)
  })
})

describe('variaveisDaCor', () => {
  it('gera os tons no mesmo matiz da cor', () => {
    const v = variaveisDaCor('#2D69AA')
    expect(v['--brand']).toBe('211 58% 42%')
    expect(v['--primary']).toBe(v['--brand'])
    expect(v['--brand-light']).toBe('211 58% 96%')
    expect(v['--brand-dark']).toBe('211 65% 30%')
  })

  it('os valores padrão do CSS são os da Calmarca', () => {
    expect(variaveisDaCor(COR_CALMARCA)['--brand']).toBe('170 33% 27%')
  })

  it('cor inválida cai na da Calmarca', () => {
    expect(variaveisDaCor('xyz')).toEqual(variaveisDaCor(COR_CALMARCA))
  })
})

describe('estiloDaCor e tomDaCor', () => {
  it('sem cor válida não há estilo (vale o CSS padrão)', () => {
    expect(estiloDaCor(null)).toBeUndefined()
    expect(estiloDaCor('nada')).toBeUndefined()
    expect(estiloDaCor('#2D69AA')).toMatchObject({ '--brand': '211 58% 42%' })
  })

  it('tom em CSS para e-mails e imagens', () => {
    expect(tomDaCor('#2D69AA', '--brand-dark')).toBe('hsl(211, 65%, 30%)')
    expect(tomDaCor(null, '--brand')).toBe('hsl(170, 33%, 27%)')
  })
})
