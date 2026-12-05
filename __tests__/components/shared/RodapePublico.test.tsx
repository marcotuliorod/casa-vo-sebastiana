import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { RodapePublico } from '@/components/shared/RodapePublico'
import { PrefixoNegocio } from '@/components/negocio/PrefixoNegocio'
import { IDENTIDADE_NEUTRA, identidadeSimples } from '@/lib/negocio/identidade'

const caminho = { atual: '/estudio-luz/agendar' }
vi.mock('next/navigation', () => ({ usePathname: () => caminho.atual }))

describe('RodapePublico', () => {
  it('na página de um negócio, mostra "Relatar problema" com o negócio no link', () => {
    caminho.atual = '/estudio-luz/agendar'
    render(
      <PrefixoNegocio prefixo="/estudio-luz" identidade={identidadeSimples('Estúdio Luz')}>
        <RodapePublico />
      </PrefixoNegocio>
    )
    expect(screen.getByRole('link', { name: 'Relatar problema' })).toHaveAttribute('href', '/suporte?negocio=estudio-luz')
  })

  it('nas páginas da Calmarca também mostra, menos na própria página de suporte', () => {
    caminho.atual = '/termos'
    const { unmount } = render(
      <PrefixoNegocio prefixo="" identidade={IDENTIDADE_NEUTRA}>
        <RodapePublico />
      </PrefixoNegocio>
    )
    expect(screen.getByRole('link', { name: 'Relatar problema' })).toHaveAttribute('href', '/suporte')
    unmount()
    caminho.atual = '/suporte'
    render(
      <PrefixoNegocio prefixo="" identidade={IDENTIDADE_NEUTRA}>
        <RodapePublico />
      </PrefixoNegocio>
    )
    expect(screen.queryByRole('link', { name: 'Relatar problema' })).toBeNull()
  })

  it('não aparece no negócio padrão na raiz do endereço dele (a Casa)', () => {
    caminho.atual = '/agendar'
    render(
      <PrefixoNegocio prefixo="" identidade={identidadeSimples('Casa de Vó Sebastiana')}>
        <RodapePublico />
      </PrefixoNegocio>
    )
    expect(screen.queryByRole('link', { name: 'Relatar problema' })).toBeNull()
    expect(screen.getByRole('link', { name: 'Privacidade' })).toBeInTheDocument()
  })
})
