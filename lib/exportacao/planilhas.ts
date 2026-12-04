// Dados do negócio atual em planilhas, para o dono baixar (tela /admin/exportar).
// Prometido nos termos de uso: o negócio pode levar a lista de clientes e de
// agendamentos a qualquer momento, inclusive depois de cancelar a assinatura.

import { asc, desc } from 'drizzle-orm'
import { formatInTimeZone } from 'date-fns-tz'
import { db } from '@/lib/db'
import { agendamentos, clientes, eventos, mediuns } from '@/lib/db/schema'
import { doNegocio } from '@/lib/negocio/contexto'
import { formatarData } from '@/lib/utils/date'
import { formatarTelefone } from '@/lib/utils/phone'
import type { Termos } from '@/lib/negocio/identidade'
import { maiuscula } from '@/lib/negocio/identidade'
import { paraCsv } from './csv'

export const PLANILHAS = ['agendamentos', 'clientes', 'profissionais', 'eventos'] as const
export type Planilha = (typeof PLANILHAS)[number]

export function planilhaValida(valor: string): valor is Planilha {
  return (PLANILHAS as readonly string[]).includes(valor)
}

const SITUACAO: Record<string, string> = {
  pendente: 'Pendente',
  confirmado: 'Confirmado',
  cancelado: 'Cancelado',
  realizado: 'Realizado',
  nao_compareceu: 'Não compareceu',
}

const RECORRENCIA: Record<string, string> = {
  nenhuma: 'Não se repete',
  semanal: 'Semanal',
  quinzenal: 'Quinzenal',
  mensal: 'Mensal',
}

const hora = (h: string | null) => h?.slice(0, 5) ?? ''
const dataHora = (d: Date | null) => (d ? formatInTimeZone(d, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') : '')
const telefone = (t: string | null) => (t ? formatarTelefone(t) : '')

/** Conteúdo CSV da planilha pedida, com os nomes de colunas nos termos do negócio. */
export async function gerarPlanilha(planilha: Planilha, termos: Termos): Promise<string> {
  const cliente = maiuscula(termos.cliente)
  const profissional = maiuscula(termos.profissional)

  switch (planilha) {
    case 'clientes': {
      const linhas = await db.select().from(clientes).where(doNegocio(clientes)).orderBy(asc(clientes.nome))
      return paraCsv(
        ['Nome', 'Telefone', 'E-mail', 'Anotações', 'Cadastrado em', 'Autorizou o uso dos dados em'],
        linhas.map((c) => [
          c.nome,
          telefone(c.telefone),
          c.email,
          c.notas,
          dataHora(c.criadoEm),
          dataHora(c.consentimentoEm),
        ])
      )
    }

    case 'agendamentos': {
      const linhas = await db.query.agendamentos.findMany({
        where: doNegocio(agendamentos),
        with: {
          cliente: { columns: { nome: true, telefone: true, email: true } },
          medium: { columns: { nome: true } },
          evento: { columns: { titulo: true } },
        },
        orderBy: [desc(agendamentos.dataAgendada), desc(agendamentos.horaInicio)],
      })
      return paraCsv(
        [
          'Data',
          'Início',
          'Fim',
          'Situação',
          cliente,
          'Telefone',
          'E-mail',
          profissional,
          'Evento',
          'Observações',
          'Motivo do cancelamento',
          'Marcado em',
        ],
        linhas.map((a) => [
          formatarData(a.dataAgendada),
          hora(a.horaInicio),
          hora(a.horaFim),
          SITUACAO[a.status] ?? a.status,
          a.cliente.nome,
          telefone(a.cliente.telefone),
          a.cliente.email,
          a.medium?.nome,
          a.evento?.titulo,
          a.notas,
          a.motivoCancelamento,
          dataHora(a.criadoEm),
        ])
      )
    }

    case 'profissionais': {
      const linhas = await db.select().from(mediuns).where(doNegocio(mediuns)).orderBy(asc(mediuns.nome))
      return paraCsv(
        ['Nome', 'Especialidade', 'Telefone', 'E-mail', 'Ativo', 'Cadastrado em'],
        linhas.map((m) => [m.nome, m.especialidade, telefone(m.telefone), m.email, m.ativo, dataHora(m.criadoEm)])
      )
    }

    case 'eventos': {
      const linhas = await db.select().from(eventos).where(doNegocio(eventos)).orderBy(desc(eventos.dataInicio))
      return paraCsv(
        ['Título', 'Descrição', 'Data', 'Início', 'Fim', 'Vagas', 'Repetição', 'Repete até', 'Ativo'],
        linhas.map((e) => [
          e.titulo,
          e.descricao,
          formatarData(e.dataInicio),
          hora(e.horaInicio),
          hora(e.horaFim),
          e.capacidade,
          RECORRENCIA[e.recorrencia] ?? e.recorrencia,
          e.dataFimRecorrencia ? formatarData(e.dataFimRecorrencia) : '',
          e.ativo,
        ])
      )
    }
  }
}
