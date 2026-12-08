// Monta o compromisso de agenda (lib/agendamento/calendario.ts) de um agendamento do
// negócio atual: título com o nome do negócio (ou do evento), endereço e o link para
// ver, remarcar ou cancelar.

import type { AgendamentoComCliente } from '@/types/database'
import type { InfoCasa } from '@/lib/queries/casa'
import { referencias } from '@/lib/negocio/identidade'
import { getEvento } from '@/lib/queries/eventos'
import { urlDoNegocio } from '@/lib/negocio/atual'
import type { CompromissoAgenda } from './calendario'
import { salaDoAgendamento } from './sala-servidor'

/** Só agendamentos confirmados vão para a agenda do cliente (mesma regra da página). */
export function podeIrParaAgenda(ag: Pick<AgendamentoComCliente, 'status'>): boolean {
  return ag.status === 'confirmado'
}

export async function compromissoDoAgendamento(ag: AgendamentoComCliente, info: InfoCasa): Promise<CompromissoAgenda> {
  const r = referencias(info.identidade)
  const evento = ag.evento_id ? await getEvento(ag.evento_id) : null
  const link = `${await urlDoNegocio()}/agendamento/${ag.token_publico}`
  const sala = await salaDoAgendamento(ag, info)
  const linhas = [`Ver, remarcar ou cancelar: ${link}`]
  if (sala.online) linhas.unshift(sala.linkSala ? `Entrar na sessão online: ${sala.linkSala}` : 'Atendimento online.')
  return {
    titulo: evento ? `${evento.titulo} · ${r.nome}` : `Atendimento ${r.naNome}`,
    data: ag.data_agendada,
    inicio: ag.hora_inicio,
    fim: ag.hora_fim,
    local: sala.online ? sala.linkSala || 'Online' : info.endereco,
    detalhes: linhas.join('\n'),
    uid: ag.token_publico,
  }
}
