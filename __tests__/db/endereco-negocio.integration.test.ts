// @vitest-environment node
// Endereço de cada negócio (agenda.mtrm.tech/<slug>/...) contra Postgres real: o
// proxy passa o slug no cabeçalho, e tudo o que roda na requisição (consultas,
// informações, links dos e-mails) passa a ser daquele negócio.
//
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq, inArray } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'
import { CABECALHO_NEGOCIO } from '@/lib/negocio/rotas'
import { NEGOCIO_CASA_ID, comNegocio } from '@/lib/negocio/contexto'

const cabecalhos = vi.hoisted(() => ({ atual: new Headers() }))
vi.mock('next/headers', () => ({ headers: async () => cabecalhos.atual }))

import { caminhoDoNegocio, negocioAtual, prefixoDoNegocio, urlDoNegocio } from '@/lib/negocio/atual'
import { getInfoCasa } from '@/lib/queries/casa'
import { listarRecados } from '@/lib/queries/recados'
import { getIdentidade, negocioParaOLayout } from '@/lib/negocio/identidade-servidor'
import { IDENTIDADE_NEUTRA } from '@/lib/negocio/identidade'

const DATABASE_URL = process.env.DATABASE_URL

describe.skipIf(!DATABASE_URL)('endereço do negócio — integração com Postgres real', () => {
  let client: postgres.Sql
  let dono: PostgresJsDatabase<typeof schema>
  const marcador = `teste-endereco-${Date.now()}`
  const slugAtivo = `${marcador}-a`
  const slugInativo = `${marcador}-b`
  let ativoId: string
  const base = process.env.NEXT_PUBLIC_BASE_URL

  const abrirComo = (slug: string | null) => {
    cabecalhos.atual = new Headers(slug ? { [CABECALHO_NEGOCIO]: slug } : {})
  }

  beforeAll(async () => {
    process.env.NEXT_PUBLIC_BASE_URL = 'https://agenda.exemplo.com/'
    client = postgres(DATABASE_URL!)
    dono = drizzle(client, { schema })
    const [ativo] = await dono
      .insert(schema.negocios)
      .values([
        { slug: slugAtivo, nome: 'Estúdio Ativo', genero: 'm', descricao: 'Pilates e terapias.' },
        { slug: slugInativo, nome: 'Estúdio Desativado', ativo: false },
      ])
      .returning()
    ativoId = ativo.id
    await dono.insert(schema.configuracoesCasa).values({ negocioId: ativoId, endereco: `${marcador} Rua A, 1` })
    await dono.insert(schema.recados).values({ negocioId: ativoId, titulo: `${marcador} recado`, conteudo: 'só do estúdio' })
  })

  beforeEach(() => abrirComo(null))

  afterAll(async () => {
    if (base === undefined) delete process.env.NEXT_PUBLIC_BASE_URL
    else process.env.NEXT_PUBLIC_BASE_URL = base
    if (ativoId) {
      await dono.delete(schema.recados).where(eq(schema.recados.negocioId, ativoId))
      await dono.delete(schema.configuracoesCasa).where(eq(schema.configuracoesCasa.negocioId, ativoId))
    }
    await dono.delete(schema.negocios).where(inArray(schema.negocios.slug, [slugAtivo, slugInativo]))
    await client.end()
  })

  it('sem endereço de negócio, vale a Casa, com os links de sempre', async () => {
    expect(await negocioAtual()).toBe(NEGOCIO_CASA_ID)
    expect(await prefixoDoNegocio()).toBe('')
    expect(await caminhoDoNegocio('/agendar')).toBe('/agendar')
    expect(await urlDoNegocio()).toBe('https://agenda.exemplo.com')
  })

  it('pelo endereço do negócio, as consultas e as informações são dele', async () => {
    abrirComo(slugAtivo)
    expect(await negocioAtual()).toBe(ativoId)
    expect((await getInfoCasa()).endereco).toBe(`${marcador} Rua A, 1`)
    expect((await listarRecados()).map((r) => r.titulo)).toEqual([`${marcador} recado`])

    abrirComo(null)
    expect((await getInfoCasa()).endereco).not.toBe(`${marcador} Rua A, 1`)
    expect((await listarRecados()).map((r) => r.titulo)).not.toContain(`${marcador} recado`)
  })

  it('links e redirecionamentos ficam dentro do endereço do negócio', async () => {
    abrirComo(slugAtivo)
    expect(await prefixoDoNegocio()).toBe(`/${slugAtivo}`)
    expect(await caminhoDoNegocio('/agendamento/abc')).toBe(`/${slugAtivo}/agendamento/abc`)
    expect(await urlDoNegocio()).toBe(`https://agenda.exemplo.com/${slugAtivo}`)
  })

  it('o cron (fora de requisição) monta os links dos e-mails com o endereço de cada negócio', async () => {
    expect(await comNegocio(ativoId, () => urlDoNegocio())).toBe(`https://agenda.exemplo.com/${slugAtivo}`)
    expect(await comNegocio(NEGOCIO_CASA_ID, () => urlDoNegocio())).toBe('https://agenda.exemplo.com')
  })

  it('endereço de negócio que não existe, ou desativado, é página não encontrada', async () => {
    abrirComo(`${marcador}-nao-existe`)
    await expect(negocioAtual()).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/)
    await expect(listarRecados()).rejects.toThrow()

    abrirComo(slugInativo)
    await expect(negocioAtual()).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/)
  })

  it('nome, descrição e textos vêm do negócio aberto; a Casa segue com os dela', async () => {
    abrirComo(slugAtivo)
    const estudio = await getIdentidade()
    expect([estudio.nome, estudio.genero, estudio.descricao, estudio.logoVertical]).toEqual([
      'Estúdio Ativo',
      'm',
      'Pilates e terapias.',
      null,
    ])
    expect((await getInfoCasa()).identidade.nome).toBe('Estúdio Ativo')
    expect(await negocioParaOLayout()).toMatchObject({ prefixo: `/${slugAtivo}` })

    abrirComo(null)
    const casa = await getIdentidade()
    expect([casa.nome, casa.apelido, casa.genero, casa.servicoSensivel]).toEqual([
      'Casa de Vó Sebastiana',
      'Casa',
      'f',
      'atendimento espiritual na Umbanda',
    ])
  })

  it('endereço desconhecido: o layout mostra identidade neutra e links sem o slug', async () => {
    abrirComo(`${marcador}-nao-existe`)
    expect(await negocioParaOLayout()).toEqual({ prefixo: '', identidade: IDENTIDADE_NEUTRA, negocioId: null })
  })
})
