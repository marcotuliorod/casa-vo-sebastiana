import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'

vi.mock('@/lib/actions/lista-espera', () => ({
  // Como o servidor responde a um envio feito de uma página aberta antes de uma atualização do site
  entrarNaListaDeEspera: vi.fn(async () => {
    throw new Error('Server Action "abc" was not found on the server.')
  }),
}))

import { FormListaEspera, MENSAGEM_PAGINA_DESATUALIZADA } from '@/app/calmarca/FormListaEspera'

describe('formulário da lista de espera', () => {
  it('página desatualizada: pede para recarregar e mantém o que foi digitado, sem página de erro', async () => {
    render(<FormListaEspera />)
    fireEvent.change(screen.getByLabelText('Seu nome'), { target: { value: 'Ana Ribeiro' } })
    fireEvent.change(screen.getByLabelText('E-mail'), { target: { value: 'ana@exemplo.com' } })
    fireEvent.click(screen.getByLabelText(/Quero receber novidades/))
    fireEvent.click(screen.getByLabelText(/Autorizo a Calmarca/))
    fireEvent.submit(screen.getByRole('button', { name: 'Quero meu convite' }).closest('form')!)

    expect(await screen.findByText(MENSAGEM_PAGINA_DESATUALIZADA)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Recarregar a página' })).toBeInTheDocument()
    expect(screen.getByLabelText('Seu nome')).toHaveValue('Ana Ribeiro')
    expect(screen.getByLabelText('E-mail')).toHaveValue('ana@exemplo.com')
    expect(screen.getByLabelText(/Quero receber novidades/)).toBeChecked()
    expect(screen.getByLabelText(/Autorizo a Calmarca/)).toBeChecked()
  })

  it('a caixa de novidades é opcional e vem desmarcada', () => {
    render(<FormListaEspera />)
    const caixa = screen.getByLabelText(/Quero receber novidades/)
    expect(caixa).not.toBeChecked()
    expect(caixa).not.toBeRequired()
  })
})
