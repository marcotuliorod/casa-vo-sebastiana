// Queries de disponibilidade — calcula slots disponíveis para uma data

import { and, eq, gte, inArray, isNull, or } from 'drizzle-orm'
import { formatInTimeZone } from 'date-fns-tz'
import { db } from '@/lib/db'
import { gradeHorarios, datasBloqueadas, agendamentos } from '@/lib/db/schema'
import { DIAS_ANTECEDENCIA_AGENDAMENTO, diaDaSemana, horarioJaComecou } from '@/lib/utils/date'
import type { SlotDisponivel } from '@/types/database'
import { doNegocio } from '@/lib/negocio/contexto'

const FUSO_BR = 'America/Sao_Paulo'

/**
 * De quem é a agenda: id do profissional (agenda por profissional) ou null/undefined
 * para a agenda única do negócio (como sempre foi na Casa).
 */
export type Profissional = string | null | undefined

/** Horários da grade dessa agenda */
function daGrade(profissional: Profissional) {
  return profissional ? eq(gradeHorarios.mediumId, profissional) : isNull(gradeHorarios.mediumId)
}

/** Bloqueios que valem para essa agenda: os do negócio todo e, se for de profissional, os dele */
function dosBloqueios(profissional: Profissional) {
  return profissional
    ? or(isNull(datasBloqueadas.mediumId), eq(datasBloqueadas.mediumId, profissional))!
    : isNull(datasBloqueadas.mediumId)
}

/** Agendamentos que ocupam horário nessa agenda */
function daAgenda(profissional: Profissional) {
  return profissional
    ? and(eq(agendamentos.porProfissional, true), eq(agendamentos.mediumId, profissional))!
    : eq(agendamentos.porProfissional, false)
}

interface ResultadoDisponibilidade {
  slots: SlotDisponivel[]
  erro?: string
}

export async function getSlotsDisponiveis(
  data: string,
  profissional?: Profissional
): Promise<ResultadoDisponibilidade> {
  const diaSemana = diaDaSemana(data)

  // 1. Buscar grade de horários do dia da semana
  let grade
  try {
    grade = await db
      .select()
      .from(gradeHorarios)
      .where(
        and(
          doNegocio(gradeHorarios),
          daGrade(profissional),
          eq(gradeHorarios.diaSemana, diaSemana),
          eq(gradeHorarios.ativo, true)
        )
      )
      .orderBy(gradeHorarios.horaInicio)
  } catch (erro) {
    return { slots: [], erro: erro instanceof Error ? erro.message : 'Erro desconhecido' }
  }
  if (!grade.length) return { slots: [] }

  // 2. Verificar se o dia inteiro está bloqueado
  const bloqueios = await db
    .select()
    .from(datasBloqueadas)
    .where(and(doNegocio(datasBloqueadas), dosBloqueios(profissional), eq(datasBloqueadas.dataBloqueada, data)))

  const diaBloqueado = bloqueios.some((b) => b.horaInicio === null)
  if (diaBloqueado) return { slots: [] }

  const horariosBloqueados = new Set(
    bloqueios.filter((b) => b.horaInicio !== null).map((b) => b.horaInicio)
  )

  // 3. Buscar agendamentos já ocupados para esta data
  const agendados = await db
    .select({ horaInicio: agendamentos.horaInicio })
    .from(agendamentos)
    .where(
      and(
        doNegocio(agendamentos),
        daAgenda(profissional),
        eq(agendamentos.dataAgendada, data),
        inArray(agendamentos.status, ['pendente', 'confirmado'])
      )
    )

  const horariosOcupados = new Set(agendados.map((a) => a.horaInicio))

  // 4. Filtrar slots disponíveis
  const slotsDisponiveis: SlotDisponivel[] = grade
    .filter(
      (slot) =>
        !horariosBloqueados.has(slot.horaInicio) && !horariosOcupados.has(slot.horaInicio)
    )
    .map((slot) => ({
      hora_inicio: slot.horaInicio.slice(0, 5), // BUG-08: normaliza HH:MM:SS → HH:MM
      hora_fim: slot.horaFim.slice(0, 5),
    }))

  return { slots: slotsDisponiveis }
}

// Retorna as datas com bloqueio de dia inteiro (hora_inicio IS NULL)
// Usado pelo calendário para desabilitar visualmente as datas bloqueadas
export async function getDatasBlockeadas(profissional?: Profissional): Promise<string[]> {
  const hoje = formatInTimeZone(new Date(), FUSO_BR, 'yyyy-MM-dd') // BUG-B: usa fuso BR, não UTC

  try {
    const bloqueios = await db
      .select({ dataBloqueada: datasBloqueadas.dataBloqueada })
      .from(datasBloqueadas)
      .where(
        and(
          doNegocio(datasBloqueadas),
          dosBloqueios(profissional),
          isNull(datasBloqueadas.horaInicio),
          gte(datasBloqueadas.dataBloqueada, hoje)
        )
      )

    return bloqueios.map((b) => b.dataBloqueada)
  } catch (erro) {
    console.error('getDatasBlockeadas:', erro)
    return []
  }
}

// Retorna os dias da semana com pelo menos 1 slot ativo na grade
// Usado pelo calendário para mostrar apenas dias configurados (BUG-03)
export async function getDiasAtivos(profissional?: Profissional): Promise<number[]> {
  const grade = await db
    .select({ diaSemana: gradeHorarios.diaSemana })
    .from(gradeHorarios)
    .where(and(doNegocio(gradeHorarios), daGrade(profissional), eq(gradeHorarios.ativo, true)))

  return [...new Set(grade.map((g) => g.diaSemana))]
}

// Retorna quais datas têm pelo menos 1 slot disponível — O(3 queries) (US-11 / BUG-04)
export async function getDatasComSlotsDisponiveis(
  datas: string[],
  profissional?: Profissional
): Promise<string[]> {
  if (!datas.length) return []

  // 1. Todos os slots ativos por dia da semana
  const gradeData = await db
    .select({ diaSemana: gradeHorarios.diaSemana, horaInicio: gradeHorarios.horaInicio })
    .from(gradeHorarios)
    .where(and(doNegocio(gradeHorarios), daGrade(profissional), eq(gradeHorarios.ativo, true)))

  const slotsPorDia = new Map<number, Set<string>>()
  for (const g of gradeData) {
    if (!slotsPorDia.has(g.diaSemana)) slotsPorDia.set(g.diaSemana, new Set())
    slotsPorDia.get(g.diaSemana)!.add(g.horaInicio)
  }

  // 2. Bloqueios (totais e parciais) no período
  const bloqueiosData = await db
    .select({ dataBloqueada: datasBloqueadas.dataBloqueada, horaInicio: datasBloqueadas.horaInicio })
    .from(datasBloqueadas)
    .where(and(doNegocio(datasBloqueadas), dosBloqueios(profissional), inArray(datasBloqueadas.dataBloqueada, datas)))

  const bloqueiosPorData = new Map<string, Set<string | null>>()
  for (const b of bloqueiosData) {
    if (!bloqueiosPorData.has(b.dataBloqueada)) bloqueiosPorData.set(b.dataBloqueada, new Set())
    bloqueiosPorData.get(b.dataBloqueada)!.add(b.horaInicio)
  }

  // 3. Agendamentos ocupados no período
  const agendadosData = await db
    .select({ dataAgendada: agendamentos.dataAgendada, horaInicio: agendamentos.horaInicio })
    .from(agendamentos)
    .where(
      and(
        doNegocio(agendamentos),
        daAgenda(profissional),
        inArray(agendamentos.dataAgendada, datas),
        inArray(agendamentos.status, ['pendente', 'confirmado'])
      )
    )

  const ocupadosPorData = new Map<string, Set<string>>()
  for (const a of agendadosData) {
    if (!ocupadosPorData.has(a.dataAgendada)) ocupadosPorData.set(a.dataAgendada, new Set())
    ocupadosPorData.get(a.dataAgendada)!.add(a.horaInicio)
  }

  // 4. Calcular datas com pelo menos 1 slot disponível
  const datasComSlots: string[] = []
  for (const data of datas) {
    const diaSemana = diaDaSemana(data)
    const slotsGrade = slotsPorDia.get(diaSemana)
    if (!slotsGrade?.size) continue

    const bloqueios = bloqueiosPorData.get(data)
    if (bloqueios?.has(null)) continue // dia inteiro bloqueado

    let disponiveis = 0
    for (const slot of slotsGrade) {
      if (bloqueios?.has(slot)) continue
      if (ocupadosPorData.get(data)?.has(slot)) continue
      disponiveis++
    }
    if (disponiveis > 0) datasComSlots.push(data)
  }

  return datasComSlots
}

// Verifica se um slot específico está disponível — 1 query (RES-01)
// Usado pelo passo 3 (UX) em vez de getSlotsDisponiveis completo
export async function verificarSlotEspecifico(
  data: string,
  horaInicio: string,
  horaFim: string,
  profissional?: Profissional
): Promise<boolean> {
  const ocupados = await db
    .select({ id: agendamentos.id })
    .from(agendamentos)
    .where(
      and(
        doNegocio(agendamentos),
        daAgenda(profissional),
        eq(agendamentos.dataAgendada, data),
        eq(agendamentos.horaInicio, horaInicio),
        eq(agendamentos.horaFim, horaFim),
        inArray(agendamentos.status, ['pendente', 'confirmado'])
      )
    )

  return ocupados.length === 0
}

// Retorna datas que têm pelo menos 1 slot disponível em um mês — O(3 queries) (US-11)
export async function getDatasDisponiveis(ano: number, mes: number): Promise<string[]> {
  const primeiroDia = new Date(ano, mes - 1, 1)
  const ultimoDia = new Date(ano, mes, 0)
  const hojeStr = formatInTimeZone(new Date(), FUSO_BR, 'yyyy-MM-dd') // BUG-C: usa fuso BR, não UTC

  const datas: string[] = []
  for (let d = new Date(primeiroDia); d <= ultimoDia; d.setDate(d.getDate() + 1)) {
    const dataStr = d.toISOString().split('T')[0]
    if (dataStr >= hojeStr) datas.push(dataStr)
  }

  return getDatasComSlotsDisponiveis(datas)
}

/** Próximas datas abertas para agendamento ('YYYY-MM-DD'), de hoje até o horizonte do calendário, no fuso de SP (RES-02). */
export function datasAbertas(): string[] {
  const hojeStr = formatInTimeZone(new Date(), FUSO_BR, 'yyyy-MM-dd')
  const datas: string[] = []
  for (let i = 0; i <= DIAS_ANTECEDENCIA_AGENDAMENTO; i++) {
    const d = new Date(`${hojeStr}T12:00:00`)
    d.setDate(d.getDate() + i)
    datas.push(formatInTimeZone(d, FUSO_BR, 'yyyy-MM-dd'))
  }
  return datas
}

/** Tudo o que o calendário público precisa: datas bloqueadas, dias com atendimento e datas com horário livre. */
export async function getDadosCalendario(profissional?: Profissional) {
  const [datasBlockeadas, diasAtivos, datasComSlots] = await Promise.all([
    getDatasBlockeadas(profissional),
    getDiasAtivos(profissional),
    getDatasComSlotsDisponiveis(datasAbertas(), profissional),
  ])
  return { datasBlockeadas, diasAtivos, datasComSlots }
}

/**
 * Os primeiros horários livres a partir de agora, para a primeira tela de quem agenda
 * ("Próximos horários livres"). Olha só as primeiras datas com horário livre.
 */
export async function getProximosHorariosLivres(
  datasComSlots: string[],
  profissional?: Profissional,
  limite = 6
): Promise<Array<SlotDisponivel & { data: string }>> {
  // No máximo metade por dia, para a pessoa ver mais de um dia
  const porDia = Math.max(1, Math.ceil(limite / 2))
  const proximos: Array<SlotDisponivel & { data: string }> = []
  const datas = datasComSlots.slice(0, 4)
  const porData = await Promise.all(datas.map((data) => getSlotsDisponiveis(data, profissional)))
  for (const [i, data] of datas.entries()) {
    const { slots } = porData[i]
    const livres = slots.filter((s) => !horarioJaComecou(data, s.hora_inicio)).slice(0, porDia)
    for (const s of livres) {
      proximos.push({ ...s, data })
      if (proximos.length >= limite) return proximos
    }
  }
  return proximos
}
