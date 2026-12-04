// Qual é o negócio atual, e o endereço dele (ver lib/negocio/contexto.ts).

import { headers } from 'next/headers'
import { notFound, unstable_rethrow } from 'next/navigation'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { negocios } from '@/lib/db/schema'
import { comoOperacaoGeral, emOperacaoGeral, negocioDoTrechoId, negocioPadraoId } from './contexto'
import { CABECALHO_CALMARCA, CABECALHO_NEGOCIO, CABECALHO_PAINEL } from './rotas'
import { urlDaCalmarca, urlDoNegocioPadrao } from './dominios'

const VALIDADE_MS = 60_000
const idPorSlugGuardado = new Map<string, { valor: string | null; ate: number }>()
const slugPorIdGuardado = new Map<string, { valor: string | null; ate: number }>()

async function lembrado(
  mapa: Map<string, { valor: string | null; ate: number }>,
  chave: string,
  buscar: () => Promise<string | null>
): Promise<string | null> {
  const guardado = mapa.get(chave)
  if (guardado && guardado.ate > Date.now()) return guardado.valor
  const valor = await buscar()
  mapa.set(chave, { valor, ate: Date.now() + VALIDADE_MS })
  return valor
}

/** Esquece o que foi guardado dos endereços (depois de criar ou ativar/desativar um negócio). */
export function esquecerEnderecos(): void {
  idPorSlugGuardado.clear()
  slugPorIdGuardado.clear()
}

/** Id do negócio ativo com esse slug, ou null. */
export function idDoNegocioPorSlug(slug: string): Promise<string | null> {
  return lembrado(idPorSlugGuardado, slug, () =>
    comoOperacaoGeral(async () => {
      const [linha] = await db
        .select({ id: negocios.id, ativo: negocios.ativo })
        .from(negocios)
        .where(eq(negocios.slug, slug))
        .limit(1)
      return linha?.ativo ? linha.id : null
    })
  )
}

function slugDoNegocio(negocioId: string): Promise<string | null> {
  return lembrado(slugPorIdGuardado, negocioId, () =>
    comoOperacaoGeral(async () => {
      const [linha] = await db.select({ slug: negocios.slug }).from(negocios).where(eq(negocios.id, negocioId)).limit(1)
      return linha?.slug ?? null
    })
  )
}

async function cabecalhoDaRequisicao(nome: string): Promise<string | null> {
  try {
    return (await headers()).get(nome) ?? null
  } catch (erro) {
    // Sinais internos do Next (página dinâmica, notFound, redirect) seguem adiante
    unstable_rethrow(erro)
    return null
  }
}

/** Slug do endereço da requisição em andamento; null fora de requisição ou sem slug. */
export function slugDaRequisicao(): Promise<string | null> {
  return cabecalhoDaRequisicao(CABECALHO_NEGOCIO)
}

/** true quando a página é da própria Calmarca (painel, login, termos...); o proxy.ts marca. */
export async function requisicaoDaCalmarca(): Promise<boolean> {
  return (await cabecalhoDaRequisicao(CABECALHO_CALMARCA)) === '1'
}

/** true quando a requisição é do painel (/admin); o proxy.ts marca. */
export async function requisicaoDoPainel(): Promise<boolean> {
  return (await cabecalhoDaRequisicao(CABECALHO_PAINEL)) === '1'
}

/**
 * Negócio atual: o do trecho comNegocio(), o aberto no painel, o do endereço da
 * requisição ou o padrão. Endereço de negócio que não existe (ou desativado) vira
 * "página não encontrada".
 */
export async function negocioAtual(): Promise<string> {
  const doTrecho = negocioDoTrechoId()
  if (doTrecho) return doTrecho
  if (await requisicaoDoPainel()) {
    const { negocioDoPainel } = await import('./painel')
    return negocioDoPainel()
  }
  const slug = await slugDaRequisicao()
  if (!slug) return negocioPadraoId()
  const id = await idDoNegocioPorSlug(slug)
  if (!id) notFound()
  return id
}

/** Negócio que o banco deve impor na próxima consulta; null numa operação geral. */
export async function negocioParaOBanco(): Promise<string | null> {
  return emOperacaoGeral() ? null : negocioAtual()
}

/** "/<slug>" quando a página foi aberta pelo endereço de um negócio; "" sem ele. */
export async function prefixoDoNegocio(): Promise<string> {
  const slug = await slugDaRequisicao()
  return slug ? `/${slug}` : ''
}

/** Caminho dentro do endereço do negócio da requisição (para redirect e links do servidor). */
export async function caminhoDoNegocio(caminho: string): Promise<string> {
  return `${await prefixoDoNegocio()}${caminho}`
}

/**
 * Endereço completo do negócio atual, para links em e-mails: o endereço do negócio
 * padrão (URL_NEGOCIO_PADRAO, lib/negocio/dominios.ts) para ele, ou o endereço da
 * Calmarca + "/<slug>" para os demais.
 */
export async function urlDoNegocio(): Promise<string> {
  const id = await negocioAtual()
  if (id === negocioPadraoId()) return urlDoNegocioPadrao()
  const base = urlDaCalmarca()
  const slug = await slugDoNegocio(id)
  return slug ? `${base}/${slug}` : base
}

/** Origem (https://host) do site em que o negócio atual abre. */
export async function origemDoNegocio(): Promise<string> {
  return (await negocioAtual()) === negocioPadraoId() ? urlDoNegocioPadrao() : urlDaCalmarca()
}
