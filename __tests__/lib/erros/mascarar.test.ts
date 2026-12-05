import { describe, it, expect } from 'vitest'
import { assinaturaDoErro, limparPagina, mascarar, mascararPilha } from '@/lib/erros/mascarar'

describe('mascarar', () => {
  it('tira e-mails, ids, códigos e números longos', () => {
    const texto = mascarar(
      'Falha para maria.silva@exemplo.com no agendamento 3f2a1b4c-1234-4abc-8def-0123456789ab, token abcDEF1234567890xyz, telefone (31) 99884-7215'
    )
    expect(texto).not.toContain('maria')
    expect(texto).not.toContain('3f2a1b4c')
    expect(texto).not.toContain('abcDEF1234567890xyz')
    expect(texto).not.toContain('99884')
    expect(texto).toContain('[e-mail]')
    expect(texto).toContain('[id]')
    expect(texto).toContain('[código]')
    expect(texto).toContain('[número]')
  })

  it('esconde os valores que o Postgres mostra nos erros de chave', () => {
    expect(mascarar('Key (email)=(ana@x.com) already exists')).toBe('Key (email)=(…) already exists')
  })

  it('corta textos longos', () => {
    expect(mascarar('a'.repeat(2000))).toHaveLength(500)
  })

  it('tira da pilha as linhas das bibliotecas', () => {
    const pilha = 'Error: x\n    at f (/app/lib/a.ts:1:1)\n    at g (/app/node_modules/next/x.js:2:2)\n    at node:internal/y'
    expect(mascararPilha(pilha)).toBe('Error: x\nat f (/app/lib/a.ts:1:1)')
    expect(mascararPilha(null)).toBeNull()
  })
})

describe('limparPagina', () => {
  it('tira busca, fragmento e códigos de acesso', () => {
    expect(limparPagina('https://calmarca.com/espaco/agendamento/Ab12Cd34Ef56Gh78Ij90?x=1#y')).toBe('/espaco/agendamento/:codigo')
    expect(limparPagina('/admin/clientes?busca=maria')).toBe('/admin/clientes')
  })

  it('recusa o que não é caminho', () => {
    expect(limparPagina('javascript:alert(1)')).toBeNull()
    expect(limparPagina('')).toBeNull()
    expect(limparPagina(null)).toBeNull()
  })
})

describe('assinaturaDoErro', () => {
  it('agrupa o mesmo erro com números diferentes', () => {
    expect(assinaturaDoErro('servidor', 'linha 10', '/x/agendar/2026-12-10')).toBe(
      assinaturaDoErro('servidor', 'linha 12', '/x/agendar/2026-12-11')
    )
  })

  it('separa origens e páginas diferentes', () => {
    expect(assinaturaDoErro('servidor', 'a', '/x')).not.toBe(assinaturaDoErro('navegador', 'a', '/x'))
    expect(assinaturaDoErro('servidor', 'a', '/x')).not.toBe(assinaturaDoErro('servidor', 'a', '/y'))
  })
})
