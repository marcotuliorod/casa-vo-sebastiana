// Textos dos avisos por WhatsApp. A API oficial só envia textos aprovados antes pela
// Meta ("modelos"); o que muda de negócio para negócio entra nos {{n}}: nome do
// negócio, da pessoa, data, horário e link. Para cadastrar ou mudar um texto na Meta,
// use exatamente o CORPO abaixo (docs/whatsapp.md explica o passo a passo).
// Regra da Meta: o texto não pode começar nem terminar com um {{n}}.

import { formatarTelefone } from '@/lib/utils/phone'
import { dataExtenso } from '@/lib/email/templates'
import type { MensagemModelo } from './cliente'

export interface ModeloWhatsApp {
  nome: string
  /** Texto cadastrado na Meta, categoria "Utilidade", idioma Português (BR) */
  corpo: string
}

export const MODELOS = {
  recebido: {
    nome: 'calmarca_pedido_recebido',
    corpo:
      'Olá, {{1}}! {{2}} recebeu seu pedido de horário para {{3}}, às {{4}}. Você recebe a confirmação por aqui e por e-mail. Detalhes, remarcação ou cancelamento em {{5}} (link válido só para você).',
  },
  confirmado: {
    nome: 'calmarca_agendamento_confirmado',
    corpo: 'Olá, {{1}}! Seu horário com {{2}} em {{3}}, às {{4}}, está confirmado. Detalhes, remarcação ou cancelamento em {{5}} (link válido só para você).',
  },
  remarcado: {
    nome: 'calmarca_agendamento_remarcado',
    corpo: 'Olá, {{1}}! Seu horário com {{2}} mudou para {{3}}, às {{4}}. Detalhes, remarcação ou cancelamento em {{5}} (link válido só para você).',
  },
  cancelado: {
    nome: 'calmarca_agendamento_cancelado',
    corpo: 'Olá, {{1}}! Seu horário com {{2}} em {{3}}, às {{4}}, foi cancelado. Para marcar de novo, acesse {{5}} quando quiser.',
  },
  lembrete: {
    nome: 'calmarca_lembrete_vespera',
    corpo: 'Olá, {{1}}! Lembrete: amanhã você tem horário com {{2}}, {{3}}, às {{4}}. Precisa remarcar ou cancelar? Use o link {{5}} com antecedência.',
  },
  donoNovo: {
    nome: 'calmarca_dono_novo_pedido',
    corpo: 'Aviso de {{1}}: novo pedido de horário pelo site. Cliente: {{2}}, telefone {{3}}. Data: {{4}}, às {{5}}.',
  },
  donoRemarcado: {
    nome: 'calmarca_dono_remarcado',
    corpo: 'Aviso de {{1}}: {{2}} (telefone {{3}}) remarcou o horário para {{4}}, às {{5}}.',
  },
  donoCancelado: {
    nome: 'calmarca_dono_cancelado',
    corpo: 'Aviso de {{1}}: {{2}} (telefone {{3}}) cancelou o horário de {{4}}, às {{5}}.',
  },
} satisfies Record<string, ModeloWhatsApp>

export type AvisoCliente = 'recebido' | 'confirmado' | 'remarcado' | 'cancelado' | 'lembrete'
export type AvisoDono = 'novo' | 'remarcado' | 'cancelado'

const MODELO_DONO = { novo: MODELOS.donoNovo, remarcado: MODELOS.donoRemarcado, cancelado: MODELOS.donoCancelado }

export interface DadosAviso {
  nomeNegocio: string
  nomeCliente: string
  telefoneCliente: string
  dataAgendada: string // 'YYYY-MM-DD'
  horaInicio: string // 'HH:MM'
  /** Página do agendamento (detalhes, remarcar, cancelar) */
  link: string
}

/** Primeiro nome, para a saudação ("Olá, Ana!") */
function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] || nome
}

export function mensagemCliente(tipo: AvisoCliente, d: DadosAviso): MensagemModelo {
  return {
    modelo: MODELOS[tipo].nome,
    parametros: [primeiroNome(d.nomeCliente), d.nomeNegocio, dataExtenso(d.dataAgendada, false), d.horaInicio, d.link],
  }
}

export function mensagemDono(tipo: AvisoDono, d: DadosAviso): MensagemModelo {
  return {
    modelo: MODELO_DONO[tipo].nome,
    parametros: [
      d.nomeNegocio,
      d.nomeCliente,
      formatarTelefone(d.telefoneCliente),
      dataExtenso(d.dataAgendada, false),
      d.horaInicio,
    ],
  }
}

/** Quantos {{n}} o corpo usa (o teste confere com os parâmetros enviados) */
export function totalParametros(corpo: string): number {
  return new Set(corpo.match(/\{\{\d+\}\}/g) ?? []).size
}
