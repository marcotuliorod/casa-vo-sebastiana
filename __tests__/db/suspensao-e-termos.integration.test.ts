// @vitest-environment node
// Suspensão por atraso na mensalidade e aceite dos termos, contra Postgres real:
// quem está suspenso, o que o dono enxerga e o registro do aceite com versão e data.
//
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq, inArray } from 'drizzle-orm'
import { addDays, format, parseISO } from 'date-fns'
import * as schema from '@/lib/db/schema'
import { NEGOCIO_CASA_ID } from '@/lib/negocio/contexto'
import { hojeBr } from '@/lib/utils/date'

vi.mock('@/lib/auth/config', () => ({ auth: async () => null }))

import { negociosDoMembro } from '@/lib/negocio/membros'
import { negocioSuspenso } from '@/lib/negocio/suspensao-servidor'
import { aceiteDaVersaoAtual, registrarAceite } from '@/lib/termos/aceite'
import { VERSAO_TERMOS } from '@/lib/termos/versao'

const DATABASE_URL = process.env.DATABASE_URL

describe.skipIf(!DATABASE_URL)('suspensão e aceite dos termos — integração com Postgres real', () => {
  let client: postgres.Sql
  let dono: PostgresJsDatabase<typeof schema>
  const marca = Date.now()
  const fim = String(marca).slice(-12).padStart(12, '0')
  const suspensoId = '8b8b8b8b-8b8b-4b8b-8b8b-' + fim
  const atrasadoId = '9c9c9c9c-9c9c-4c9c-8c9c-' + fim
  const emDiaId = 'adadadad-adad-4dad-8dad-' + fim
  const emailDona = `dona-suspensa-${marca}@teste.com`
  const diasAtras = (n: number) => format(addDays(parseISO(hojeBr()), -n), 'yyyy-MM-dd')

  beforeAll(async () => {
    client = postgres(DATABASE_URL!, { max: 1 })
    dono = drizzle(client, { schema })
    await dono.insert(schema.negocios).values([
      { id: suspensoId, slug: `suspenso-${marca}`, nome: 'A Estúdio Suspenso' },
      { id: atrasadoId, slug: `atrasado-${marca}`, nome: 'B Estúdio Atrasado' },
      { id: emDiaId, slug: `emdia-${marca}`, nome: 'C Estúdio Em Dia' },
    ])
    const base = { plano: 'solo', valorCentavos: 4990 }
    await dono.insert(schema.assinaturas).values([
      // 16 dias de atraso: suspenso; 15 dias: ainda não
      { ...base, negocioId: suspensoId, situacao: 'atrasada', atrasadaDesde: diasAtras(16) },
      { ...base, negocioId: atrasadoId, situacao: 'atrasada', atrasadaDesde: diasAtras(15) },
      { ...base, negocioId: emDiaId, situacao: 'ativa' },
    ])
    await dono.insert(schema.membrosNegocio).values(
      [suspensoId, atrasadoId, emDiaId].map((negocioId) => ({ negocioId, email: emailDona }))
    )
  })

  afterAll(async () => {
    await dono.delete(schema.negocios).where(inArray(schema.negocios.id, [suspensoId, atrasadoId, emDiaId]))
    await dono.delete(schema.aceitesTermos).where(eq(schema.aceitesTermos.email, emailDona))
    await client.end()
  })

  it('com mais de 15 dias de atraso o negócio fica suspenso; com 15, ainda não', async () => {
    expect(await negocioSuspenso(suspensoId)).toBe(true)
    expect(await negocioSuspenso(atrasadoId)).toBe(false)
    expect(await negocioSuspenso(emDiaId)).toBe(false)
  })

  it('o dono vê a situação da cobrança de cada negócio', async () => {
    const lista = await negociosDoMembro(emailDona)
    const porId = Object.fromEntries(lista.map((n) => [n.id, n.cobranca.tipo]))
    expect(porId).toEqual({ [suspensoId]: 'suspensa', [atrasadoId]: 'atrasada', [emDiaId]: 'em-dia' })
  })

  it('o pagamento confirmado tira a suspensão na hora', async () => {
    await dono
      .update(schema.assinaturas)
      .set({ situacao: 'ativa', atrasadaDesde: null })
      .where(eq(schema.assinaturas.negocioId, suspensoId))
    expect(await negocioSuspenso(suspensoId)).toBe(false)
  })

  it('o negócio principal do site nunca é suspenso', async () => {
    await dono
      .insert(schema.assinaturas)
      .values({ negocioId: NEGOCIO_CASA_ID, plano: 'solo', valorCentavos: 4990, situacao: 'atrasada', atrasadaDesde: diasAtras(60) })
      .onConflictDoNothing()
    try {
      expect(await negocioSuspenso(NEGOCIO_CASA_ID)).toBe(false)
    } finally {
      await dono.delete(schema.assinaturas).where(eq(schema.assinaturas.negocioId, NEGOCIO_CASA_ID))
    }
  })

  it('guarda o aceite dos termos com a versão e a data, uma vez por versão', async () => {
    expect(await aceiteDaVersaoAtual(emailDona)).toBeNull()
    await registrarAceite(emailDona.toUpperCase())
    const primeiro = await aceiteDaVersaoAtual(emailDona)
    expect(primeiro).not.toBeNull()
    expect(Math.abs(primeiro!.getTime() - Date.now())).toBeLessThan(60_000)

    // Aceitar de novo a mesma versão mantém a data do primeiro aceite
    await registrarAceite(emailDona)
    const linhas = await dono.select().from(schema.aceitesTermos).where(eq(schema.aceitesTermos.email, emailDona))
    expect(linhas).toHaveLength(1)
    expect(linhas[0]).toMatchObject({ versao: VERSAO_TERMOS })
    expect(linhas[0].aceitoEm.getTime()).toBe(primeiro!.getTime())
  })

  it('aceite de outra versão não vale para a atual', async () => {
    const outro = `outra-${marca}@teste.com`
    await dono.insert(schema.aceitesTermos).values({ email: outro, versao: '0.0-antiga' })
    try {
      expect(await aceiteDaVersaoAtual(outro)).toBeNull()
    } finally {
      await dono.delete(schema.aceitesTermos).where(eq(schema.aceitesTermos.email, outro))
    }
  })

  it('os negócios não enxergam os aceites (fora da barreira por negócio)', async () => {
    const lidos = await client.begin(async (tx) => {
      await tx`select set_config('role', 'app_negocio', true), set_config('app.negocio_id', ${emDiaId}, true)`
      return tx`select count(*)::int as n from aceites_termos`
    })
    expect(lidos[0].n).toBe(0)
  })
})
