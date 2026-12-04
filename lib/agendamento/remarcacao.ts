// Quando o cliente pode remarcar o próprio agendamento (página do agendamento e
// lib/actions/remarcar.ts usam a mesma regra).

import { horarioJaComecou } from '@/lib/utils/date'

interface AgendamentoRemarcavel {
  status: string
  dataAgendada: string
  horaInicio: string
  eventoId: string | null
}

/** Motivo para não deixar remarcar, ou null quando pode. */
export function motivoSemRemarcacao(ag: AgendamentoRemarcavel): string | null {
  if (ag.status === 'cancelado') return 'Este agendamento foi cancelado. Faça um novo agendamento.'
  if (ag.status !== 'pendente' && ag.status !== 'confirmado') {
    return 'Este atendimento já aconteceu e não pode ser remarcado.'
  }
  if (ag.eventoId) {
    return 'Inscrições em evento não podem ser remarcadas. Cancele e inscreva-se em outra data.'
  }
  if (horarioJaComecou(ag.dataAgendada, ag.horaInicio)) {
    return 'O horário deste agendamento já passou.'
  }
  return null
}
