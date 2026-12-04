import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/actions/lista-espera', () => ({ entrarNaListaDeEspera: vi.fn() }))

import CalmarcaPage, { generateMetadata } from '@/app/calmarca/page'

describe('página da Calmarca', () => {
  it('apresenta o produto, os planos e chama para a lista de espera (não para cadastro)', () => {
    render(<CalmarcaPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Agenda online para quem cuida' })).toBeInTheDocument()
    expect(screen.getByText(/R\$\s*49,90/)).toBeInTheDocument()
    expect(screen.getByText(/R\$\s*99,90/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Entre na lista de espera' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Quero meu convite' })).toBeInTheDocument()
    expect(screen.queryByText(/cadastre-se|criar conta grátis/i)).not.toBeInTheDocument()
  })

  it('usa título próprio, sem o nome do negócio do endereço', () => {
    expect(generateMetadata().title).toEqual({ absolute: 'Calmarca · Agenda online para quem cuida' })
  })

  it('aponta para a raiz do endereço da Calmarca', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'https://calmarca.com')
    const meta = generateMetadata()
    expect(String(meta.metadataBase)).toBe('https://calmarca.com/')
    expect(meta.alternates?.canonical).toBe('/')
    vi.unstubAllEnvs()
  })

  it('mostra os contatos da Calmarca: e-mail, Instagram e WhatsApp', () => {
    render(<CalmarcaPage />)
    const contato = screen.getByRole('navigation', { name: 'Contato da Calmarca' })
    expect(contato.querySelector('a[href="mailto:calmarca.agenda@gmail.com"]')).not.toBeNull()
    expect(contato.querySelector('a[href="https://www.instagram.com/calmarca/"]')).not.toBeNull()
    expect(contato.querySelector('a[href="https://wa.me/5531998847215"]')).toHaveTextContent('WhatsApp (31) 99884-7215')
  })
})
