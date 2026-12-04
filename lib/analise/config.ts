// Estatísticas de uso e mapa de cliques com o PostHog (servidores na Europa).
// Proposta aprovada pelo Marco em 04/12/2026. Regras de privacidade:
// - Negócio padrão (a Casa): nada é carregado.
// - Páginas dos negócios (agendamento dos clientes): só as etapas da marcação, sem
//   gravação de tela, sem cliques automáticos, sem cookies e sem dado pessoal.
// - Páginas da Calmarca (calmarca.com, painel, login, termos): sem aceite, só visitas,
//   sem cookies; com aceite no aviso de cookies, cliques, mapa de calor e gravação de
//   tela com todos os textos e campos cobertos.
// Sem a chave (POSTHOG_KEY no servidor), nada é carregado e o aviso não aparece.

export type AreaDaAnalise = 'calmarca' | 'negocio' | 'desligada'
export type Consentimento = 'aceito' | 'recusado' | null

/** Servidores do PostHog na Europa (a política de privacidade diz que os dados ficam lá). */
export const POSTHOG_HOST = 'https://eu.i.posthog.com'
export const CHAVE_CONSENTIMENTO = 'calmarca-cookies'

/** Onde a página está: define o que pode ser medido nela. */
export function areaDaAnalise(negocioId: string | null, negocioPadraoId: string): AreaDaAnalise {
  if (negocioId === null) return 'calmarca'
  if (negocioId === negocioPadraoId) return 'desligada'
  return 'negocio'
}

/** A chave do projeto no PostHog, só se tiver o formato certo (phc_...). */
export function chaveValida(chave: string | undefined | null): string | null {
  const limpa = chave?.trim()
  return limpa && /^phc_[A-Za-z0-9]+$/.test(limpa) ? limpa : null
}

// Trechos de endereço que podem dar acesso a algo (links de agendamento, do portal,
// do histórico) ou identificar um registro: troca por ":id" antes de enviar.
const TRECHO_SENSIVEL = /^(?=.*\d)[A-Za-z0-9_-]{16,}$/

/**
 * Tira do endereço tudo o que pode ser dado pessoal ou chave de acesso: a busca (?...),
 * o fragmento (#...) e trechos longos com números (tokens, ids).
 */
export function limparEndereco(endereco: unknown): unknown {
  if (typeof endereco !== 'string' || endereco === '') return endereco
  let url: URL
  try {
    url = new URL(endereco)
  } catch {
    // Só o caminho (ex.: $pathname)
    const caminho = endereco.split(/[?#]/)[0]
    return caminho
      .split('/')
      .map((trecho) => (TRECHO_SENSIVEL.test(trecho) ? ':id' : trecho))
      .join('/')
  }
  const caminho = url.pathname
    .split('/')
    .map((trecho) => (TRECHO_SENSIVEL.test(trecho) ? ':id' : trecho))
    .join('/')
  return `${url.origin}${caminho}`
}

/** Propriedades de endereço que o PostHog anexa a cada evento. */
const PROPRIEDADES_DE_ENDERECO = [
  '$current_url',
  '$pathname',
  '$referrer',
  '$initial_current_url',
  '$initial_pathname',
  '$initial_referrer',
  '$prev_pageview_pathname',
  '$prev_pageview_url',
  '$session_entry_url',
  '$session_entry_pathname',
  '$session_entry_referrer',
]

type EventoComPropriedades = {
  event?: string
  properties?: Record<string, unknown>
  $set?: Record<string, unknown>
  $set_once?: Record<string, unknown>
}

/** Login (links de acesso por e-mail): nada dessas páginas sai do navegador. */
function ehPaginaDeLogin(endereco: unknown): boolean {
  if (typeof endereco !== 'string') return false
  try {
    return new URL(endereco, 'https://calmarca.com').pathname.startsWith('/auth')
  } catch {
    return false
  }
}

/** Limpa os endereços de um evento antes de ele sair do navegador (ou descarta o evento). */
export function limparEvento<T extends EventoComPropriedades>(evento: T | null): T | null {
  if (!evento) return evento
  const props = evento.properties
  if (props && ehPaginaDeLogin(props.$current_url ?? props.$pathname)) return null
  for (const grupo of [props, evento.$set, evento.$set_once]) {
    if (!grupo) continue
    for (const chave of PROPRIEDADES_DE_ENDERECO) {
      if (chave in grupo) grupo[chave] = limparEndereco(grupo[chave])
    }
  }
  if (!props) return evento
  // Mapa de calor: os pontos vêm agrupados pelo endereço completo da página
  const calor = props.$heatmap_data
  if (calor && typeof calor === 'object') {
    props.$heatmap_data = Object.fromEntries(
      Object.entries(calor as Record<string, unknown>).map(([url, pontos]) => [limparEndereco(url), pontos]),
    )
  }
  // Gravação de tela: o início de cada trecho registra o endereço da página
  const quadros = props.$snapshot_data
  if (Array.isArray(quadros)) {
    for (const quadro of quadros) {
      const dados = (quadro as { data?: { href?: unknown } } | null)?.data
      if (dados && typeof dados === 'object' && 'href' in dados) dados.href = limparEndereco(dados.href)
    }
  }
  return evento
}

/** Seletor que cobre todo texto da tela nas gravações. */
export const COBRIR_TODO_TEXTO = '*'

/** Links que levam telefone ou e-mail no endereço (WhatsApp, ligar, escrever): somem da gravação. */
export const BLOQUEAR_NA_GRAVACAO = 'a[href^="https://wa.me"], a[href^="tel:"], a[href^="mailto:"]'

/** Opções do PostHog para cada área e escolha no aviso de cookies. */
export function opcoesDoPostHog(area: Exclude<AreaDaAnalise, 'desligada'>, consentimento: Consentimento) {
  const completa = area === 'calmarca' && consentimento === 'aceito'
  return {
    api_host: POSTHOG_HOST,
    defaults: '2026-01-30' as const,
    // Sem aceite: nada guardado no navegador (nem cookie, nem localStorage)
    persistence: completa ? ('localStorage+cookie' as const) : ('memory' as const),
    person_profiles: 'identified_only' as const,
    // Páginas dos negócios: só os eventos que o código manda (etapas da marcação).
    // 'history_change' conta também as trocas de página sem recarregar (links do painel).
    capture_pageview: area === 'calmarca' ? ('history_change' as const) : false,
    capture_pageleave: area === 'calmarca',
    autocapture: completa,
    capture_heatmaps: completa,
    capture_dead_clicks: completa,
    rageclick: completa,
    disable_session_recording: !completa,
    // Nada que o painel do PostHog possa ligar sozinho: desempenho, erros, pesquisas,
    // tours e conversas mandam endereços e dados que não passam pela limpeza acima
    capture_performance: false,
    capture_exceptions: false,
    disable_surveys: !completa,
    disable_product_tours: true,
    disable_conversations: true,
    advanced_disable_flags: !completa,
    // Cliques registrados sem o texto dos botões e sem atributos dos elementos
    mask_all_text: true,
    mask_all_element_attributes: true,
    mask_personal_data_properties: true,
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: COBRIR_TODO_TEXTO,
      blockSelector: BLOQUEAR_NA_GRAVACAO,
      recordHeaders: false,
      recordBody: false,
    },
    enable_recording_console_log: false,
    save_referrer: area === 'calmarca',
    before_send: limparEvento,
  }
}
