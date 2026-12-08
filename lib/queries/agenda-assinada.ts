// Link de assinatura da agenda (Google Agenda "Do URL", iPhone, Outlook):
// /portal/agenda/<código>.ics, no endereço do negócio.
//
// Cada profissional tem o próprio código (mediuns.token_agenda, separado do acesso
// ao portal) e o negócio tem um para a agenda inteira (negocios.token_agenda).
// Entram os atendimentos pendentes e confirmados de 30 dias atrás até 1 ano à frente.
// Os compromissos saem discretos, a menos que o negócio peça os detalhes
// (lib/agendamento/compromisso-equipe.ts).

import { and, asc, eq, gte, inArray, isNull, lte, sql } from 'drizzle-orm'
import { addDays, format, parseISO } from 'date-fns'
import { db } from '@/lib/db'
import { agendamentos, eventos, mediuns, negocios } from '@/lib/db/schema'
import { comoOperacaoGeral, doNegocio } from '@/lib/negocio/contexto'
import { negocioAtual } from '@/lib/negocio/atual'
import { hojeBr } from '@/lib/utils/date'
import type { CompromissoAgenda } from '@/lib/agendamento/calendario'
import { compromissoDaEquipe, compromissoDoEvento } from '@/lib/agendamento/compromisso-equipe'
import { linkDaSala } from '@/lib/agendamento/sala'
import type { InfoCasa } from '@/lib/queries/casa'

export type DonoDaAgenda = { tipo: 'profissional'; id: string; nome: string } | { tipo: 'negocio' }

const FORMATO_CODIGO = /^[a-f0-9]{48}$/

/** Dias para trás e para a frente que o link de assinatura mostra. */
export const JANELA_AGENDA = { antes: 30, depois: 365 } as const

/**
 * De quem é a agenda deste código, no negócio do endereço. Profissional inativo ou
 * negócio desligado não têm agenda: o link para de funcionar.
 */
export async function donoDaAgenda(codigo: string): Promise<DonoDaAgenda | null> {
  if (!FORMATO_CODIGO.test(codigo)) return null
  const negocioId = await negocioAtual()

  const [negocio] = await comoOperacaoGeral(() =>
    db
      .select({ ativo: negocios.ativo, ehDoNegocio: sql<boolean>`${negocios.tokenAgenda} = ${codigo}` })
      .from(negocios)
      .where(eq(negocios.id, negocioId))
      .limit(1)
  )
  if (!negocio?.ativo) return null
  // A comparação fica no banco, como a busca do profissional pelo código
  if (negocio.ehDoNegocio) return { tipo: 'negocio' }

  const [prof] = await db
    .select({ id: mediuns.id, nome: mediuns.nome })
    .from(mediuns)
    .where(and(doNegocio(mediuns), eq(mediuns.tokenAgenda, codigo), eq(mediuns.ativo, true)))
    .limit(1)
  return prof ? { tipo: 'profissional', id: prof.id, nome: prof.nome } : null
}

export async function compromissosDaAgenda(
  dono: DonoDaAgenda,
  info: Pick<InfoCasa, 'agendaDetalhada' | 'linkSala' | 'endereco'>,
  hoje: string = hojeBr()
): Promise<CompromissoAgenda[]> {
  const inicio = format(addDays(parseISO(hoje), -JANELA_AGENDA.antes), 'yyyy-MM-dd')
  const fim = format(addDays(parseISO(hoje), JANELA_AGENDA.depois), 'yyyy-MM-dd')

  const condicoes = [
    doNegocio(agendamentos),
    inArray(agendamentos.status, ['pendente', 'confirmado']),
    gte(agendamentos.dataAgendada, inicio),
    lte(agendamentos.dataAgendada, fim),
  ]
  // O profissional vê os atendimentos dele; inscrições em eventos ficam na agenda do negócio
  if (dono.tipo === 'profissional') condicoes.push(eq(agendamentos.mediumId, dono.id), isNull(agendamentos.eventoId))

  const [linhas, equipe] = await Promise.all([
    db.query.agendamentos.findMany({
      where: and(...condicoes),
      with: { cliente: true },
      orderBy: [asc(agendamentos.dataAgendada), asc(agendamentos.horaInicio)],
    }),
    db
      .select({ id: mediuns.id, nome: mediuns.nome, linkSala: mediuns.linkSala })
      .from(mediuns)
      .where(doNegocio(mediuns)),
  ])
  const profissionais = new Map(equipe.map((m) => [m.id, m]))

  const compromissos: CompromissoAgenda[] = []
  // Eventos com vagas: um compromisso por ocorrência, com o número de inscrições
  const ocorrencias = new Map<string, { eventoId: string; data: string; horaInicio: string; horaFim: string; inscritos: number }>()

  for (const ag of linhas) {
    if (ag.eventoId) {
      const chave = `${ag.eventoId}|${ag.dataAgendada}`
      const atual = ocorrencias.get(chave)
      if (atual) atual.inscritos++
      else
        ocorrencias.set(chave, {
          eventoId: ag.eventoId,
          data: ag.dataAgendada,
          horaInicio: ag.horaInicio,
          horaFim: ag.horaFim,
          inscritos: 1,
        })
      continue
    }
    const prof = ag.mediumId ? profissionais.get(ag.mediumId) : undefined
    compromissos.push(
      compromissoDaEquipe(
        {
          tokenPublico: ag.tokenPublico,
          dataAgendada: ag.dataAgendada,
          horaInicio: ag.horaInicio,
          horaFim: ag.horaFim,
          status: ag.status,
          online: ag.online,
          notas: ag.notas,
          nomeCliente: ag.cliente.nome,
          telefoneCliente: ag.cliente.telefone,
        },
        {
          detalhada: info.agendaDetalhada,
          linkSala: linkDaSala(ag, prof?.linkSala, info.linkSala),
          endereco: info.endereco,
          nomeProfissional: dono.tipo === 'negocio' ? (prof?.nome ?? null) : null,
        }
      )
    )
  }

  if (ocorrencias.size > 0) {
    const ids = [...new Set([...ocorrencias.values()].map((o) => o.eventoId))]
    const titulos = new Map(
      (
        await db
          .select({ id: eventos.id, titulo: eventos.titulo })
          .from(eventos)
          .where(and(doNegocio(eventos), inArray(eventos.id, ids)))
      ).map((e) => [e.id, e.titulo])
    )
    for (const o of ocorrencias.values()) {
      compromissos.push(compromissoDoEvento({ ...o, titulo: titulos.get(o.eventoId) ?? 'Evento', endereco: info.endereco }))
    }
  }

  return compromissos
}

/** Código da agenda inteira do negócio aberto (para a página do negócio no painel). */
export async function codigoAgendaDoNegocio(): Promise<string | null> {
  const negocioId = await negocioAtual()
  const [linha] = await comoOperacaoGeral(() =>
    db.select({ codigo: negocios.tokenAgenda }).from(negocios).where(eq(negocios.id, negocioId)).limit(1)
  )
  return linha?.codigo ?? null
}
