import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import { AvisoPrivacidade, pendenciasPrivacidade } from '@/components/admin/AvisoPrivacidade'
import { INFO_CASA_VAZIA } from '@/lib/queries/casa'

const completa = { ...INFO_CASA_VAZIA, emailContato: 'contato@casa.org', responsavelDados: 'Maria da Silva' }

describe('pendenciasPrivacidade', () => {
  it('sem pendências quando os dois campos estão preenchidos', () => {
    expect(pendenciasPrivacidade(completa)).toEqual([])
  })

  it('aponta os dois campos quando estão vazios', () => {
    expect(pendenciasPrivacidade(INFO_CASA_VAZIA).map((p) => p.campo)).toEqual(['email_contato', 'responsavel_dados'])
  })

  it('trata texto só com espaços como vazio', () => {
    expect(pendenciasPrivacidade({ ...completa, responsavelDados: '  ' }).map((p) => p.campo)).toEqual([
      'responsavel_dados',
    ])
  })
})

describe('AvisoPrivacidade', () => {
  it('não mostra nada quando está tudo preenchido', () => {
    const { container } = render(<AvisoPrivacidade info={completa} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('avisa o que falta e leva ao formulário', () => {
    render(<AvisoPrivacidade info={INFO_CASA_VAZIA} />)
    expect(screen.getByRole('alert')).toHaveTextContent(
      'falta preencher o e-mail de contato e o responsável pelos dados'
    )
    expect(screen.getByRole('link', { name: /Informações do negócio/ })).toHaveAttribute(
      'href',
      '/admin/negocio#email_contato'
    )
  })

  it('só o responsável faltando: link direto para o campo', () => {
    render(<AvisoPrivacidade info={{ ...completa, responsavelDados: null }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('falta preencher o responsável pelos dados.')
    expect(screen.getByRole('link')).toHaveAttribute('href', '/admin/negocio#responsavel_dados')
  })
})
