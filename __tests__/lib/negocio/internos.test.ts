import { describe, expect, it } from 'vitest'
import { SLUG_CONVERSA, SLUG_DEMONSTRACAO, SLUGS_INTERNOS } from '@/lib/negocio/demonstracao'
import { slugValido } from '@/lib/negocio/rotas'

describe('negócios internos da Calmarca', () => {
  it('incluem a demonstração e a agenda de conversas', () => {
    expect(SLUGS_INTERNOS).toEqual([SLUG_DEMONSTRACAO, SLUG_CONVERSA])
  })

  it('têm endereços válidos (não podem virar palavra reservada)', () => {
    for (const slug of SLUGS_INTERNOS) expect(slugValido(slug)).toBe(true)
  })
})
