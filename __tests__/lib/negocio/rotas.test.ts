import { describe, expect, it } from 'vitest'
import { separarNegocio, slugValido } from '@/lib/negocio/rotas'

describe('endereço do negócio', () => {
  it('tira o slug do caminho das páginas públicas', () => {
    expect(separarNegocio('/estudio-luz')).toEqual({ slug: 'estudio-luz', caminho: '/' })
    expect(separarNegocio('/estudio-luz/')).toEqual({ slug: 'estudio-luz', caminho: '/' })
    expect(separarNegocio('/estudio-luz/agendar/2026-12-10')).toEqual({
      slug: 'estudio-luz',
      caminho: '/agendar/2026-12-10',
    })
    expect(separarNegocio('/estudio-luz/agendamento/abc/cancelar')).toEqual({
      slug: 'estudio-luz',
      caminho: '/agendamento/abc/cancelar',
    })
    expect(separarNegocio('/estudio-luz/historico/acesso')).toEqual({
      slug: 'estudio-luz',
      caminho: '/historico/acesso',
    })
  })

  it('os endereços de hoje (sem negócio) continuam como estão', () => {
    for (const caminho of ['/', '/agendar', '/agendar/2026-12-10', '/agendamento/abc', '/historico', '/privacidade', '/mediuns/x']) {
      expect(separarNegocio(caminho)).toBeNull()
    }
  })

  it('nunca leva o painel, o login ou a API para dentro de um negócio', () => {
    expect(separarNegocio('/estudio-luz/admin')).toBeNull()
    expect(separarNegocio('/estudio-luz/admin/agendamentos')).toBeNull()
    expect(separarNegocio('/estudio-luz/auth/login')).toBeNull()
    expect(separarNegocio('/estudio-luz/api/cron/lembretes')).toBeNull()
    expect(separarNegocio('/admin')).toBeNull()
    expect(separarNegocio('/auth/login')).toBeNull()
  })

  it('a página da Calmarca nunca é confundida com um negócio', () => {
    expect(separarNegocio('/calmarca')).toBeNull()
    expect(slugValido('calmarca')).toBe(false)
  })

  it('arquivos e nomes fora do formato não são negócio', () => {
    expect(separarNegocio('/icon.png')).toBeNull()
    expect(separarNegocio('/robots.txt')).toBeNull()
    expect(separarNegocio('/Estudio')).toBeNull()
    expect(separarNegocio('/-estudio')).toBeNull()
  })

  it('slug: letras minúsculas, números e hífen, fora dos nomes reservados', () => {
    expect(slugValido('casa-vo-sebastiana')).toBe(true)
    expect(slugValido('a')).toBe(true)
    expect(slugValido('estudio_luz')).toBe(false)
    expect(slugValido('estudio-')).toBe(false)
    expect(slugValido('a'.repeat(51))).toBe(false)
    expect(slugValido('agendar')).toBe(false)
    expect(slugValido('admin')).toBe(false)
  })
})
