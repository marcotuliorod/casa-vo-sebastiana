// Link de assinatura da agenda contra Postgres real: cada código abre só a agenda
// certa, no negócio certo, e o profissional vê só os próprios atendimentos.
//
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'
import { comNegocio } from '@/lib/negocio/contexto'
import { codigoAgendaDoNegocio, compromissosDaAgenda, donoDaAgenda } from '@/lib/queries/agenda-assinada'
import { INFO_CASA_VAZIA } from '@/lib/queries/casa'

const DATABASE_URL = process.env.DATABASE_URL
const HOJE = '2034-03-01'

describe.skipIf(!DATABASE_URL)('agenda assinada — integração com Postgres real', () => {
  let client: postgres.Sql
  let db: PostgresJsDatabase<typeof schema>
  const marcador = `teste-agenda-${Date.now()}`
  const ids = { a: '', b: '', ana: '', bia: '' }
  const codigos = { a: '', b: '', ana: '', bia: '' }

  beforeAll(async () => {
    client = postgres(DATABASE_URL!)
    db = drizzle(client, { schema })
    const [a] = await db.insert(schema.negocios).values({ slug: `${marcador}-a`, nome: 'Negócio A' }).returning()
    const [b] = await db.insert(schema.negocios).values({ slug: `${marcador}-b`, nome: 'Negócio B' }).returning()
    ids.a = a.id
    ids.b = b.id
    codigos.a = a.tokenAgenda
    codigos.b = b.tokenAgenda

    const [ana] = await db
      .insert(schema.mediuns)
      .values({ negocioId: a.id, nome: 'Ana Lima', linkSala: 'https://meet.google.com/ana' })
      .returning()
    const [bia] = await db.insert(schema.mediuns).values({ negocioId: a.id, nome: 'Bia Rocha' }).returning()
    ids.ana = ana.id
    ids.bia = bia.id
    codigos.ana = ana.tokenAgenda
    codigos.bia = bia.tokenAgenda

    const [cliente] = await db
      .insert(schema.clientes)
      .values({ negocioId: a.id, nome: 'Maria Souza', telefone: '+5531900000001', email: `${marcador}@exemplo.com` })
      .returning()
    await db.insert(schema.agendamentos).values([
      { negocioId: a.id, clienteId: cliente.id, mediumId: ana.id, dataAgendada: '2034-03-05', horaInicio: '10:00', horaFim: '11:00', status: 'confirmado', online: true },
      { negocioId: a.id, clienteId: cliente.id, mediumId: bia.id, dataAgendada: '2034-03-06', horaInicio: '10:00', horaFim: '11:00', status: 'pendente' },
      { negocioId: a.id, clienteId: cliente.id, mediumId: ana.id, dataAgendada: '2034-03-07', horaInicio: '10:00', horaFim: '11:00', status: 'cancelado' },
    ])
  })

  afterAll(async () => {
    for (const id of [ids.a, ids.b].filter(Boolean)) {
      await db.delete(schema.agendamentos).where(eq(schema.agendamentos.negocioId, id))
      await db.delete(schema.clientes).where(eq(schema.clientes.negocioId, id))
      await db.delete(schema.mediuns).where(eq(schema.mediuns.negocioId, id))
      await db.delete(schema.negocios).where(eq(schema.negocios.id, id))
    }
    await client.end()
  })

  it('os códigos são gerados sozinhos, longos e diferentes entre si', () => {
    const todos = Object.values(codigos)
    for (const c of todos) expect(c).toMatch(/^[a-f0-9]{48}$/)
    expect(new Set(todos).size).toBe(todos.length)
  })

  it('cada código abre a agenda certa, só no próprio negócio', async () => {
    expect(await comNegocio(ids.a, () => donoDaAgenda(codigos.a))).toEqual({ tipo: 'negocio' })
    expect(await comNegocio(ids.a, () => donoDaAgenda(codigos.ana))).toEqual({ tipo: 'profissional', id: ids.ana, nome: 'Ana Lima' })
    expect(await comNegocio(ids.a, () => codigoAgendaDoNegocio())).toBe(codigos.a)
    // Código de outro negócio, ou de profissional de outro negócio, não abre nada
    expect(await comNegocio(ids.b, () => donoDaAgenda(codigos.a))).toBeNull()
    expect(await comNegocio(ids.b, () => donoDaAgenda(codigos.ana))).toBeNull()
    expect(await comNegocio(ids.a, () => donoDaAgenda('f'.repeat(48)))).toBeNull()
  })

  it('profissional vê só os próprios atendimentos ativos; o negócio vê todos', async () => {
    const info = { ...INFO_CASA_VAZIA, endereco: 'Rua A, 1' }
    const daAna = await comNegocio(ids.a, () =>
      compromissosDaAgenda({ tipo: 'profissional', id: ids.ana, nome: 'Ana Lima' }, info, HOJE)
    )
    expect(daAna).toHaveLength(1)
    expect(daAna[0]).toMatchObject({ titulo: 'Atendimento · Maria', local: 'https://meet.google.com/ana' })

    const doNegocio = await comNegocio(ids.a, () => compromissosDaAgenda({ tipo: 'negocio' }, info, HOJE))
    expect(doNegocio.map((c) => c.titulo)).toEqual([
      'Atendimento · Maria · com Ana',
      'A confirmar · Atendimento · Maria · com Bia',
    ])
  })

  it('profissional desativado perde o link', async () => {
    await db.update(schema.mediuns).set({ ativo: false }).where(eq(schema.mediuns.id, ids.bia))
    expect(await comNegocio(ids.a, () => donoDaAgenda(codigos.bia))).toBeNull()
  })
})
