// "Adicionar à minha agenda": link do Google Agenda e arquivo .ics (iPhone, Outlook e
// outras agendas) para um atendimento ou inscrição. Funções puras, sem banco: a
// página do agendamento, a rota do arquivo e os e-mails montam os dados e chamam aqui.

import { paraUtc } from '@/lib/utils/date'

export interface CompromissoAgenda {
  /** Título na agenda do cliente: "Atendimento no Espaço Respiro" */
  titulo: string
  /** 'YYYY-MM-DD', no horário de Brasília */
  data: string
  /** 'HH:MM' ou 'HH:MM:SS', no horário de Brasília */
  inicio: string
  fim: string
  /** Endereço do negócio, se houver */
  local?: string | null
  /** Texto da descrição: em geral o link para ver, remarcar ou cancelar */
  detalhes?: string | null
  /** Identificador estável (o token público do agendamento) */
  uid: string
}

/** 2026-12-07 09:00 (Brasília) → "20261207T120000Z" */
function utcCompacto(data: string, hora: string): string {
  return paraUtc(data, hora.slice(0, 5)).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
}

/** Endereço que abre o Google Agenda já com o compromisso preenchido. */
export function linkGoogleAgenda(c: CompromissoAgenda): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: c.titulo,
    dates: `${utcCompacto(c.data, c.inicio)}/${utcCompacto(c.data, c.fim)}`,
    ctz: 'America/Sao_Paulo',
  })
  if (c.detalhes) params.set('details', c.detalhes)
  if (c.local) params.set('location', c.local)
  return `https://calendar.google.com/calendar/render?${params.toString()}`
}

/** Escapa texto para o formato iCalendar (RFC 5545, 3.3.11). */
function textoIcs(valor: string): string {
  return valor.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
}

/** Quebra linhas com mais de 75 bytes (UTF-8), sem partir caracteres (RFC 5545, 3.1). */
function dobrar(linha: string): string {
  const enc = new TextEncoder()
  const partes: string[] = []
  let atual = ''
  let bytes = 0
  for (const ch of linha) {
    const n = enc.encode(ch).length
    const limite = partes.length === 0 ? 75 : 74 // as linhas seguintes começam com um espaço
    if (bytes + n > limite) {
      partes.push(atual)
      atual = ''
      bytes = 0
    }
    atual += ch
    bytes += n
  }
  partes.push(atual)
  return partes.join('\r\n ')
}

/** Conteúdo do arquivo .ics, com um lembrete 1 hora antes. */
export function arquivoIcs(c: CompromissoAgenda, agora: Date = new Date()): string {
  const carimbo = agora.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const linhas = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Calmarca//Agenda online//PT-BR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${c.uid}@calmarca.com`,
    `DTSTAMP:${carimbo}`,
    `DTSTART:${utcCompacto(c.data, c.inicio)}`,
    `DTEND:${utcCompacto(c.data, c.fim)}`,
    `SUMMARY:${textoIcs(c.titulo)}`,
    ...(c.local ? [`LOCATION:${textoIcs(c.local)}`] : []),
    ...(c.detalhes ? [`DESCRIPTION:${textoIcs(c.detalhes)}`] : []),
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:-PT1H',
    `DESCRIPTION:${textoIcs(c.titulo)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ]
  return linhas.map(dobrar).join('\r\n') + '\r\n'
}
