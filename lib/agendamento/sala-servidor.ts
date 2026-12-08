// Link da sala de um atendimento do negócio atual (regras em lib/agendamento/sala.ts).

import { getLinkSalaDoMedium } from '@/lib/queries/mediuns'
import type { InfoCasa } from '@/lib/queries/casa'
import { linkDaSala } from './sala'

/** O que os e-mails e as páginas precisam saber sobre o formato do atendimento. */
export interface SalaDoAtendimento {
  online: boolean
  /** Link para entrar na sessão; null quando não é online ou ninguém cadastrou um link. */
  linkSala: string | null
}

export async function salaDoAgendamento(
  ag: { online?: boolean; mediumId?: string | null; medium_id?: string | null },
  info: Pick<InfoCasa, 'linkSala'>
): Promise<SalaDoAtendimento> {
  if (!ag.online) return { online: false, linkSala: null }
  const mediumId = ag.mediumId ?? ag.medium_id ?? null
  const doProfissional = mediumId ? await getLinkSalaDoMedium(mediumId) : null
  return { online: true, linkSala: linkDaSala(ag, doProfissional, info.linkSala) }
}
