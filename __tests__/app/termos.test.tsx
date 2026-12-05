import { describe, it, expect, afterEach, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

vi.mock('@/lib/actions/termos', () => ({ aceitarTermos: vi.fn(async () => null) }))

import TermosPage from '@/app/termos/page'
import PrivacidadeCalmarcaPage from '@/app/termos/privacidade/page'
import AceitePage from '@/app/admin/aceite/page'
import { AvisoCobranca } from '@/components/admin/AvisoCobranca'
import { VERSAO_TERMOS } from '@/lib/termos/versao'

afterEach(cleanup)

describe('páginas legais da Calmarca', () => {
  it('termos de uso: versão provisória, suspensão com 15 dias de atraso e prazos de saída', () => {
    render(<TermosPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Termos de uso da Calmarca' })).toBeInTheDocument()
    expect(screen.getByText(new RegExp(`Versão ${VERSAO_TERMOS.replace('.', '\\.')}, de 05/12/2026`))).toBeInTheDocument()
    expect(screen.getByText(/Versão provisória, em revisão jurídica/)).toBeInTheDocument()
    expect(screen.getByText(/Com mais de 15 dias de atraso, a conta fica suspensa até o pagamento/)).toBeInTheDocument()
    expect(screen.getByText(/30 dias para baixar seus dados/)).toBeInTheDocument()
    expect(screen.getByText('R$ 49,90')).toBeInTheDocument()
    // Sem marcações do rascunho
    expect(document.body.textContent).not.toMatch(/\[|⚖|Advogado/)
  })

  it('política de privacidade: os dois papéis, fornecedores e canal de privacidade', () => {
    render(<PrivacidadeCalmarcaPage />)
    expect(screen.getByRole('heading', { level: 1, name: 'Política de privacidade da Calmarca' })).toBeInTheDocument()
    expect(screen.getByText('Operadora: segue as instruções do negócio')).toBeInTheDocument()
    expect(screen.getByText('Asaas')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'lgpd@calmarca.com' })).toHaveAttribute('href', 'mailto:lgpd@calmarca.com')
    expect(screen.getByText(/atendidos pelo setor de Privacidade e Proteção de Dados da Calmarca/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/Marco Túlio|Luciene/)
    expect(document.body.textContent).not.toMatch(/\[|⚖|Advogado/)
  })
})

describe('tela de aceite no painel', () => {
  it('pede a marcação do aceite, com links para os dois textos', () => {
    render(<AceitePage />)
    const caixa = screen.getByRole('checkbox')
    expect(caixa).toBeRequired()
    expect(screen.getByRole('link', { name: 'Termos de uso' })).toHaveAttribute('href', '/termos')
    expect(screen.getByRole('link', { name: 'Política de privacidade' })).toHaveAttribute('href', '/termos/privacidade')
    fireEvent.click(caixa)
    expect(caixa).toBeChecked()
    expect(screen.getByRole('button', { name: 'Aceitar e continuar' })).toBeInTheDocument()
  })
})

describe('aviso de cobrança no painel', () => {
  it('em dia: nada aparece', () => {
    const { container } = render(<AvisoCobranca cobranca={{ tipo: 'em-dia' }} naAssinatura={false} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('atrasada: diz quando suspende e leva à assinatura', () => {
    render(
      <AvisoCobranca
        cobranca={{ tipo: 'atrasada', vencidaEm: '2026-12-01', suspendeEm: '2026-12-17' }}
        naAssinatura={false}
      />
    )
    expect(screen.getByRole('status')).toHaveTextContent('venceu em 01/12/2026')
    expect(screen.getByRole('status')).toHaveTextContent('a partir de 17/12/2026')
    expect(screen.getByRole('link', { name: 'Ir para Assinatura' })).toHaveAttribute('href', '/admin/assinatura')
  })

  it('suspensa: explica que nada foi apagado e que volta sozinho com o pagamento', () => {
    render(
      <AvisoCobranca
        cobranca={{ tipo: 'suspensa', vencidaEm: '2026-11-01', suspensaDesde: '2026-11-17' }}
        naAssinatura
      />
    )
    expect(screen.getByText('Conta suspensa por falta de pagamento')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('Nenhum dado foi apagado')
    // Já na tela Assinatura: sem link para ela mesma
    expect(screen.queryByRole('link')).not.toBeInTheDocument()
  })
})
