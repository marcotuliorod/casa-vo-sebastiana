// Endereço de cada negócio: agenda.mtrm.tech/<slug-do-negócio>/...
//
// O proxy.ts reconhece o slug no começo do caminho, tira-o do caminho (as páginas
// continuam em /agendar, /agendamento/..., etc.) e passa o slug adiante no
// cabeçalho CABECALHO_NEGOCIO. Sem slug, vale o negócio padrão do servidor (NEGOCIO_PADRAO_ID),
// então os endereços de hoje continuam funcionando.
//
// Este arquivo não pode importar nada do banco: o proxy roda antes de tudo.

/** Marca as requisições do painel (/admin), onde o negócio vem de lib/negocio/painel.ts. */
export const CABECALHO_PAINEL = 'x-negocio-painel'

/** Caminho pedido no painel: o layout manda quem só pode exportar para /admin/exportar. */
export const CABECALHO_CAMINHO_PAINEL = 'x-painel-caminho'

export const CABECALHO_NEGOCIO = 'x-negocio-slug'

/** Marca as páginas da própria Calmarca (lib/negocio/dominios.ts, paginaDaCalmarca). */
export const CABECALHO_CALMARCA = 'x-pagina-calmarca'

/** Páginas públicas que existem dentro do endereço de cada negócio. */
export const ROTAS_PUBLICAS = ['agendar', 'agendamento', 'historico', 'portal', 'privacidade'] as const

/** Primeiros trechos de caminho que nunca são slug de negócio. */
export const SLUGS_RESERVADOS: ReadonlySet<string> = new Set([
  ...ROTAS_PUBLICAS,
  'admin',
  // Endereço antigo do portal de quem atende (redireciona para /portal: next.config.mjs)
  'mediuns',
  'auth',
  'api',
  'painel',
  'calmarca',
  'cadastro',
  'entrar',
  'planos',
  'precos',
  'ajuda',
  'suporte',
  'termos',
  'blog',
  'www',
  'static',
  'public',
  // Pastas de public/ (arquivos servidos direto pelo endereço)
  'icones',
  'negocios',
])

const FORMATO_SLUG = /^[a-z0-9](?:[a-z0-9-]{0,48}[a-z0-9])?$/

/** Slug com formato válido e fora da lista de reservados. */
export function slugValido(slug: string): boolean {
  return FORMATO_SLUG.test(slug) && !SLUGS_RESERVADOS.has(slug)
}

/**
 * Separa o negócio do caminho: "/estudio-luz/agendar/2026-12-10" vira
 * { slug: "estudio-luz", caminho: "/agendar/2026-12-10" }.
 * Devolve null quando o caminho não começa com um slug (endereços sem negócio,
 * arquivos como /icon.png) ou quando aponta para algo que não é página pública
 * do negócio (ex.: /estudio-luz/admin), que então dá "página não encontrada".
 */
export function separarNegocio(pathname: string): { slug: string; caminho: string } | null {
  const [, primeiro = '', segundo = '', ...resto] = pathname.split('/')
  if (!slugValido(primeiro)) return null
  if (segundo && !(ROTAS_PUBLICAS as readonly string[]).includes(segundo)) return null
  const caminho = segundo ? `/${[segundo, ...resto].join('/')}` : '/'
  return { slug: primeiro, caminho }
}

/**
 * Caminho com cara de negócio que não é página pública dele ("/estudio-luz/xyz"):
 * devolve o slug, para a página "não encontrada" sair com a identidade do negócio.
 * O caminho em si nunca é repassado (o painel e a API ficam fora do negócio).
 */
export function negocioDaPaginaInexistente(pathname: string): string | null {
  if (separarNegocio(pathname)) return null
  // Arquivos da pasta public (ex.: /icones/logo.svg) seguem direto, nunca viram página
  if (/\.[a-z0-9]+$/i.test(pathname)) return null
  const [, primeiro = ''] = pathname.split('/')
  return slugValido(primeiro) ? primeiro : null
}

/** Caminho que não existe no app, usado para mostrar a página "não encontrada" do negócio. */
export const CAMINHO_INEXISTENTE = '/_pagina-inexistente'
