// Isolamento entre negócios (SaaS) contra Postgres real: cada negócio só enxerga
// os próprios dados, mesmo quando telefone, e-mail, data e horário coincidem.
//
// Cria um segundo negócio só para o teste e roda as consultas do sistema como se
// fossem dele (comNegocio). Os dados da Casa (negócio nº 1) criados aqui têm um
// marcador próprio; outros arquivos de teste também gravam na Casa ao mesmo tempo,
// então do lado da Casa o teste confere ids, nunca contagens.
//
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq, inArray } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'
import { NEGOCIO_CASA_ID, comNegocio } from '@/lib/negocio/contexto'
import {
  getAgendamentoPorToken,
  getEstatisticas,
  getHistoricoPorEmail,
  listarAgendamentos,
} from '@/lib/queries/appointments'
import { getSlotsDisponiveis } from '@/lib/queries/availability'
import { getEvento, listarEventos } from '@/lib/queries/eventos'
import { getMediumPorToken, listarMediuns } from '@/lib/queries/mediuns'
import { listarRecados } from '@/lib/queries/recados'
import { getInfoCasa } from '@/lib/queries/casa'
import { diaDaSemana } from '@/lib/utils/date'

const DATABASE_URL = process.env.DATABASE_URL

// Data longe no futuro e própria deste arquivo, para não cruzar com outros testes
const DATA = '2033-06-14'
const TELEFONE = '+5531900000000'

describe.skipIf(!DATABASE_URL)('isolamento entre negócios — integração com Postgres real', () => {
  let client: postgres.Sql
  let db: PostgresJsDatabase<typeof schema>
  const marcador = `TESTE_ISOLAMENTO_${Date.now()}`
  const email = `${marcador.toLowerCase()}@exemplo.com`
  let outroId: string
  const daCasa = { clienteId: '', agendamentoId: '', token: '', eventoId: '', mediumId: '', mediumToken: '' }
  const doOutro = { agendamentoId: '' }

  const comoOutro = <T>(fn: () => Promise<T>) => comNegocio(outroId, fn)

  beforeAll(async () => {
    client = postgres(DATABASE_URL!)
    db = drizzle(client, { schema })

    const [outro] = await db
      .insert(schema.negocios)
      .values({ slug: marcador.toLowerCase(), nome: `${marcador} Estúdio` })
      .returning()
    outroId = outro.id

    // ── Dados da Casa (negócio nº 1) ──
    const [clienteCasa] = await db
      .insert(schema.clientes)
      .values({ negocioId: NEGOCIO_CASA_ID, nome: `${marcador} Maria Casa`, telefone: TELEFONE, email })
      .returning()
    daCasa.clienteId = clienteCasa.id
    const [agCasa] = await db
      .insert(schema.agendamentos)
      .values({
        negocioId: NEGOCIO_CASA_ID,
        clienteId: clienteCasa.id,
        dataAgendada: DATA,
        horaInicio: '10:00',
        horaFim: '10:30',
        status: 'confirmado',
      })
      .returning()
    daCasa.agendamentoId = agCasa.id
    daCasa.token = agCasa.tokenPublico
    const [eventoCasa] = await db
      .insert(schema.eventos)
      .values({ negocioId: NEGOCIO_CASA_ID, titulo: `${marcador} Gira`, dataInicio: DATA, horaInicio: '19:00', horaFim: '21:00' })
      .returning()
    daCasa.eventoId = eventoCasa.id
    const [mediumCasa] = await db
      .insert(schema.mediuns)
      .values({ negocioId: NEGOCIO_CASA_ID, nome: `${marcador} Médium Casa` })
      .returning()
    daCasa.mediumId = mediumCasa.id
    daCasa.mediumToken = mediumCasa.tokenAcesso
    await db
      .insert(schema.recados)
      .values({ negocioId: NEGOCIO_CASA_ID, titulo: `${marcador} Recado Casa`, conteudo: 'só da Casa' })

    // ── Dados do outro negócio: mesmo telefone, mesmo e-mail, mesmo dia e horário ──
    const [clienteOutro] = await db
      .insert(schema.clientes)
      .values({ negocioId: outroId, nome: `${marcador} Maria Estúdio`, telefone: TELEFONE, email })
      .returning()
    const [agOutro] = await db
      .insert(schema.agendamentos)
      .values({
        negocioId: outroId,
        clienteId: clienteOutro.id,
        dataAgendada: DATA,
        horaInicio: '10:00',
        horaFim: '10:30',
        status: 'confirmado',
      })
      .returning()
    doOutro.agendamentoId = agOutro.id
    await db.insert(schema.gradeHorarios).values([
      { negocioId: outroId, diaSemana: diaDaSemana(DATA), horaInicio: '10:00', horaFim: '10:30' },
      { negocioId: outroId, diaSemana: diaDaSemana(DATA), horaInicio: '11:00', horaFim: '11:30' },
    ])
    await db
      .insert(schema.configuracoesCasa)
      .values({ negocioId: outroId, endereco: `${marcador} Rua do Estúdio, 1` })
  })

  afterAll(async () => {
    if (outroId) {
      for (const tabela of [
        schema.agendamentos,
        schema.clientes,
        schema.gradeHorarios,
        schema.configuracoesCasa,
      ] as const) {
        await db.delete(tabela).where(eq(tabela.negocioId, outroId))
      }
      await db.delete(schema.negocios).where(eq(schema.negocios.id, outroId))
    }
    if (daCasa.agendamentoId) await db.delete(schema.agendamentos).where(eq(schema.agendamentos.id, daCasa.agendamentoId))
    if (daCasa.clienteId) await db.delete(schema.clientes).where(eq(schema.clientes.id, daCasa.clienteId))
    if (daCasa.eventoId) await db.delete(schema.eventos).where(eq(schema.eventos.id, daCasa.eventoId))
    if (daCasa.mediumId) await db.delete(schema.mediuns).where(eq(schema.mediuns.id, daCasa.mediumId))
    await db
      .delete(schema.recados)
      .where(inArray(schema.recados.titulo, [`${marcador} Recado Casa`]))
    await client.end()
  })

  it('o mesmo telefone e o mesmo horário convivem em negócios diferentes', () => {
    // As duas gravações acima passaram: a unicidade do telefone e a trava contra
    // dois agendamentos no mesmo horário valem dentro de cada negócio.
    expect(doOutro.agendamentoId).not.toBe(daCasa.agendamentoId)
  })

  it('a trava contra dois agendamentos no mesmo horário continua valendo dentro do negócio', async () => {
    const [cliente] = await db
      .select({ id: schema.clientes.id })
      .from(schema.clientes)
      .where(eq(schema.clientes.negocioId, outroId))
    await expect(
      db.insert(schema.agendamentos).values({
        negocioId: outroId,
        clienteId: cliente.id,
        dataAgendada: DATA,
        horaInicio: '10:15',
        horaFim: '10:45',
        status: 'pendente',
      })
    ).rejects.toThrow()
  })

  it('a lista de agendamentos e os números do painel mostram só os do negócio', async () => {
    const listaOutro = await comoOutro(() => listarAgendamentos({ data: DATA }))
    expect(listaOutro.map((a) => a.id)).toEqual([doOutro.agendamentoId])
    expect(listaOutro[0].clientes.nome).toBe(`${marcador} Maria Estúdio`)

    const listaCasa = await listarAgendamentos({ data: DATA })
    const idsCasa = listaCasa.map((a) => a.id)
    expect(idsCasa).toContain(daCasa.agendamentoId)
    expect(idsCasa).not.toContain(doOutro.agendamentoId)

    const busca = await comoOutro(() => listarAgendamentos({ busca: marcador }))
    expect(busca.map((a) => a.id)).toEqual([doOutro.agendamentoId])

    const numeros = await comoOutro(() => getEstatisticas())
    expect(numeros.totalClientes).toBe(1)
  })

  it('o link público de um negócio não abre no outro', async () => {
    expect(await comoOutro(() => getAgendamentoPorToken(daCasa.token))).toBeNull()
    expect((await getAgendamentoPorToken(daCasa.token))?.id).toBe(daCasa.agendamentoId)
  })

  it('"Meus agendamentos" pelo mesmo e-mail traz só o histórico do negócio', async () => {
    const historicoOutro = await comoOutro(() => getHistoricoPorEmail(email))
    expect(historicoOutro.map((a) => a.id)).toEqual([doOutro.agendamentoId])
    const historicoCasa = await getHistoricoPorEmail(email)
    expect(historicoCasa.map((a) => a.id)).toEqual([daCasa.agendamentoId])
  })

  it('a agenda livre usa a grade e os agendamentos do próprio negócio', async () => {
    const { slots } = await comoOutro(() => getSlotsDisponiveis(DATA))
    // 10:00 está ocupado no próprio negócio; 11:00 está livre
    expect(slots).toEqual([{ hora_inicio: '11:00', hora_fim: '11:30' }])
  })

  it('eventos, médiuns e recados de um negócio não aparecem no outro', async () => {
    expect((await comoOutro(() => listarEventos())).map((e) => e.id)).not.toContain(daCasa.eventoId)
    expect(await comoOutro(() => getEvento(daCasa.eventoId))).toBeNull()
    expect((await getEvento(daCasa.eventoId))?.id).toBe(daCasa.eventoId)

    expect((await comoOutro(() => listarMediuns())).map((m) => m.id)).not.toContain(daCasa.mediumId)
    expect(await comoOutro(() => getMediumPorToken(daCasa.mediumToken))).toBeNull()

    const recadosOutro = await comoOutro(() => listarRecados())
    expect(recadosOutro.map((r) => r.titulo)).not.toContain(`${marcador} Recado Casa`)
  })

  it('cada negócio tem as próprias informações (endereço, contato)', async () => {
    const infoOutro = await comoOutro(() => getInfoCasa())
    expect(infoOutro.endereco).toBe(`${marcador} Rua do Estúdio, 1`)
    const infoCasa = await getInfoCasa()
    expect(infoCasa.endereco).not.toBe(`${marcador} Rua do Estúdio, 1`)
  })
})
