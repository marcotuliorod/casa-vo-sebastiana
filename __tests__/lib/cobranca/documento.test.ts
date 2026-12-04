import { describe, it, expect } from 'vitest'
import { documentoValido } from '@/lib/cobranca/documento'

describe('documentoValido', () => {
  it('aceita CPF e CNPJ válidos, com ou sem pontuação', () => {
    expect(documentoValido('529.982.247-25')).toBe('52998224725')
    expect(documentoValido('11.222.333/0001-81')).toBe('11222333000181')
  })

  it('recusa dígito verificador errado, números repetidos e tamanho errado', () => {
    expect(documentoValido('529.982.247-26')).toBeNull()
    expect(documentoValido('111.111.111-11')).toBeNull()
    expect(documentoValido('11.222.333/0001-80')).toBeNull()
    expect(documentoValido('1234')).toBeNull()
  })
})
