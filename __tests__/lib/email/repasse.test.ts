import { describe, it, expect } from 'vitest'
import { destinoDoRepasse, enderecoDe, montarRepasse, type EmailRecebido } from '@/lib/email/repasse'
import { linkWhatsApp } from '@/lib/queries/casa'

const recebido: EmailRecebido = {
  id: 'abc',
  from: 'consulente@gmail.com',
  to: ['lgpd@mtrm.tech'],
  subject: 'Quero apagar meus dados',
  text: 'Olá, quero apagar meu cadastro.',
  html: null,
  headers: { from: 'Maria <consulente@gmail.com>' },
}

describe('destinoDoRepasse', () => {
  it('repassa o que foi enviado ao e-mail de contato', () => {
    expect(destinoDoRepasse(recebido, 'lgpd@mtrm.tech', 'Dono@Gmail.com')).toEqual({ destino: 'dono@gmail.com' })
  })
  it('aceita destinatário com nome e em received_for', () => {
    expect(destinoDoRepasse({ to: ['Casa <LGPD@mtrm.tech>'] }, 'lgpd@mtrm.tech', 'a@gmail.com')).toEqual({ destino: 'a@gmail.com' })
    expect(destinoDoRepasse({ to: ['outro@x.com'], received_for: ['lgpd@mtrm.tech'] }, 'lgpd@mtrm.tech', 'a@gmail.com'))
      .toEqual({ destino: 'a@gmail.com' })
  })
  it('não repassa sem contato, sem destino ou para outro endereço', () => {
    expect(destinoDoRepasse(recebido, null, 'a@gmail.com')).toHaveProperty('motivo')
    expect(destinoDoRepasse(recebido, 'lgpd@mtrm.tech', null)).toHaveProperty('motivo')
    expect(destinoDoRepasse({ to: ['vendas@mtrm.tech'] }, 'lgpd@mtrm.tech', 'a@gmail.com')).toHaveProperty('motivo')
  })
  it('não repassa para o mesmo domínio (evita repasse em círculo)', () => {
    expect(destinoDoRepasse(recebido, 'lgpd@mtrm.tech', 'outro@mtrm.tech')).toHaveProperty('motivo')
  })
})

describe('montarRepasse', () => {
  it('diz de quem veio e mantém o texto, escapando o HTML', () => {
    const email = montarRepasse({ ...recebido, text: 'oi <b>' }, 'lgpd@mtrm.tech')
    expect(email.assunto).toBe('[Contato do site] Quero apagar meus dados')
    expect(email.texto).toContain('De: Maria <consulente@gmail.com>')
    expect(email.texto).toContain('oi <b>')
    expect(email.html).toContain('oi &lt;b&gt;')
    expect(email.html).toContain('Maria &lt;consulente@gmail.com&gt;')
  })
  it('avisa sobre anexos e trata mensagem sem assunto', () => {
    const email = montarRepasse({ ...recebido, subject: null, attachments: [{}, {}] }, 'lgpd@mtrm.tech')
    expect(email.assunto).toBe('[Contato do site] (sem assunto)')
    expect(email.texto).toContain('2 anexo(s)')
  })
})

describe('enderecoDe', () => {
  it('tira o nome e normaliza', () => {
    expect(enderecoDe('Maria <M@X.com>')).toBe('m@x.com')
    expect(enderecoDe(' m@x.com ')).toBe('m@x.com')
  })
})

describe('linkWhatsApp', () => {
  it('aceita celular com 9 dígitos ou no formato antigo de 8, com ou sem +55', () => {
    expect(linkWhatsApp('(31) 99299-2852')).toBe('https://wa.me/5531992992852')
    expect(linkWhatsApp('+55 31 99299-2852')).toBe('https://wa.me/5531992992852')
    expect(linkWhatsApp('+55 31 9299-2852')).toBe('https://wa.me/553192992852')
  })
  it('recusa fixo, vazio e formatos estranhos', () => {
    expect(linkWhatsApp('(31) 3333-4444')).toBeNull()
    expect(linkWhatsApp(null)).toBeNull()
    expect(linkWhatsApp('123')).toBeNull()
  })
})
