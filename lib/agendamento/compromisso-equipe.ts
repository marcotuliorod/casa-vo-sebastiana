// Compromisso de agenda para quem atende e para o dono do negócio (links de
// assinatura da agenda e botão "Adicionar ao Google Agenda" do aviso ao profissional).
//
// Padrão discreto, porque o compromisso sai da Calmarca e fica guardado no Google,
// na Apple ou na Microsoft: só "Atendimento · primeiro nome", sem telefone nem
// observações. O negócio pode pedir os detalhes (configuracoes_casa.agenda_detalhada).
// Funções puras, sem banco.

import type { CompromissoAgenda } from './calendario'

export interface AtendimentoDaEquipe {
  tokenPublico: string
  dataAgendada: string // 'YYYY-MM-DD'
  horaInicio: string
  horaFim: string
  status: string
  online: boolean
  notas: string | null
  nomeCliente: string
  telefoneCliente: string
}

export interface OpcoesDaEquipe {
  /** Mostrar nome completo, telefone e observações */
  detalhada: boolean
  /** Link da sala, se o atendimento for online */
  linkSala: string | null
  /** Endereço do negócio, para os presenciais */
  endereco: string | null
  /** Na agenda do negócio inteiro: com quem é o atendimento */
  nomeProfissional?: string | null
}

export function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? ''
}

export function compromissoDaEquipe(ag: AtendimentoDaEquipe, op: OpcoesDaEquipe): CompromissoAgenda {
  const quem = op.detalhada ? ag.nomeCliente.trim() : primeiroNome(ag.nomeCliente)
  const partes = [ag.status === 'pendente' ? 'A confirmar · Atendimento' : 'Atendimento', quem]
  if (op.nomeProfissional) partes.push(`com ${primeiroNome(op.nomeProfissional)}`)

  const detalhes: string[] = []
  if (ag.online) detalhes.push(op.linkSala ? `Atendimento online: ${op.linkSala}` : 'Atendimento online')
  if (ag.status === 'pendente') detalhes.push('Ainda não confirmado.')
  if (op.detalhada) {
    detalhes.push(`Telefone: ${ag.telefoneCliente}`)
    if (ag.notas) detalhes.push(`Observações: ${ag.notas}`)
  }

  return {
    titulo: partes.join(' · '),
    data: ag.dataAgendada,
    inicio: ag.horaInicio,
    fim: ag.horaFim,
    local: ag.online ? (op.linkSala ?? 'Online') : op.endereco,
    detalhes: detalhes.join('\n') || null,
    // Diferente do compromisso do cliente: quem atende e quem é atendido podem usar a mesma agenda
    uid: `equipe-${ag.tokenPublico}`,
  }
}

/** Uma ocorrência de evento com vagas, na agenda do negócio inteiro (um compromisso só). */
export function compromissoDoEvento(ev: {
  eventoId: string
  titulo: string
  data: string
  horaInicio: string
  horaFim: string
  inscritos: number
  endereco: string | null
}): CompromissoAgenda {
  return {
    titulo: `${ev.titulo} · ${ev.inscritos} ${ev.inscritos === 1 ? 'inscrição' : 'inscrições'}`,
    data: ev.data,
    inicio: ev.horaInicio,
    fim: ev.horaFim,
    local: ev.endereco,
    detalhes: null,
    uid: `evento-${ev.eventoId}-${ev.data}`,
  }
}
