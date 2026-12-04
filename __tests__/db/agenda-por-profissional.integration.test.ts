// Agenda separada por profissional contra Postgres real: grade, bloqueios e
// "um atendimento por horário" valendo por profissional, sem mudar nada para os
// agendamentos da agenda única do negócio (como na Casa).
//
// Cria um negócio só para o teste e roda as consultas como se fossem dele (comNegocio).
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'
import { comNegocio } from '@/lib/negocio/contexto'
import { codigoPg } from '@/lib/db/errors'
import { getDiasAtivos, getSlotsDisponiveis, getDatasComSlotsDisponiveis } from '@/lib/queries/availability'
import { agendaPorProfissional, profissionaisComAgenda, profissionalAtivo } from '@/lib/negocio/agenda'
import { diaDaSemana } from '@/lib/utils/date'

const DATABASE_URL = process.env.DATABASE_URL

// Data longe no futuro e própria deste arquivo
const DATA = '2034-03-14'
const DIA = diaDaSemana(DATA)

describe.skipIf(!DATABASE_URL)('agenda por profissional — integração com Postgres real', () => {
  let client: postgres.Sql
  let db: PostgresJsDatabase<typeof schema>
  const marcador = `TESTE_AGENDA_PROF_${Date.now()}`
  let negocioId = ''
  let ana = ''
  let bia = ''
  let inativa = ''
  let clienteId = ''

  const comoNegocio = <T>(fn: () => Promise<T>) => comNegocio(negocioId, fn)

  async function erroAoInserir(valores: Partial<typeof schema.agendamentos.$inferInsert>) {
    try {
      await db.insert(schema.agendamentos).values({
        negocioId,
        clienteId,
        dataAgendada: DATA,
        horaInicio: '09:00',
        horaFim: '09:30',
        status: 'pendente',
        ...valores,
      })
      return null
    } catch (erro) {
      return codigoPg(erro) ?? 'outro'
    }
  }

  beforeAll(async () => {
    client = postgres(DATABASE_URL!)
    db = drizzle(client, { schema })

    const [negocio] = await db
      .insert(schema.negocios)
      .values({ slug: marcador.toLowerCase(), nome: `${marcador} Espaço`, agendaPorProfissional: true })
      .returning()
    negocioId = negocio.id

    const profs = await db
      .insert(schema.mediuns)
      .values([
        { negocioId, nome: 'Ana', email: 'ana@exemplo.com' },
        { negocioId, nome: 'Bia' },
        { negocioId, nome: 'Inativa', ativo: false },
      ])
      .returning()
    ;[ana, bia, inativa] = profs.map((p) => p.id)

    await db.insert(schema.gradeHorarios).values([
      // Ana atende 09:00 e 10:00; Bia só 09:00; a inativa tem grade mas não aparece
      { negocioId, mediumId: ana, diaSemana: DIA, horaInicio: '09:00', horaFim: '09:30' },
      { negocioId, mediumId: ana, diaSemana: DIA, horaInicio: '10:00', horaFim: '10:30' },
      { negocioId, mediumId: bia, diaSemana: DIA, horaInicio: '09:00', horaFim: '09:30' },
      { negocioId, mediumId: inativa, diaSemana: DIA, horaInicio: '09:00', horaFim: '09:30' },
      // Grade da agenda única do negócio (fica de lado quando a agenda é por profissional)
      { negocioId, diaSemana: DIA, horaInicio: '15:00', horaFim: '15:30' },
    ])

    const [cliente] = await db
      .insert(schema.clientes)
      .values({ negocioId, nome: `${marcador} Cliente`, telefone: '+5531911112222' })
      .returning()
    clienteId = cliente.id
  })

  afterAll(async () => {
    if (negocioId) {
      for (const tabela of [
        schema.agendamentos,
        schema.clientes,
        schema.gradeHorarios,
        schema.datasBloqueadas,
        schema.mediuns,
      ] as const) {
        await db.delete(tabela).where(eq(tabela.negocioId, negocioId))
      }
      await db.delete(schema.negocios).where(eq(schema.negocios.id, negocioId))
    }
    await client.end()
  })

  it('lê a chave da agenda e só oferece profissionais ativos com grade', async () => {
    expect(await comoNegocio(() => agendaPorProfissional())).toBe(true)
    const lista = await comoNegocio(() => profissionaisComAgenda())
    expect(lista.map((p) => p.nome)).toEqual(['Ana', 'Bia'])
    expect(await comoNegocio(() => profissionalAtivo(inativa))).toBeNull()
    expect(await comoNegocio(() => profissionalAtivo(ana))).toMatchObject({ nome: 'Ana', email: 'ana@exemplo.com' })
  })

  it('cada profissional tem a própria grade; a agenda do negócio continua separada', async () => {
    const slots = (p?: string | null) =>
      comoNegocio(() => getSlotsDisponiveis(DATA, p)).then((r) => r.slots.map((s) => s.hora_inicio))
    expect(await slots(ana)).toEqual(['09:00', '10:00'])
    expect(await slots(bia)).toEqual(['09:00'])
    expect(await slots(null)).toEqual(['15:00'])
    expect(await comoNegocio(() => getDiasAtivos(bia))).toEqual([DIA])
  })

  it('agendamento na agenda de um profissional ocupa só o horário dele', async () => {
    await db.insert(schema.agendamentos).values({
      negocioId,
      clienteId,
      mediumId: ana,
      porProfissional: true,
      dataAgendada: DATA,
      horaInicio: '10:00',
      horaFim: '10:30',
      status: 'confirmado',
    })
    const slotsAna = await comoNegocio(() => getSlotsDisponiveis(DATA, ana))
    expect(slotsAna.slots.map((s) => s.hora_inicio)).toEqual(['09:00'])
    const slotsBia = await comoNegocio(() => getSlotsDisponiveis(DATA, bia))
    expect(slotsBia.slots.map((s) => s.hora_inicio)).toEqual(['09:00'])
  })

  it('bloqueio do negócio todo vale para todos; bloqueio de um profissional, só para ele', async () => {
    await db.insert(schema.datasBloqueadas).values({
      negocioId,
      mediumId: bia,
      dataBloqueada: DATA,
      horaInicio: null,
      horaFim: null,
    })
    expect(await comoNegocio(() => getDatasComSlotsDisponiveis([DATA], bia))).toEqual([])
    expect(await comoNegocio(() => getDatasComSlotsDisponiveis([DATA], ana))).toEqual([DATA])

    await db.insert(schema.datasBloqueadas).values({ negocioId, dataBloqueada: DATA, horaInicio: '09:00', horaFim: '09:30' })
    // O mesmo horário bloqueado de novo para o negócio todo é recusado; para uma pessoa só, não
    const codigoAoBloquear = async (mediumId: string | null) => {
      try {
        await db
          .insert(schema.datasBloqueadas)
          .values({ negocioId, mediumId, dataBloqueada: DATA, horaInicio: '09:00', horaFim: '09:30' })
        return null
      } catch (erro) {
        return codigoPg(erro)
      }
    }
    expect(await codigoAoBloquear(null)).toBe('23505')
    expect(await codigoAoBloquear(ana)).toBeNull()
    expect(await codigoAoBloquear(ana)).toBe('23505')

    const slotsAna = await comoNegocio(() => getSlotsDisponiveis(DATA, ana))
    expect(slotsAna.slots).toEqual([])
  })

  it('o banco recusa dois atendimentos do mesmo profissional no mesmo horário, mas aceita de profissionais diferentes', async () => {
    const DATA2 = '2034-03-15'
    expect(await erroAoInserir({ dataAgendada: DATA2, mediumId: ana, porProfissional: true })).toBeNull()
    expect(await erroAoInserir({ dataAgendada: DATA2, mediumId: bia, porProfissional: true })).toBeNull()
    expect(await erroAoInserir({ dataAgendada: DATA2, mediumId: ana, porProfissional: true })).toBe('23P01')
  })

  it('agenda única do negócio (como na Casa): um atendimento por horário, mesmo com profissionais diferentes', async () => {
    const DATA3 = '2034-03-16'
    expect(await erroAoInserir({ dataAgendada: DATA3, mediumId: ana })).toBeNull()
    expect(await erroAoInserir({ dataAgendada: DATA3, mediumId: bia })).toBe('23P01')
    expect(await erroAoInserir({ dataAgendada: DATA3 })).toBe('23P01')
  })
})
