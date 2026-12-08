import { describe, expect, it } from 'vitest'
import { compromissoDaEquipe, compromissoDoEvento } from '@/lib/agendamento/compromisso-equipe'
import { agendaIcs } from '@/lib/agendamento/calendario'
import { linkAssinarNoGoogle, linkDaAgenda, linkWebcal } from '@/lib/agendamento/link-agenda'

const AG = {
  tokenPublico: 'tok-1',
  dataAgendada: '2026-12-10',
  horaInicio: '14:00:00',
  horaFim: '15:00:00',
  status: 'confirmado',
  online: false,
  notas: 'Primeira vez',
  nomeCliente: 'Maria Souza',
  telefoneCliente: '+5531999990000',
}
const OP = { detalhada: false, linkSala: null, endereco: 'Rua A, 1' }

describe('compromissoDaEquipe', () => {
  it('discreto por padrão: só o primeiro nome, sem telefone nem observações', () => {
    const c = compromissoDaEquipe(AG, OP)
    expect(c.titulo).toBe('Atendimento · Maria')
    expect(c.detalhes).toBeNull()
    expect(c.local).toBe('Rua A, 1')
    expect(c.uid).toBe('equipe-tok-1')
  })

  it('detalhada: nome completo, telefone e observações', () => {
    const c = compromissoDaEquipe(AG, { ...OP, detalhada: true })
    expect(c.titulo).toBe('Atendimento · Maria Souza')
    expect(c.detalhes).toContain('Telefone: +5531999990000')
    expect(c.detalhes).toContain('Observações: Primeira vez')
  })

  it('pendente avisa que ainda não foi confirmado', () => {
    const c = compromissoDaEquipe({ ...AG, status: 'pendente' }, OP)
    expect(c.titulo).toBe('A confirmar · Atendimento · Maria')
    expect(c.detalhes).toContain('Ainda não confirmado.')
  })

  it('online: a sala no lugar do endereço', () => {
    const c = compromissoDaEquipe({ ...AG, online: true }, { ...OP, linkSala: 'https://meet.google.com/x' })
    expect(c.local).toBe('https://meet.google.com/x')
    expect(c.detalhes).toContain('Atendimento online: https://meet.google.com/x')
    expect(compromissoDaEquipe({ ...AG, online: true }, OP).local).toBe('Online')
  })

  it('na agenda do negócio, diz com quem é', () => {
    expect(compromissoDaEquipe(AG, { ...OP, nomeProfissional: 'Ana Lima' }).titulo).toBe('Atendimento · Maria · com Ana')
  })
})

describe('compromissoDoEvento', () => {
  it('uma ocorrência com o número de inscrições', () => {
    const base = { eventoId: 'ev', titulo: 'Roda', data: '2026-12-12', horaInicio: '19:00', horaFim: '21:00', endereco: null }
    expect(compromissoDoEvento({ ...base, inscritos: 1 }).titulo).toBe('Roda · 1 inscrição')
    expect(compromissoDoEvento({ ...base, inscritos: 3 }).titulo).toBe('Roda · 3 inscrições')
    expect(compromissoDoEvento({ ...base, inscritos: 3 }).uid).toBe('evento-ev-2026-12-12')
  })
})

describe('agendaIcs', () => {
  it('agenda assinável: nome, fuso, atualização e um evento por compromisso', () => {
    const ics = agendaIcs('Ana · Espaço', [compromissoDaEquipe(AG, OP)], new Date('2026-12-08T12:00:00Z'))
    expect(ics).toContain('X-WR-CALNAME:Ana · Espaço')
    expect(ics).toContain('X-WR-TIMEZONE:America/Sao_Paulo')
    expect(ics).toContain('REFRESH-INTERVAL;VALUE=DURATION:PT1H')
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(ics).toContain('UID:equipe-tok-1')
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })

  it('sem compromissos continua um arquivo válido', () => {
    const ics = agendaIcs('Vazia', [])
    expect(ics).toContain('BEGIN:VCALENDAR')
    expect(ics).not.toContain('BEGIN:VEVENT')
  })
})

describe('links da agenda', () => {
  const link = linkDaAgenda('https://calmarca.com/espaco', 'a'.repeat(48))
  it('monta o endereço .ics, o webcal e o atalho do Google', () => {
    expect(link).toBe(`https://calmarca.com/espaco/portal/agenda/${'a'.repeat(48)}.ics`)
    expect(linkWebcal(link)).toBe(`webcal://calmarca.com/espaco/portal/agenda/${'a'.repeat(48)}.ics`)
    expect(linkAssinarNoGoogle(link)).toBe(
      `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(linkWebcal(link))}`
    )
  })
})
