// @vitest-environment node
// Tela de identidade do negócio (/admin/negocio) contra Postgres real: o dono altera
// nome, textos, termos e logo só do próprio negócio, e as páginas passam a usá-los.
//
// Requer DATABASE_URL apontando para um Postgres já migrado (`npm run db:migrate`).

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import postgres from 'postgres'
import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js'
import { eq } from 'drizzle-orm'
import * as schema from '@/lib/db/schema'
import { NEGOCIO_CASA_ID, comNegocio } from '@/lib/negocio/contexto'

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }))
vi.mock('next/headers', () => ({ headers: async () => new Headers() }))
vi.mock('@/lib/auth/admin', () => ({ verificarAdmin: vi.fn(async () => null) }))

import {
  enviarIcone,
  enviarImagemCompartilhar,
  enviarLogo,
  removerIcone,
  removerImagemCompartilhar,
  removerLogo,
  salvarIdentidade,
} from '@/lib/actions/identidade'
import { identidadeDoNegocio } from '@/lib/negocio/identidade-servidor'
import { TERMOS_PADRAO } from '@/lib/negocio/identidade'
import { IDENTIDADE_CASA, TERMOS_CASA } from '../fixtures/casa'
import { GET as logoGET } from '@/app/api/logo/[negocioId]/route'
import { GET as compartilharGET } from '@/app/api/compartilhar/[negocioId]/route'
import { GET as iconeGET } from '@/app/api/icone/[negocioId]/route'

const DATABASE_URL = process.env.DATABASE_URL

// PNG de 1x1 pixel
const PNG = Uint8Array.from(
  Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
    'base64'
  )
)

function formulario(campos: Record<string, string>): FormData {
  const f = new FormData()
  for (const [k, v] of Object.entries(campos)) f.set(k, v)
  return f
}

describe.skipIf(!DATABASE_URL)('identidade do negócio — integração com Postgres real', () => {
  let client: postgres.Sql
  let dono: PostgresJsDatabase<typeof schema>
  const marca = Date.now()
  const negocioId = '55555555-5555-4555-8555-' + String(marca).slice(-12).padStart(12, '0')

  beforeAll(async () => {
    client = postgres(DATABASE_URL!, { max: 1 })
    dono = drizzle(client, { schema })
    await dono.insert(schema.negocios).values({ id: negocioId, slug: `identidade-${marca}`, nome: 'Estúdio Antigo' })
  })

  afterAll(async () => {
    await dono.delete(schema.negocios).where(eq(schema.negocios.id, negocioId))
    await client.end()
  })

  it('negócio sem termos usa profissional e cliente; a Casa continua com médium e consulente', async () => {
    expect((await identidadeDoNegocio(negocioId)).termos).toEqual(TERMOS_PADRAO)
    expect((await identidadeDoNegocio(NEGOCIO_CASA_ID)).termos).toEqual(TERMOS_CASA)
  })

  it('salva nome, textos e termos (em minúsculas) só do negócio aberto', async () => {
    const casaAntes = await identidadeDoNegocio(NEGOCIO_CASA_ID)
    const resultado = await comNegocio(negocioId, () =>
      salvarIdentidade(
        null,
        formulario({
          nome: 'Estúdio Luz',
          apelido: 'Estúdio',
          genero: 'm',
          descricao: 'Terapias para o corpo e a mente.',
          segmento: 'Bem-estar',
          titulo_site: '',
          servico_sensivel: '',
          despedida: 'Até breve!',
          termo_profissional: 'Terapeuta',
          termo_profissionais: 'terapeutas',
          termo_cliente: 'paciente',
          termo_clientes: 'pacientes',
        })
      )
    )
    expect(resultado).toEqual({ ok: true })

    const [linha] = await dono.select().from(schema.negocios).where(eq(schema.negocios.id, negocioId))
    expect(linha).toMatchObject({
      nome: 'Estúdio Luz',
      apelido: 'Estúdio',
      genero: 'm',
      tituloSite: null,
      termoProfissional: 'terapeuta',
      termoClientes: 'pacientes',
    })
    expect(await identidadeDoNegocio(NEGOCIO_CASA_ID)).toEqual(casaAntes)
  })

  it('recusa nome vazio e artigo inválido, apontando o campo', async () => {
    expect(await comNegocio(negocioId, () => salvarIdentidade(null, formulario({ nome: ' ', genero: 'm' })))).toMatchObject({
      campo: 'nome',
    })
    expect(await comNegocio(negocioId, () => salvarIdentidade(null, formulario({ nome: 'Ok', genero: 'x' })))).toMatchObject({
      campo: 'genero',
    })
  })

  it('cor principal: salva normalizada, recusa formato errado e cor clara demais', async () => {
    const salvar = (cor: string) =>
      comNegocio(negocioId, () => salvarIdentidade(null, formulario({ nome: 'Estúdio Cor', genero: 'm', cor_principal: cor })))
    expect(await salvar('2d69aa')).toEqual({ ok: true })
    const [linha] = await dono.select({ cor: schema.negocios.corPrincipal }).from(schema.negocios).where(eq(schema.negocios.id, negocioId))
    expect(linha.cor).toBe('#2D69AA')
    expect(await salvar('azul')).toMatchObject({ campo: 'cor_principal' })
    expect(await salvar('#A7C7E7')).toMatchObject({ campo: 'cor_principal', erro: expect.stringContaining('muito clara') })
    expect(await salvar('')).toEqual({ ok: true })
    const [vazia] = await dono.select({ cor: schema.negocios.corPrincipal }).from(schema.negocios).where(eq(schema.negocios.id, negocioId))
    expect(vazia.cor).toBeNull()
  })

  it('a Casa mantém o Azul Sereno como cor principal', async () => {
    const [casa] = await dono.select({ cor: schema.negocios.corPrincipal }).from(schema.negocios).where(eq(schema.negocios.id, NEGOCIO_CASA_ID))
    expect(casa.cor).toBe('#2D69AA')
  })

  it('logo: aceita PNG, serve pelo endereço próprio e pode ser tirado', async () => {
    const f = new FormData()
    f.set('logo', new File([PNG], 'logo.png', { type: 'image/png' }))
    expect(await comNegocio(negocioId, () => enviarLogo(null, f))).toEqual({ ok: true })

    const identidade = await identidadeDoNegocio(negocioId)
    expect(identidade.logoHorizontal).toMatch(new RegExp(`^/api/logo/${negocioId}\\?v=\\d+$`))

    const resposta = await logoGET(new Request('http://x'), { params: Promise.resolve({ negocioId }) })
    expect(resposta.status).toBe(200)
    expect(resposta.headers.get('content-type')).toBe('image/png')
    expect(new Uint8Array(await resposta.arrayBuffer())).toEqual(PNG)

    await comNegocio(negocioId, () => removerLogo())
    expect((await identidadeDoNegocio(negocioId)).logoHorizontal).toBeNull()
    const depois = await logoGET(new Request('http://x'), { params: Promise.resolve({ negocioId }) })
    expect(depois.status).toBe(404)
  })

  it('imagem de compartilhamento: gerada com o nome (e o logo), só para negócio ativo', async () => {
    const f = new FormData()
    f.set('logo', new File([PNG], 'logo.png', { type: 'image/png' }))
    await comNegocio(negocioId, () => enviarLogo(null, f))
    const resposta = await compartilharGET(new Request('http://x'), { params: Promise.resolve({ negocioId }) })
    expect(resposta.status).toBe(200)
    expect(resposta.headers.get('content-type')).toBe('image/png')
    expect((await resposta.arrayBuffer()).byteLength).toBeGreaterThan(1000)

    await dono.update(schema.negocios).set({ ativo: false }).where(eq(schema.negocios.id, negocioId))
    const desligado = await compartilharGET(new Request('http://x'), { params: Promise.resolve({ negocioId }) })
    expect(desligado.status).toBe(404)
    await dono.update(schema.negocios).set({ ativo: true }).where(eq(schema.negocios.id, negocioId))
  })

  it('ícone: sai do logo enquanto não há um próprio; o próprio é servido como enviado e pode ser tirado', async () => {
    const f = new FormData()
    f.set('logo', new File([PNG], 'logo.png', { type: 'image/png' }))
    await comNegocio(negocioId, () => enviarLogo(null, f))
    const params = { params: Promise.resolve({ negocioId }) }

    expect((await identidadeDoNegocio(negocioId)).icone).toMatch(new RegExp(`^/api/icone/${negocioId}\\?v=\\d+$`))
    const gerado = await iconeGET(new Request('http://x'), params)
    expect(gerado.status).toBe(200)
    expect(gerado.headers.get('content-type')).toBe('image/png')
    expect((await gerado.arrayBuffer()).byteLength).toBeGreaterThan(PNG.byteLength)

    const i = new FormData()
    i.set('icone', new File([PNG], 'icone.png', { type: 'image/png' }))
    expect(await comNegocio(negocioId, () => enviarIcone(null, i))).toEqual({ ok: true })
    const proprio = await iconeGET(new Request('http://x'), { params: Promise.resolve({ negocioId }) })
    expect(new Uint8Array(await proprio.arrayBuffer())).toEqual(PNG)

    await comNegocio(negocioId, () => removerIcone())
    await comNegocio(negocioId, () => removerLogo())
    expect((await identidadeDoNegocio(negocioId)).icone).toBeNull()
    expect((await iconeGET(new Request('http://x'), { params: Promise.resolve({ negocioId }) })).status).toBe(404)
  })

  it('imagem de compartilhamento enviada: servida no lugar da gerada e pode ser tirada', async () => {
    const f = new FormData()
    f.set('compartilhar', new File([PNG], 'foto.png', { type: 'image/png' }))
    expect(await comNegocio(negocioId, () => enviarImagemCompartilhar(null, f))).toEqual({ ok: true })
    const identidade = await identidadeDoNegocio(negocioId)
    expect(identidade.imagemCompartilhar).toMatch(new RegExp(`^/api/compartilhar/${negocioId}\\?v=\\d+$`))
    const resposta = await compartilharGET(new Request('http://x'), { params: Promise.resolve({ negocioId }) })
    expect(new Uint8Array(await resposta.arrayBuffer())).toEqual(PNG)

    await comNegocio(negocioId, () => removerImagemCompartilhar())
    expect((await identidadeDoNegocio(negocioId)).imagemCompartilhar).toBeNull()
  })

  it('a Casa tem ícone e imagem de compartilhamento próprios, cadastrados como dados', async () => {
    const casa = await identidadeDoNegocio(NEGOCIO_CASA_ID)
    expect(casa.icone).toBe('/negocios/casa-vo-sebastiana/icone-180.png')
    expect(casa.imagemCompartilhar).toBe('/negocios/casa-vo-sebastiana/compartilhar.jpg')
    expect(casa.imagemCompartilharAlt).toMatch(/vela acesa/)
    expect(casa.despedidaProfissional).toBe('Que a energia guie seu trabalho!')
    expect(casa).toEqual(IDENTIDADE_CASA)
  })

  it('logo: recusa arquivo que não é imagem, mesmo com nome .png', async () => {
    const f = new FormData()
    f.set('logo', new File(['<svg onload="alert(1)"></svg>'], 'logo.png', { type: 'image/png' }))
    expect(await comNegocio(negocioId, () => enviarLogo(null, f))).toEqual({ erro: 'Use uma imagem PNG, JPG ou WebP.' })
  })

  it('logo: recusa arquivo grande demais', async () => {
    const grande = new Uint8Array(301 * 1024)
    grande.set(PNG)
    const f = new FormData()
    f.set('logo', new File([grande], 'logo.png', { type: 'image/png' }))
    const resultado = await comNegocio(negocioId, () => enviarLogo(null, f))
    expect(resultado?.erro).toMatch(/300 KB/)
  })
})
