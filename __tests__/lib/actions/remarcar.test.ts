import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('next/navigation', () => ({ redirect: vi.fn() }))
// Agenda única do negócio (como na Casa); a agenda por profissional tem testes próprios
vi.mock('@/lib/negocio/agenda', () => ({
  agendaPorProfissional: vi.fn(async () => false),
  profissionalAtivo: vi.fn(async () => null),
}))
vi.mock('@/lib/db', () => ({
  db: { update: vi.fn(), query: { agendamentos: { findFirst: vi.fn() } } },
}))
vi.mock('@/lib/queries/availability', () => ({ getSlotsDisponiveis: vi.fn() }))
vi.mock('@/lib/queries/casa', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/lib/queries/casa')>()
  return { ...real, getInfoCasa: vi.fn(async () => real.INFO_CASA_VAZIA) }
})
vi.mock('@/lib/email/envio', () => ({ enviarEmailComFila: vi.fn(async () => {}) }))
vi.mock('@/lib/negocio/avisos', () => ({ emailsDeAviso: vi.fn(async () => ['casa@exemplo.com']) }))
// Agenda no ar (sem suspensão por atraso), salvo nos testes que dizem o contrário
vi.mock('@/lib/negocio/suspensao-servidor', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/negocio/suspensao-servidor')>()),
  agendaSuspensa: vi.fn(async () => false),
}))
vi.mock('@/lib/negocio/atual', () => ({
  urlDoNegocio: vi.fn(async () => 'https://agenda.exemplo'),
  caminhoDoNegocio: vi.fn(async (c: string) => c),
}))

import { redirect } from 'next/navigation'
import { db } from '@/lib/db'
import { getSlotsDisponiveis } from '@/lib/queries/availability'
import { enviarEmailComFila } from '@/lib/email/envio'
import { remarcarAgendamento } from '@/lib/actions/remarcar'
import { MENSAGEM_LIMITE, zerarLimites } from '@/lib/rate-limit'
import { agendaSuspensa, MENSAGEM_AGENDA_SUSPENSA } from '@/lib/negocio/suspensao-servidor'

type MockDb = {
  update: ReturnType<typeof vi.fn>
  query: { agendamentos: { findFirst: ReturnType<typeof vi.fn> } }
}
const mockDb = db as unknown as MockDb

const agendamento = {
  id: 'ag-1',
  status: 'confirmado',
  dataAgendada: '2025-04-03',
  horaInicio: '09:00:00',
  horaFim: '10:00:00',
  eventoId: null as string | null,
  porProfissional: false,
  mediumId: null as string | null,
  medium: null as { email: string | null } | null,
  tokenPublico: 'tok-abc',
  cliente: { nome: 'Maria', telefone: '+5511999999999', email: 'maria@exemplo.com' },
}

const NOVO = { data: '2025-04-05', hora_inicio: '14:00', hora_fim: '15:00' }

let valoresGravados: unknown
function mkUpdate({ linhas = [{ id: 'ag-1' }], erro }: { linhas?: unknown[]; erro?: unknown } = {}) {
  mockDb.update.mockReturnValue({
    set: vi.fn((v: unknown) => {
      valoresGravados = v
      return {
        where: vi.fn(() => ({
          returning: vi.fn(() => (erro ? Promise.reject(erro) : Promise.resolve(linhas))),
        })),
      }
    }),
  })
}

beforeEach(() => {
  vi.clearAllMocks()
  zerarLimites()
  valoresGravados = undefined
  // "Hoje" é 01/04/2025 às 08:00 (horário de Brasília)
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2025-04-01T08:00:00-03:00'))
  mockDb.query.agendamentos.findFirst.mockResolvedValue(agendamento)
  vi.mocked(getSlotsDisponiveis).mockResolvedValue({ slots: [{ hora_inicio: '14:00', hora_fim: '15:00' }] })
  mkUpdate()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('remarcarAgendamento', () => {
  it('com a agenda suspensa por atraso na mensalidade, não remarca', async () => {
    vi.mocked(agendaSuspensa).mockResolvedValueOnce(true)
    expect(await remarcarAgendamento('tok-abc', NOVO)).toEqual({ erro: MENSAGEM_AGENDA_SUSPENSA })
    expect(mockDb.update).not.toHaveBeenCalled()
  })

  it('muda data e horário, refaz o lembrete, avisa cliente e negócio e volta à página do agendamento', async () => {
    await remarcarAgendamento('tok-abc', NOVO)

    expect(valoresGravados).toEqual({
      dataAgendada: '2025-04-05',
      horaInicio: '14:00',
      horaFim: '15:00',
      lembreteEnviado: false,
    })
    const envios = vi.mocked(enviarEmailComFila).mock.calls.map(([e]) => e)
    expect(envios).toHaveLength(2)
    expect(envios[0]).toMatchObject({ para: ['maria@exemplo.com'], evento: 'alteracao', tipo: 'alteracao' })
    expect(envios[0].email.texto).toContain('Você remarcou seu agendamento')
    expect(envios[1]).toMatchObject({ para: ['casa@exemplo.com'], evento: null, tipo: 'admin' })
    expect(envios[1].email.assunto).toContain('Remarcação: Maria')
    expect(redirect).toHaveBeenCalledWith('/agendamento/tok-abc?remarcado=1')
  })

  it('recusa horário que não está livre', async () => {
    vi.mocked(getSlotsDisponiveis).mockResolvedValue({ slots: [] })
    const r = await remarcarAgendamento('tok-abc', NOVO)
    expect(r.erro).toMatch(/não está mais disponível/)
    expect(mockDb.update).not.toHaveBeenCalled()
  })

  it('recusa data que já passou', async () => {
    const r = await remarcarAgendamento('tok-abc', { ...NOVO, data: '2025-03-30' })
    expect(r.erro).toMatch(/já passou/)
    expect(mockDb.update).not.toHaveBeenCalled()
  })

  it('recusa o mesmo horário que já tem', async () => {
    const r = await remarcarAgendamento('tok-abc', { data: '2025-04-03', hora_inicio: '09:00', hora_fim: '10:00' })
    expect(r.erro).toMatch(/já é o horário/)
  })

  it.each([
    ['cancelado', {}, /cancelado/],
    ['realizado', {}, /já aconteceu/],
    ['confirmado', { eventoId: 'ev-1' }, /evento/],
    ['confirmado', { dataAgendada: '2025-04-01', horaInicio: '07:30:00' }, /já passou/],
  ])('não remarca agendamento %s %o', async (status, extra, mensagem) => {
    mockDb.query.agendamentos.findFirst.mockResolvedValue({ ...agendamento, status, ...extra })
    const r = await remarcarAgendamento('tok-abc', NOVO)
    expect(r.erro).toMatch(mensagem)
    expect(mockDb.update).not.toHaveBeenCalled()
    expect(enviarEmailComFila).not.toHaveBeenCalled()
  })

  it('agendamento inexistente', async () => {
    mockDb.query.agendamentos.findFirst.mockResolvedValue(undefined)
    expect(await remarcarAgendamento('x', NOVO)).toEqual({ erro: 'Agendamento não encontrado.' })
  })

  it('horário ocupado no mesmo instante (constraint do banco)', async () => {
    mkUpdate({ erro: Object.assign(new Error('conflito'), { cause: { code: '23P01' } }) })
    const r = await remarcarAgendamento('tok-abc', NOVO)
    expect(r.erro).toMatch(/acabou de ser preenchido/)
    expect(enviarEmailComFila).not.toHaveBeenCalled()
  })

  it('cancelado pelo negócio no meio do caminho: não grava nem avisa', async () => {
    mkUpdate({ linhas: [] })
    const r = await remarcarAgendamento('tok-abc', NOVO)
    expect(r.erro).toMatch(/não pode mais ser remarcado/)
    expect(enviarEmailComFila).not.toHaveBeenCalled()
  })

  it('agenda por profissional: procura horário na agenda de quem atende e avisa essa pessoa', async () => {
    mockDb.query.agendamentos.findFirst.mockResolvedValue({
      ...agendamento,
      porProfissional: true,
      mediumId: 'prof-1',
      medium: { email: 'ana@exemplo.com' },
    })
    await remarcarAgendamento('tok-abc', NOVO)
    expect(getSlotsDisponiveis).toHaveBeenCalledWith('2025-04-05', 'prof-1')
    const aviso = vi.mocked(enviarEmailComFila).mock.calls[1][0]
    expect(aviso.para).toEqual(['casa@exemplo.com', 'ana@exemplo.com'])
  })

  it('agenda única do negócio: procura horário na agenda do negócio', async () => {
    await remarcarAgendamento('tok-abc', NOVO)
    expect(getSlotsDisponiveis).toHaveBeenCalledWith('2025-04-05', null)
  })

  it('limita a 3 remarcações por agendamento por dia', async () => {
    for (let i = 0; i < 3; i++) await remarcarAgendamento('tok-abc', NOVO)
    expect(await remarcarAgendamento('tok-abc', NOVO)).toEqual({ erro: MENSAGEM_LIMITE })
  })
})
