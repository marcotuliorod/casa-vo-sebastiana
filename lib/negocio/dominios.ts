// Dois endereços no mesmo servidor:
//   - o da Calmarca (NEXT_PUBLIC_BASE_URL, ex.: https://calmarca.com): página de
//     apresentação na raiz, login, painel, termos e as páginas de cada negócio
//     (calmarca.com/<slug>/...);
//   - o do negócio padrão (URL_NEGOCIO_PADRAO, ex.: https://agenda.mtrm.tech): a
//     Casa continua abrindo na raiz, como sempre.
//
// Os endereços antigos continuam funcionando: no endereço do negócio padrão, o que é
// da Calmarca (painel, login, termos, apresentação e páginas de outros negócios) é
// levado para o endereço da Calmarca; no endereço da Calmarca, as páginas do negócio
// padrão sem slug (/agendar, /privacidade...) são levadas para o endereço dele.
// "www." do endereço da Calmarca vai para o endereço sem "www.".
//
// Sem URL_NEGOCIO_PADRAO (ou com o mesmo endereço da Calmarca), nada muda: tudo
// funciona como antes, num endereço só. Este arquivo não pode importar nada do banco:
// o proxy.ts roda antes de tudo.

import { ROTAS_PUBLICAS, negocioDaPaginaInexistente, separarNegocio } from './rotas'

export type DecisaoDominio =
  | { tipo: 'seguir' }
  | { tipo: 'reescrever'; caminho: string }
  | { tipo: 'redirecionar'; url: string; status: 307 | 308 }

/** Trechos do endereço da Calmarca que o endereço do negócio padrão leva para lá. */
const DA_CALMARCA = new Set(['admin', 'auth', 'calmarca', 'suporte', 'termos'])

const PUBLICAS: ReadonlySet<string> = new Set(ROTAS_PUBLICAS)

function origem(url: string | undefined): URL | null {
  if (!url?.trim()) return null
  try {
    return new URL(url.trim())
  } catch {
    return null
  }
}

export interface Dominios {
  calmarca: URL
  padrao: URL
}

/** Os dois endereços, quando estão configurados e são diferentes; senão null. */
export function dominiosConfigurados(env: Record<string, string | undefined> = process.env): Dominios | null {
  const calmarca = origem(env.NEXT_PUBLIC_BASE_URL)
  const padrao = origem(env.URL_NEGOCIO_PADRAO)
  if (!calmarca || !padrao || calmarca.host === padrao.host) return null
  return { calmarca, padrao }
}

/** Endereço do site do negócio padrão: URL_NEGOCIO_PADRAO, ou o da Calmarca sem ele. */
export function urlDoNegocioPadrao(env: Record<string, string | undefined> = process.env): string {
  const base = env.URL_NEGOCIO_PADRAO?.trim() || env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'
  return base.replace(/\/+$/, '')
}

/** Endereço da Calmarca (NEXT_PUBLIC_BASE_URL), sem barra no fim. */
export function urlDaCalmarca(env: Record<string, string | undefined> = process.env): string {
  return (env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '')
}

function para(base: URL, caminho: string, busca: string): string {
  return `${base.origin}${caminho}${busca}`
}

/**
 * O que fazer com uma requisição, pelo endereço (host) em que ela chegou.
 * Só GET e HEAD mudam de endereço: um envio de formulário de uma página aberta
 * antes da mudança continua sendo atendido onde chegou.
 */
export function decidirDominio(
  host: string | null,
  caminho: string,
  busca: string,
  metodo: string,
  dominios: Dominios | null
): DecisaoDominio {
  if (!dominios || !host) return { tipo: 'seguir' }
  const nome = host.toLowerCase().replace(/:\d+$/, '')
  const { calmarca, padrao } = dominios
  const leitura = metodo === 'GET' || metodo === 'HEAD'
  const primeiro = caminho.split('/')[1] ?? ''

  if (nome === `www.${calmarca.hostname}`) {
    return leitura ? { tipo: 'redirecionar', url: para(calmarca, caminho, busca), status: 308 } : { tipo: 'seguir' }
  }

  if (nome === calmarca.hostname) {
    if (caminho === '/') return { tipo: 'reescrever', caminho: '/calmarca' }
    // A página da Calmarca tem um endereço só: a raiz
    if (leitura && primeiro === 'calmarca') {
      const resto = caminho.slice('/calmarca'.length) || '/'
      return { tipo: 'redirecionar', url: para(calmarca, resto, busca), status: 308 }
    }
    // Páginas do negócio padrão sem slug: no endereço dele
    if (leitura && PUBLICAS.has(primeiro)) {
      return { tipo: 'redirecionar', url: para(padrao, caminho, busca), status: 307 }
    }
    return { tipo: 'seguir' }
  }

  if (nome === padrao.hostname && leitura) {
    if (primeiro === 'calmarca') {
      const resto = caminho.slice('/calmarca'.length) || '/'
      return { tipo: 'redirecionar', url: para(calmarca, resto, busca), status: 307 }
    }
    // Painel, login, termos e páginas de outros negócios: no endereço da Calmarca
    if (DA_CALMARCA.has(primeiro) || separarNegocio(caminho) || negocioDaPaginaInexistente(caminho)) {
      return { tipo: 'redirecionar', url: para(calmarca, caminho, busca), status: 307 }
    }
  }

  return { tipo: 'seguir' }
}

/**
 * A requisição abre uma página da própria Calmarca, e não de um negócio: painel,
 * login, termos, apresentação ou qualquer caminho sem nome de negócio no endereço da
 * Calmarca (inclusive "página não encontrada"). O layout geral usa então a marca da
 * Calmarca, e não a do negócio padrão. Páginas com nome de negócio não passam por
 * aqui (o proxy decide antes).
 */
export function paginaDaCalmarca(host: string | null, caminho: string, dominios: Dominios | null): boolean {
  const primeiro = caminho.split('/')[1] ?? ''
  if (DA_CALMARCA.has(primeiro)) return true
  if (!dominios || !host || PUBLICAS.has(primeiro)) return false
  const nome = host.toLowerCase().replace(/:\d+$/, '')
  return nome === dominios.calmarca.hostname || nome === `www.${dominios.calmarca.hostname}`
}
