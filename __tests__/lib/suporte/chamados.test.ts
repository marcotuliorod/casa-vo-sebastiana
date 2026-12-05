import { describe, it, expect } from 'vitest'
import { numeroDoChamado, resumirNavegador, tipoDaImagem } from '@/lib/suporte/chamados'

describe('chamados', () => {
  it('formata o número com quatro dígitos', () => {
    expect(numeroDoChamado(7)).toBe('nº 0007')
    expect(numeroDoChamado(12345)).toBe('nº 12345')
  })

  it('resume o navegador sem guardar o User-Agent inteiro', () => {
    expect(
      resumirNavegador('Mozilla/5.0 (Linux; Android 14; SM-A546E) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36')
    ).toBe('Chrome 131 · Android')
    expect(
      resumirNavegador('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')
    ).toBe('Safari 18 · iPhone/iPad')
    expect(
      resumirNavegador('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0')
    ).toBe('Edge 131 · Windows')
    expect(resumirNavegador(null)).toBeNull()
  })

  it('reconhece só JPEG, PNG e WebP pelos bytes', () => {
    expect(tipoDaImagem(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    expect(tipoDaImagem(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))).toBe('image/png')
    const webp = new Uint8Array([...'RIFF'].map((c) => c.charCodeAt(0)).concat([0, 0, 0, 0], [...'WEBP'].map((c) => c.charCodeAt(0)), [0]))
    expect(tipoDaImagem(webp)).toBe('image/webp')
    expect(tipoDaImagem(new TextEncoder().encode('<svg onload=alert(1)>'))).toBeNull()
  })
})
