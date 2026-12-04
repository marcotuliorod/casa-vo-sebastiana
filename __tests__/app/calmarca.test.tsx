import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/actions/lista-espera', () => ({ entrarNaListaDeEspera: vi.fn() }))

import CalmarcaPage, { metadata } from '@/app/calmarca/page'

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
    expect(metadata.title).toEqual({ absolute: 'Calmarca · Agenda online para quem cuida' })
  })
})
