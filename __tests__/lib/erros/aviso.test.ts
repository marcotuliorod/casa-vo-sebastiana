import { afterEach, describe, expect, it, vi } from 'vitest'
import { destinatariosDaPlataforma } from '@/lib/erros/aviso'

afterEach(() => {
  vi.unstubAllEnvs()
})

describe('destinatariosDaPlataforma', () => {
  it('manda os avisos da plataforma só para o e-mail oficial da Calmarca', () => {
    vi.stubEnv('ADMIN_EMAILS', 'pessoal@exemplo.com')
    vi.stubEnv('ADMIN_EMAIL_NOTIFICACOES', 'casa@exemplo.com')
    expect(destinatariosDaPlataforma()).toEqual(['calmarca.agenda@gmail.com'])
  })

  it('não depende de variável de ambiente preenchida', () => {
    vi.stubEnv('ADMIN_EMAILS', '')
    vi.stubEnv('ADMIN_EMAIL_NOTIFICACOES', '')
    expect(destinatariosDaPlataforma()).toEqual(['calmarca.agenda@gmail.com'])
  })
})
