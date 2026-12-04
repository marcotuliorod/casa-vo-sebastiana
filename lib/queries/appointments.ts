// Queries de agendamentos para o painel admin e área pública

import { formatInTimeZone, fromZonedTime } from 'date-fns-tz'
import { addDays, endOfMonth, format, parseISO } from 'date-fns'
import { and, asc, count, desc, eq, gte, ilike, inArray, isNotNull, isNull, lt, lte, ne, or, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { agendamentos, clientes } from '@/lib/db/schema'
import { mapAgendamentoComCliente } from '@/lib/db/mappers'
import type { AppointmentStatus } from '@/types/database'
import { doNegocio } from '@/lib/negocio/contexto'

const TZ = 'America/Sao_Paulo'

// Buscar agendamento pelo token público (sem login)
export async function getAgendamentoPorToken(token: string) {
  const linha = await db.query.agendamentos.findFirst({
    where: and(doNegocio(agendamentos), eq(agendamentos.tokenPublico, token)),
    with: { cliente: true },
  })

  return linha ? mapAgendamentoComCliente(linha) : null
}

// Listar agendamentos para o painel admin com filtros opcionais
/** Períodos da lista de agendamentos; "proximos" (de hoje em diante) é o padrão da tela. */
export type PeriodoAgendamentos = 'proximos' | 'anteriores' | 'hoje' | '7dias' | 'semana' | 'mes'

export async function listarAgendamentos(filtros?: {
  data?: string
  periodo?: PeriodoAgendamentos
  status?: AppointmentStatus
  busca?: string
  medium_id?: string
  tipo?: 'evento' | 'horario'
}) {
  const condicoes = [doNegocio(agendamentos)]
  // Os anteriores vêm do mais recente para o mais antigo; o resto, em ordem de data
  const maisRecentesPrimeiro = filtros?.periodo === 'anteriores'

  if (filtros?.data) {
    condicoes.push(eq(agendamentos.dataAgendada, filtros.data))
  }

  if (filtros?.periodo) {
    const agora = new Date()
    const hoje = formatInTimeZone(agora, TZ, 'yyyy-MM-dd')
    switch (filtros.periodo) {
      case 'proximos':
        condicoes.push(gte(agendamentos.dataAgendada, hoje))
        break
      case 'anteriores':
        condicoes.push(lt(agendamentos.dataAgendada, hoje))
        break
      case 'hoje':
        condicoes.push(eq(agendamentos.dataAgendada, hoje))
        break
      case '7dias': {
        const daqui7 = formatInTimeZone(new Date(agora.getTime() + 7 * 24 * 60 * 60 * 1000), TZ, 'yyyy-MM-dd')
        condicoes.push(gte(agendamentos.dataAgendada, hoje), lte(agendamentos.dataAgendada, daqui7))
        break
      }
      case 'semana': {
        // Segunda a domingo da semana atual, no horário de Brasília
        const diaSemana = Number(formatInTimeZone(agora, TZ, 'i')) // 1 = segunda … 7 = domingo
        const segunda = addDays(parseISO(hoje), 1 - diaSemana)
        condicoes.push(
          gte(agendamentos.dataAgendada, format(segunda, 'yyyy-MM-dd')),
          lte(agendamentos.dataAgendada, format(addDays(segunda, 6), 'yyyy-MM-dd'))
        )
        break
      }
      case 'mes': {
        const mesInicio = hoje.slice(0, 7) + '-01'
        const mesFim = format(endOfMonth(parseISO(hoje)), 'yyyy-MM-dd')
        condicoes.push(gte(agendamentos.dataAgendada, mesInicio), lte(agendamentos.dataAgendada, mesFim))
        break
      }
    }
  }

  if (filtros?.status) {
    condicoes.push(eq(agendamentos.status, filtros.status))
  }

  if (filtros?.busca) {
    const buscaSegura = filtros.busca
      .slice(0, 50)
      .replace(/%/g, '\\%')
      .replace(/_/g, '\\_')
    const padrao = `%${buscaSegura}%`

    // Resolve primeiro os clientes que batem (nome ou telefone), depois filtra
    // agendamentos por cliente_id — equivalente ao .or(..., {foreignTable}) do supabase-js.
    const clientesEncontrados = await db
      .select({ id: clientes.id })
      .from(clientes)
      .where(and(doNegocio(clientes), or(ilike(clientes.nome, padrao), ilike(clientes.telefone, padrao))))

    condicoes.push(inArray(agendamentos.clienteId, clientesEncontrados.map((c) => c.id)))
  }

  if (filtros?.medium_id) {
    condicoes.push(eq(agendamentos.mediumId, filtros.medium_id))
  }

  if (filtros?.tipo === 'evento') {
    condicoes.push(isNotNull(agendamentos.eventoId))
  } else if (filtros?.tipo === 'horario') {
    condicoes.push(isNull(agendamentos.eventoId))
  }

  const linhas = await db.query.agendamentos.findMany({
    where: and(...condicoes),
    with: { cliente: true },
    orderBy: maisRecentesPrimeiro
      ? [desc(agendamentos.dataAgendada), desc(agendamentos.horaInicio)]
      : [asc(agendamentos.dataAgendada), asc(agendamentos.horaInicio)],
  })

  return linhas.map(mapAgendamentoComCliente)
}

// Estatísticas para o dashboard
export async function getEstatisticas() {
  const agora = new Date()
  const hoje = formatInTimeZone(agora, TZ, 'yyyy-MM-dd')
  const daqui7 = formatInTimeZone(new Date(agora.getTime() + 7 * 24 * 60 * 60 * 1000), TZ, 'yyyy-MM-dd')
  const inicioMes = fromZonedTime(`${formatInTimeZone(agora, TZ, 'yyyy-MM')}-01T00:00:00`, TZ)

  const [[hojeCount], [semanaCount], [mesCount], [totalClientes], [pendentesCount]] = await Promise.all([
    db
      .select({ value: count() })
      .from(agendamentos)
      .where(and(doNegocio(agendamentos), eq(agendamentos.dataAgendada, hoje), ne(agendamentos.status, 'cancelado'))),

    db
      .select({ value: count() })
      .from(agendamentos)
      .where(
        and(
          doNegocio(agendamentos),
          gte(agendamentos.dataAgendada, hoje),
          lte(agendamentos.dataAgendada, daqui7),
          ne(agendamentos.status, 'cancelado')
        )
      ),

    db
      .select({ value: count() })
      .from(agendamentos)
      .where(and(doNegocio(agendamentos), gte(agendamentos.criadoEm, inicioMes), ne(agendamentos.status, 'cancelado'))),

    db.select({ value: count() }).from(clientes).where(doNegocio(clientes)),

    db.select({ value: count() }).from(agendamentos).where(and(doNegocio(agendamentos), eq(agendamentos.status, 'pendente'))),
  ])

  return {
    hoje: hojeCount?.value ?? 0,
    semana: semanaCount?.value ?? 0,
    mes: mesCount?.value ?? 0,
    totalClientes: totalClientes?.value ?? 0,
    pendentes: pendentesCount?.value ?? 0,
  }
}

// Histórico de agendamentos do consulente (por telefone normalizado)
// Consulentes com este e-mail (comparação sem diferenciar maiúsculas: cadastros
// antigos podem ter o e-mail como foi digitado). O mesmo e-mail pode estar em mais
// de um consulente, já que a chave do cadastro é o telefone.
async function idsClientesPorEmail(email: string): Promise<string[]> {
  const linhas = await db
    .select({ id: clientes.id })
    .from(clientes)
    .where(and(doNegocio(clientes), sql`lower(${clientes.email}) = ${email.trim().toLowerCase()}`))
  return linhas.map((l) => l.id)
}

/** Primeiro nome do consulente com este e-mail, ou null se não houver nenhum. */
export async function getNomeClientePorEmail(email: string): Promise<string | null> {
  const [linha] = await db
    .select({ nome: clientes.nome })
    .from(clientes)
    .where(and(doNegocio(clientes), sql`lower(${clientes.email}) = ${email.trim().toLowerCase()}`))
    .orderBy(desc(clientes.atualizadoEm))
    .limit(1)
  return linha?.nome ?? null
}

// Histórico do consulente ("Meus Agendamentos"). Só chamar com um e-mail vindo
// de um token de acesso válido (lib/historico/token.ts).
export async function getHistoricoPorEmail(email: string) {
  const ids = await idsClientesPorEmail(email)
  if (ids.length === 0) return []

  const linhas = await db.query.agendamentos.findMany({
    where: and(doNegocio(agendamentos), inArray(agendamentos.clienteId, ids)),
    with: { cliente: true },
    orderBy: (a, { desc }) => [desc(a.dataAgendada), desc(a.horaInicio)],
  })

  return linhas.map(mapAgendamentoComCliente)
}

// Agendamentos para o cron de lembretes
export async function getAgendamentosParaLembrete(data: string) {
  const linhas = await db.query.agendamentos.findMany({
    where: and(
      doNegocio(agendamentos),
      eq(agendamentos.dataAgendada, data),
      eq(agendamentos.status, 'confirmado'),
      eq(agendamentos.lembreteEnviado, false),
      // Inscrições em eventos têm lembrete próprio (lembrete_horas do evento)
      isNull(agendamentos.eventoId)
    ),
    with: { cliente: true },
  })

  return linhas.map(mapAgendamentoComCliente)
}
