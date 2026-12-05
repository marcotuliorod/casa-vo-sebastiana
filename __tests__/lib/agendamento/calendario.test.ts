import { describe, expect, it } from 'vitest'
import { arquivoIcs, linkGoogleAgenda, type CompromissoAgenda } from '@/lib/agendamento/calendario'

const base: CompromissoAgenda = {
  titulo: 'Atendimento no Espaço Respiro',
  data: '2026-12-07',
  inicio: '09:00:00',
  fim: '10:00',
  local: 'Rua Exemplo, 100; sala 3',
  detalhes: 'Ver, remarcar ou cancelar: https://calmarca.com/espaco-respiro/agendamento/abc',
  uid: 'abc',
}

describe('linkGoogleAgenda', () => {
  it('converte o horário de Brasília para UTC e preenche título e local', () => {
    const url = new URL(linkGoogleAgenda(base))
    expect(url.hostname).toBe('calendar.google.com')
    expect(url.searchParams.get('dates')).toBe('20261207T120000Z/20261207T130000Z')
    expect(url.searchParams.get('text')).toBe('Atendimento no Espaço Respiro')
    expect(url.searchParams.get('location')).toBe('Rua Exemplo, 100; sala 3')
  })

  it('não manda local nem detalhes vazios', () => {
    const url = new URL(linkGoogleAgenda({ ...base, local: null, detalhes: null }))
    expect(url.searchParams.has('location')).toBe(false)
    expect(url.searchParams.has('details')).toBe(false)
  })
})

describe('arquivoIcs', () => {
  const ics = arquivoIcs(base, new Date('2026-12-04T15:00:00Z'))

  it('tem um evento com início, fim e lembrete', () => {
    expect(ics).toContain('BEGIN:VEVENT')
    expect(ics).toContain('DTSTART:20261207T120000Z')
    expect(ics).toContain('DTEND:20261207T130000Z')
    expect(ics).toContain('UID:abc@calmarca.com')
    expect(ics).toContain('TRIGGER:-PT1H')
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true)
  })

  it('escapa vírgula e ponto e vírgula do texto', () => {
    expect(ics).toContain('LOCATION:Rua Exemplo\\, 100\\; sala 3')
  })

  it('quebra linhas longas em até 75 bytes, sem partir acentos', () => {
    const longo = arquivoIcs({ ...base, detalhes: 'ção '.repeat(60) }, new Date('2026-12-01T12:00:00Z'))
    const enc = new TextEncoder()
    for (const linha of longo.split('\r\n')) {
      expect(enc.encode(linha).length).toBeLessThanOrEqual(75)
      expect(linha).not.toContain('\uFFFD')
    }
    // Desdobrar devolve o texto original
    expect(longo.replace(/\r\n /g, '')).toContain('ção '.repeat(10))
  })
})
