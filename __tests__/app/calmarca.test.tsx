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

  it('com dois endereços, aponta para a raiz de calmarca.com', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'https://calmarca.com')
    vi.stubEnv('URL_NEGOCIO_PADRAO', 'https://agenda.mtrm.tech')
    const meta = generateMetadata()
    expect(String(meta.metadataBase)).toBe('https://calmarca.com/')
    expect(meta.alternates?.canonical).toBe('/')
    vi.unstubAllEnvs()
  })

  it('com um endereço só, a página continua em /calmarca', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'https://agenda.mtrm.tech')
    vi.stubEnv('URL_NEGOCIO_PADRAO', '')
    expect(generateMetadata().alternates?.canonical).toBe('/calmarca')
    vi.unstubAllEnvs()
  })

  it('mostra os contatos da Calmarca: e-mail, Instagram e WhatsApp', () => {
    render(<CalmarcaPage />)
    const contato = screen.getByRole('navigation', { name: 'Contato da Calmarca' })
    expect(contato.querySelector('a[href="mailto:calmarca.agenda@gmail.com"]')).not.toBeNull()
    expect(contato.querySelector('a[href="https://www.instagram.com/calmarca/"]')).not.toBeNull()
    expect(contato.querySelector('a[href="https://wa.me/5531998847215"]')).toHaveTextContent('WhatsApp (31) 99884-7215')
  })

  it('destaca os diferenciais e os grupos com vagas', () => {
    render(<CalmarcaPage />)
    expect(screen.getByRole('heading', { name: 'Sem letra miúda' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Sua roda de sexta com as vagas contadas' })).toBeInTheDocument()
    expect(screen.getByText('3 vagas disponíveis')).toBeInTheDocument()
    expect(screen.getAllByText('Sem fidelidade').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Sem taxa por mensagem').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Seu endereço, só seu').length).toBeGreaterThan(0)
  })

  it('mostra o plano Grátis e o teste do Espaço (lançamento de março de 2027)', () => {
    render(<CalmarcaPage />)
    expect(screen.getByRole('heading', { name: 'Grátis' })).toBeInTheDocument()
    expect(screen.getByText(/Até 40 agendamentos confirmados por mês/)).toBeInTheDocument()
    expect(screen.getByText('Teste grátis por 14 dias')).toBeInTheDocument()
    expect(screen.queryByText(/Preço de fundador/)).not.toBeInTheDocument()
  })
})
