import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/lib/db', () => ({ db: {} }))

import { PrimeirosPassos } from '@/app/admin/_components/PrimeirosPassos'
import { passosDoNegocio } from '@/lib/queries/primeiros-passos'

const info = { endereco: null, emailContato: null, telefoneContato: null }

describe('Primeiros passos', () => {
  it('mostra o que falta e quantos passos foram feitos', () => {
    render(<PrimeirosPassos passos={passosDoNegocio({ horarios: 5, agendamentos: 0, info })} />)
    expect(screen.getByText('1 de 3 feitos')).toBeInTheDocument()
    expect(screen.getByText('Complete as informações do negócio')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1')
  })

  it('some quando tudo está feito', () => {
    const { container } = render(
      <PrimeirosPassos
        passos={passosDoNegocio({
          horarios: 5,
          agendamentos: 2,
          info: { endereco: 'Rua A, 1', emailContato: 'a@b.com', telefoneContato: null },
        })}
      />
    )
    expect(container).toBeEmptyDOMElement()
  })
})
