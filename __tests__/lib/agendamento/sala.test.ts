import { describe, expect, it } from 'vitest'
import { atendimentoOnline, linkDaSala, linkSalaValido, modalidadeValida } from '@/lib/agendamento/sala'

describe('atendimentoOnline', () => {
  it('só online: sempre online, mesmo sem escolha', () => {
    expect(atendimentoOnline('online', undefined)).toBe(true)
    expect(atendimentoOnline('online', 'presencial')).toBe(true)
  })
  it('só presencial: nunca online, mesmo se o formulário mandar online', () => {
    expect(atendimentoOnline('presencial', 'online')).toBe(false)
  })
  it('os dois: vale a escolha de quem agenda', () => {
    expect(atendimentoOnline('ambos', 'online')).toBe(true)
    expect(atendimentoOnline('ambos', 'presencial')).toBe(false)
  })
})

describe('modalidadeValida', () => {
  it('valor desconhecido vira presencial', () => {
    expect(modalidadeValida('ambos')).toBe('ambos')
    expect(modalidadeValida('qualquer')).toBe('presencial')
    expect(modalidadeValida(null)).toBe('presencial')
  })
})

describe('linkSalaValido', () => {
  it('aceita links https de Meet e Zoom', () => {
    expect(linkSalaValido('https://meet.google.com/abc-defg-hij')).toBe(true)
    expect(linkSalaValido('https://us02web.zoom.us/j/123456789?pwd=x')).toBe(true)
  })
  it('recusa http, texto solto e espaços', () => {
    expect(linkSalaValido('http://meet.google.com/abc')).toBe(false)
    expect(linkSalaValido('meet.google.com/abc')).toBe(false)
    expect(linkSalaValido('https://meet google.com')).toBe(false)
  })
})

describe('linkDaSala', () => {
  it('presencial não tem sala', () => {
    expect(linkDaSala({ online: false }, 'https://a.com/x', 'https://b.com/y')).toBeNull()
  })
  it('online: o link de quem atende vence o do negócio', () => {
    expect(linkDaSala({ online: true }, 'https://a.com/x', 'https://b.com/y')).toBe('https://a.com/x')
    expect(linkDaSala({ online: true }, null, 'https://b.com/y')).toBe('https://b.com/y')
    expect(linkDaSala({ online: true }, null, null)).toBeNull()
  })
})
