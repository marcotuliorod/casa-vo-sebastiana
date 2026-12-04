import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'

vi.mock('@/lib/actions/casa', () => ({ enviarEmailTesteContato: vi.fn() }))

import { TesteEmailContato } from '@/app/admin/negocio/TesteEmailContato'

describe('TesteEmailContato', () => {
  it('mostra para qual endereço o teste vai e libera o botão', () => {
    render(<TesteEmailContato destino="contato@casa.org" />)
    expect(screen.getByText('contato@casa.org')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Enviar e-mail de teste/ })).toBeEnabled()
  })

  it('sem e-mail de contato, pede para cadastrar e desliga o botão', () => {
    render(<TesteEmailContato destino={null} />)
    expect(screen.getByText(/Cadastre e salve um e-mail de contato/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Enviar e-mail de teste/ })).toBeDisabled()
  })
})
