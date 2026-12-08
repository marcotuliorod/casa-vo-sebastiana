'use client'

import { render, screen, fireEvent, within } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { AppointmentTable, celulaCsv } from '@/components/admin/AppointmentTable'
import type { AgendamentoComCliente, Medium } from '@/types/database'

// ─── Mocks ───────────────────────────────────────────────────────────────────

vi.mock('react', async (importOriginal) => {
  const original = await importOriginal<typeof import('react')>()
  return {
    ...original,
    useActionState: vi.fn((_action: unknown, initialState: unknown) => [initialState, vi.fn(), false]),
  }
})

vi.mock('react-dom', async (importOriginal) => {
  const original = await importOriginal<typeof import('react-dom')>()
  return {
    ...original,
    useFormStatus: vi.fn(() => ({ pending: false })),
  }
})

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn() }),
}))

vi.mock('@/lib/actions/admin', () => ({
  atualizarStatusAgendamento: vi.fn().mockResolvedValue({}),
  atribuirMedium: vi.fn().mockResolvedValue(undefined),
  editarAgendamento: vi.fn().mockResolvedValue(null),
  excluirAgendamento: vi.fn().mockResolvedValue({}),
}))

// ─── Fixtures ────────────────────────────────────────────────────────────────

const makeMedium = (overrides: Partial<Medium> = {}): Medium => ({
  id: 'medium-1',
  nome: 'Mãe Joana',
  especialidade: 'Umbanda',
  telefone: '11988881234',
  email: null,
  token_acesso: 'token-abc',
  link_sala: null,
  token_agenda: 'a'.repeat(48),
  ativo: true,
  criado_em: '2025-01-01T00:00:00Z',
  ...overrides,
})

const makeAgendamento = (
  overrides: Partial<AgendamentoComCliente> = {}
): AgendamentoComCliente => ({
  id: 'ag-1',
  cliente_id: 'cli-1',
  data_agendada: '2027-07-10',
  hora_inicio: '09:00',
  hora_fim: '10:00',
  status: 'pendente',
  medium_id: null,
  evento_id: null,
  token_publico: 'tok-123',
  lembrete_enviado: false,
  notas: null,
  motivo_cancelamento: null,
  criado_em: '2025-01-01T00:00:00Z',
  atualizado_em: '2025-01-01T00:00:00Z',
  clientes: {
    id: 'cli-1',
    nome: 'Marco Tulio',
    telefone: '11999998888',
    email: null,
    notas: null,
    criado_em: '2025-01-01T00:00:00Z',
    atualizado_em: '2025-01-01T00:00:00Z',
  },
  ...overrides,
})

// ─── Testes ───────────────────────────────────────────────────────────────────

describe('AppointmentTable', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  // ─── Estado vazio ───────────────────────────────────────────
  describe('Estado vazio', () => {
    it('renderiza mensagem de estado vazio quando lista está vazia', () => {
      render(<AppointmentTable agendamentos={[]} />)
      expect(screen.getByText('Nenhum agendamento encontrado.')).toBeInTheDocument()
    })

    it('NÃO renderiza a tabela quando lista está vazia', () => {
      render(<AppointmentTable agendamentos={[]} />)
      expect(screen.queryByRole('table')).not.toBeInTheDocument()
    })
  })

  // ─── Renderização dos cards ─────────────────────────────────
  describe('Renderização da tabela', () => {
    it('renderiza informações essenciais do agendamento', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento()]} />)
      // Layout é de cards — verifica nome, data, horário e telefone
      expect(screen.getByText('Marco Tulio')).toBeInTheDocument()
      expect(screen.getByText('sáb., 10/07/2027')).toBeInTheDocument()
      expect(screen.getByText('09:00 — 10:00')).toBeInTheDocument()
      expect(screen.getByText('(11) 99999-8888')).toBeInTheDocument()
    })

    it('exibe nome do consulente', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento()]} />)
      expect(screen.getByText('Marco Tulio')).toBeInTheDocument()
    })

    it('exibe telefone formatado do consulente', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento()]} />)
      // formatarTelefone('11999998888') = '(11) 99999-8888'
      expect(screen.getByText('(11) 99999-8888')).toBeInTheDocument()
    })

    it('exibe data com o dia da semana (e o ano, fora do ano atual)', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento()]} />)
      expect(screen.getByText('sáb., 10/07/2027')).toBeInTheDocument()
    })

    it('exibe horário de início e fim', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento()]} />)
      expect(screen.getByText('09:00 — 10:00')).toBeInTheDocument()
    })

    it('exibe link de WhatsApp com href correto em Mais ações', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento()]} />)
      fireEvent.click(screen.getByText('Mais ações'))
      const link = document.querySelector('a[href^="https://wa.me/"]') as HTMLAnchorElement
      expect(link).toBeInTheDocument()
      expect(link).toHaveAttribute('href', 'https://wa.me/11999998888')
    })

    it('link de WhatsApp abre em nova aba', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento()]} />)
      fireEvent.click(screen.getByText('Mais ações'))
      const link = document.querySelector('a[href^="https://wa.me/"]') as HTMLAnchorElement
      expect(link).toHaveAttribute('target', '_blank')
    })

    it('exibe botão "Exportar CSV" só quando pedido', () => {
      const { unmount } = render(<AppointmentTable agendamentos={[makeAgendamento()]} mostrarExportar />)
      expect(screen.getByText('Exportar CSV')).toBeInTheDocument()
      unmount()
      render(<AppointmentTable agendamentos={[makeAgendamento()]} />)
      expect(screen.queryByText('Exportar CSV')).not.toBeInTheDocument()
    })

    it('agrupa por dia com o título de cada dia', () => {
      const ag1 = makeAgendamento({ id: 'ag-1', data_agendada: '2027-07-10' })
      const ag2 = makeAgendamento({ id: 'ag-2', data_agendada: '2027-07-12' })
      render(<AppointmentTable agendamentos={[ag1, ag2]} agruparPorDia hoje="2027-07-01" />)
      expect(screen.getByRole('heading', { name: 'Sáb., 10 de jul.' })).toBeInTheDocument()
      expect(screen.getByRole('heading', { name: 'Seg., 12 de jul.' })).toBeInTheDocument()
    })

    it('renderiza múltiplos agendamentos', () => {
      const ag1 = makeAgendamento({ id: 'ag-1', clientes: { ...makeAgendamento().clientes, nome: 'Maria' } })
      const ag2 = makeAgendamento({ id: 'ag-2', clientes: { ...makeAgendamento().clientes, nome: 'João' } })
      render(<AppointmentTable agendamentos={[ag1, ag2]} />)
      expect(screen.getByText('Maria')).toBeInTheDocument()
      expect(screen.getByText('João')).toBeInTheDocument()
    })
  })

  // ─── Ações por status ────────────────────────────────────────
  describe('Botões de ação — status pendente', () => {
    it('exibe botão "Confirmar" para agendamento pendente', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'pendente' })]} />)
      expect(screen.getByText('Confirmar')).toBeInTheDocument()
    })

    it('exibe "Cancelar e avisar" em Mais ações para agendamento pendente', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'pendente' })]} />)
      fireEvent.click(screen.getByText('Mais ações'))
      expect(screen.getByText('Cancelar e avisar')).toBeInTheDocument()
    })

    it('NÃO exibe botão "Realizado" para pendente', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'pendente' })]} />)
      expect(screen.queryByText('Realizado')).not.toBeInTheDocument()
    })
  })

  describe('Botões de ação — status confirmado', () => {
    it('exibe "Marcar como realizado" para agendamento confirmado a partir do dia', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'confirmado' })]} hoje="2027-07-10" />)
      expect(screen.getByText('Marcar como realizado')).toBeInTheDocument()
    })

    it('não oferece "Marcar como realizado" antes do dia do atendimento', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'confirmado' })]} hoje="2027-07-09" />)
      expect(screen.queryByText('Marcar como realizado')).not.toBeInTheDocument()
    })

    it('exibe "Cancelar e avisar" em Mais ações para agendamento confirmado', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'confirmado' })]} />)
      fireEvent.click(screen.getByText('Mais ações'))
      expect(screen.getByText('Cancelar e avisar')).toBeInTheDocument()
    })

    it('NÃO exibe botão "Confirmar" para confirmado', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'confirmado' })]} />)
      expect(screen.queryByText('Confirmar')).not.toBeInTheDocument()
    })
  })

  describe('Botões de ação — status finalizado', () => {
    it('NÃO exibe botões de ação para status "realizado"', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'realizado' })]} />)
      expect(screen.queryByText('Confirmar')).not.toBeInTheDocument()
      expect(screen.queryByText('Cancelar')).not.toBeInTheDocument()
      // "Realizado" aparece no StatusBadge (span), mas NÃO deve existir como botão
      const botoesRealizado = screen.queryAllByRole('button', { name: /realizado/i })
      expect(botoesRealizado).toHaveLength(0)
    })

    it('NÃO exibe botões de ação para status "cancelado"', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'cancelado' })]} />)
      expect(screen.queryByText('Confirmar')).not.toBeInTheDocument()
      expect(screen.queryByText('Cancelar')).not.toBeInTheDocument()
    })

    it('NÃO exibe botões de ação para status "nao_compareceu"', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'nao_compareceu' })]} />)
      expect(screen.queryByText('Confirmar')).not.toBeInTheDocument()
      expect(screen.queryByText('Cancelar')).not.toBeInTheDocument()
    })
  })

  // ─── Confirmação de cancelamento (2 etapas) ─────────────────
  describe('Fluxo de cancelamento em 2 etapas', () => {
    it('ao clicar em Cancelar pede o motivo (opcional) e a confirmação', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'pendente' })]} />)
      fireEvent.click(screen.getByText('Mais ações'))
      fireEvent.click(screen.getByText('Cancelar e avisar'))
      expect(screen.getByPlaceholderText('Motivo (opcional, vai no e-mail)')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Cancelar e avisar' })).toBeInTheDocument()
      expect(screen.getByText('Voltar')).toBeInTheDocument()
    })

    it('clicar em "Voltar" volta ao estado normal sem cancelar', async () => {
      const { atualizarStatusAgendamento } = await import('@/lib/actions/admin')
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'pendente' })]} />)
      fireEvent.click(screen.getByText('Mais ações'))
      fireEvent.click(screen.getByText('Cancelar e avisar'))
      fireEvent.click(screen.getByText('Voltar'))
      expect(screen.getByText('Cancelar e avisar')).toBeInTheDocument()
      expect(screen.queryByPlaceholderText('Motivo (opcional, vai no e-mail)')).not.toBeInTheDocument()
      expect(atualizarStatusAgendamento).not.toHaveBeenCalled()
    })

    it('confirmar o cancelamento chama a action com o motivo digitado', async () => {
      const { atualizarStatusAgendamento } = await import('@/lib/actions/admin')
      render(<AppointmentTable agendamentos={[makeAgendamento({ id: 'ag-42', status: 'pendente' })]} />)
      fireEvent.click(screen.getByText('Mais ações'))
      fireEvent.click(screen.getByText('Cancelar e avisar'))
      fireEvent.change(screen.getByPlaceholderText('Motivo (opcional, vai no e-mail)'), {
        target: { value: 'A Casa estará fechada' },
      })
      fireEvent.click(screen.getByRole('button', { name: 'Cancelar e avisar' }))
      expect(atualizarStatusAgendamento).toHaveBeenCalledWith('ag-42', 'cancelado', 'A Casa estará fechada')
    })
  })

  describe('Não compareceu', () => {
    it('aparece para agendamento confirmado e chama a action', async () => {
      const { atualizarStatusAgendamento } = await import('@/lib/actions/admin')
      render(<AppointmentTable agendamentos={[makeAgendamento({ id: 'ag-7', status: 'confirmado' })]} />)
      fireEvent.click(screen.getByText('Mais ações'))
      fireEvent.click(screen.getByText('Não compareceu'))
      expect(atualizarStatusAgendamento).toHaveBeenCalledWith('ag-7', 'nao_compareceu', undefined)
    })

    it('não aparece para agendamento pendente', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento({ status: 'pendente' })]} />)
      fireEvent.click(screen.getByText('Mais ações'))
      expect(screen.queryByText('Não compareceu')).not.toBeInTheDocument()
    })
  })

  describe('celulaCsv', () => {
    it.each([
      ['=HYPERLINK("http://x")', `"'=HYPERLINK(""http://x"")"`],
      ['+5511999999999', `"'+5511999999999"`],
      ['-1', `"'-1"`],
      ['@SUM(A1)', `"'@SUM(A1)"`],
      ['Maria da Silva', '"Maria da Silva"'],
    ])('%s vira texto seguro na planilha', (entrada, esperado) => {
      expect(celulaCsv(entrada)).toBe(esperado)
    })
  })

  // ─── Select de médium ────────────────────────────────────────
  describe('MediumSelect', () => {
    it('exibe "— sem profissional" como opção padrão', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento()]} mediuns={[makeMedium()]} />)
      expect(screen.getByRole('option', { name: '— sem profissional' })).toBeInTheDocument()
    })

    it('exibe médium ativo na lista', () => {
      render(<AppointmentTable agendamentos={[makeAgendamento()]} mediuns={[makeMedium()]} />)
      expect(screen.getByRole('option', { name: 'Mãe Joana' })).toBeInTheDocument()
    })

    it('NÃO exibe médium inativo', () => {
      render(
        <AppointmentTable
          agendamentos={[makeAgendamento()]}
          mediuns={[makeMedium({ ativo: false, nome: 'Padre José' })]}
        />
      )
      expect(screen.queryByRole('option', { name: 'Padre José' })).not.toBeInTheDocument()
    })

    it('seleciona médium atribuído ao agendamento', () => {
      render(
        <AppointmentTable
          agendamentos={[makeAgendamento({ medium_id: 'medium-1' })]}
          mediuns={[makeMedium()]}
        />
      )
      const select = screen.getByRole('combobox') as HTMLSelectElement
      expect(select.value).toBe('medium-1')
    })

    it('valor do select é vazio quando sem médium atribuído', () => {
      render(
        <AppointmentTable
          agendamentos={[makeAgendamento({ medium_id: null })]}
          mediuns={[makeMedium()]}
        />
      )
      const select = screen.getByRole('combobox') as HTMLSelectElement
      expect(select.value).toBe('')
    })
  })
})
