// Utilitários de data para o fuso horário brasileiro (America/Sao_Paulo)

import { format, parseISO, addDays, isBefore, startOfDay } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { toZonedTime, fromZonedTime, formatInTimeZone } from 'date-fns-tz'

export const FUSO_HORARIO_BR = 'America/Sao_Paulo'

// Quantos dias à frente o calendário público oferece para agendar
export const DIAS_ANTECEDENCIA_AGENDAMENTO = 60

// Data de hoje no fuso BR, 'YYYY-MM-DD'
export function hojeBr(): string {
  return formatInTimeZone(new Date(), FUSO_HORARIO_BR, 'yyyy-MM-dd')
}

// Hora atual no fuso BR, 'HH:mm'
export function horaAgoraBr(): string {
  return formatInTimeZone(new Date(), FUSO_HORARIO_BR, 'HH:mm')
}

// Última data aberta para agendamento ('YYYY-MM-DD'), no fuso BR
export function dataLimiteAgendamento(): string {
  const limite = new Date(`${hojeBr()}T12:00:00Z`)
  limite.setUTCDate(limite.getUTCDate() + DIAS_ANTECEDENCIA_AGENDAMENTO)
  return limite.toISOString().slice(0, 10)
}

// Retorna a data atual no horário de Brasília
export function agora(): Date {
  return toZonedTime(new Date(), FUSO_HORARIO_BR)
}

// Formata data no padrão brasileiro
export function formatarData(data: string | Date): string {
  const d = typeof data === 'string' ? parseISO(data) : data
  return format(d, "dd/MM/yyyy", { locale: ptBR })
}

const DIAS_CURTOS = ['dom.', 'seg.', 'ter.', 'qua.', 'qui.', 'sex.', 'sáb.']
const MESES_CURTOS = ['jan.', 'fev.', 'mar.', 'abr.', 'maio', 'jun.', 'jul.', 'ago.', 'set.', 'out.', 'nov.', 'dez.']

/** Dia curto com a semana, para listas: "sex., 04/12" (com o ano quando não é o atual). */
export function formatarDiaCurto(data: string | Date, hoje: string | Date = new Date()): string {
  const d = typeof data === 'string' ? parseISO(data) : data
  // hoje como 'YYYY-MM-DD' (já no fuso de Brasília) evita diferença entre servidor e navegador
  const anoHoje = typeof hoje === 'string' ? Number(hoje.slice(0, 4)) : toZonedTime(hoje, FUSO_HORARIO_BR).getFullYear()
  const mesmoAno = d.getFullYear() === anoHoje
  return `${DIAS_CURTOS[d.getDay()]}, ${format(d, mesmoAno ? 'dd/MM' : 'dd/MM/yyyy')}`
}

/** Título de um dia na lista do painel: "Hoje · sex., 4 de dez.", "Amanhã · …" ou "Seg., 7 de dez.". */
export function tituloDoDia(data: string, hoje: string = hojeBr()): string {
  const d = parseISO(data)
  const curto = `${DIAS_CURTOS[d.getDay()]}, ${d.getDate()} de ${MESES_CURTOS[d.getMonth()]}`
  if (data === hoje) return `Hoje · ${curto}`
  if (data === format(addDays(parseISO(hoje), 1), 'yyyy-MM-dd')) return `Amanhã · ${curto}`
  return primeiraMaiuscula(curto)
}

// Formata data por extenso
export function formatarDataExtenso(data: string | Date): string {
  const d = typeof data === 'string' ? parseISO(data) : data
  return format(d, "EEEE, d 'de' MMMM 'de' yyyy", { locale: ptBR })
}

/** Só a primeira letra maiúscula: "Sexta-feira, 27 de novembro de 2026" (o CSS capitalize deixaria "De Novembro De"). */
export function primeiraMaiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** Data por extenso para exibir sozinha (título, cartão): começa com maiúscula. */
export function formatarDataExtensoTitulo(data: string | Date): string {
  return primeiraMaiuscula(formatarDataExtenso(data))
}

// Retorna a data de amanhã no fuso BR como string 'YYYY-MM-DD'
export function amanha(): string {
  const hoje = toZonedTime(new Date(), FUSO_HORARIO_BR)
  return format(addDays(hoje, 1), 'yyyy-MM-dd')
}

// Verifica se uma data (string 'YYYY-MM-DD') é no passado
export function ehDataPassada(data: string): boolean {
  const hoje = startOfDay(toZonedTime(new Date(), FUSO_HORARIO_BR))
  const dataObj = parseISO(data)
  return isBefore(dataObj, hoje)
}

// Dia da semana de uma data (0=Dom, 1=Seg, ..., 6=Sáb)
export function diaDaSemana(data: string): number {
  return parseISO(data).getDay()
}

// Converte data e hora locais para UTC (para comparações)
export function paraUtc(data: string, hora: string): Date {
  const dataHoraLocal = new Date(`${data}T${hora}:00`)
  return fromZonedTime(dataHoraLocal, FUSO_HORARIO_BR)
}

/**
 * Recusa datas e horários que a página de agendamento não oferece: passado, além
 * do horizonte do calendário ou horário de hoje que já passou. Vale para agendar
 * e para remarcar.
 */
export function erroDeDataAgendamento(data: string, horaInicio?: string): string | null {
  if (ehDataPassada(data)) return 'Esta data já passou. Por favor, escolha outra.'
  if (data > dataLimiteAgendamento()) return 'Esta data ainda não está aberta para agendamento.'
  if (horaInicio && data === hojeBr() && horaInicio <= horaAgoraBr()) {
    return 'Este horário já passou. Por favor, escolha outro.'
  }
  return null
}

/** O horário (data + hora de início 'HH:MM' ou 'HH:MM:SS') já começou, no fuso BR. */
export function horarioJaComecou(data: string, horaInicio: string): boolean {
  if (ehDataPassada(data)) return true
  return data === hojeBr() && horaInicio.slice(0, 5) <= horaAgoraBr()
}
