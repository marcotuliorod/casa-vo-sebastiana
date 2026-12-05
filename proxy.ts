// Proxy (antigo middleware.ts no Next ≤15):
//   - /admin/* requer sessão Auth.js válida, de quem é da plataforma ou dono de um
//     negócio; essas requisições levam CABECALHO_PAINEL (negócio do painel);
//   - /<slug-do-negócio>/... abre as páginas públicas daquele negócio
//     (ver lib/negocio/rotas.ts): o slug sai do caminho e segue no cabeçalho
//     CABECALHO_NEGOCIO. Esse cabeçalho só vale vindo daqui; o que chegar de fora
//     é descartado.
//
// Importa só a config edge-safe (lib/auth/config.edge.ts) — SEM adapter, para
// não puxar o driver `postgres` (Node/TCP) para o bundle do Edge Runtime.
// Sessão é JWT: o middleware só valida a assinatura do cookie. A allowlist é
// checada de novo aqui (defesa em profundidade: cobre o caso de ADMIN_EMAILS
// mudar depois do token já emitido).

import NextAuth from 'next-auth'
import { NextResponse, type NextFetchEvent, type NextRequest } from 'next/server'
import { authConfig } from '@/lib/auth/config.edge'
import { emailAutorizado } from '@/lib/auth/emails'
import {
  CABECALHO_CALMARCA,
  CABECALHO_CAMINHO_PAINEL,
  CABECALHO_NEGOCIO,
  CABECALHO_PAINEL,
  CAMINHO_INEXISTENTE,
  negocioDaPaginaInexistente,
  separarNegocio,
} from '@/lib/negocio/rotas'
import { decidirDominio, dominiosConfigurados, paginaDaCalmarca } from '@/lib/negocio/dominios'

const { auth } = NextAuth(authConfig)

/** Cabeçalhos da requisição sem os que só o proxy pode pôr. */
function cabecalhosLimpos(req: NextRequest): Headers {
  const cabecalhos = new Headers(req.headers)
  cabecalhos.delete(CABECALHO_NEGOCIO)
  cabecalhos.delete(CABECALHO_PAINEL)
  cabecalhos.delete(CABECALHO_CAMINHO_PAINEL)
  cabecalhos.delete(CABECALHO_CALMARCA)
  return cabecalhos
}

/** Host em que a requisição chegou (o Traefik repassa o original em x-forwarded-host). */
function hostDa(req: NextRequest): string | null {
  return req.headers.get('x-forwarded-host') ?? req.headers.get('host')
}

/** Cabeçalhos limpos, com a marca da Calmarca quando a página é dela (layout geral). */
function cabecalhosDaPagina(req: NextRequest, caminho: string): Headers {
  const cabecalhos = cabecalhosLimpos(req)
  if (paginaDaCalmarca(hostDa(req), caminho, dominiosConfigurados())) cabecalhos.set(CABECALHO_CALMARCA, '1')
  return cabecalhos
}

// Só o painel passa pelo auth(): o wrapper troca a origem de req.nextUrl pela de
// AUTH_URL, e um rewrite feito a partir dela sairia para a internet (o Next trata
// origem diferente como endereço externo), perdendo o negócio do endereço.
const proxyDoPainel = auth((req) => {
  const user = req.auth?.user

  // Plataforma (allowlist) ou dono de algum negócio (marcado no login). O painel
  // confere de novo no banco qual negócio essa pessoa pode abrir (lib/negocio/painel.ts).
  if (!user || !(emailAutorizado(user.email) || user.membro === true)) {
    const loginUrl = new URL('/auth/login', req.url)
    return NextResponse.redirect(loginUrl)
  }

  const cabecalhos = cabecalhosLimpos(req)
  cabecalhos.set(CABECALHO_CALMARCA, '1')
  cabecalhos.set(CABECALHO_PAINEL, '1')
  cabecalhos.set(CABECALHO_CAMINHO_PAINEL, req.nextUrl.pathname)
  return NextResponse.next({ request: { headers: cabecalhos } })
})

/** Rewrite para outro caminho do próprio servidor (mesma origem da requisição). */
function reescrever(req: NextRequest, caminho: string, cabecalhos: Headers): NextResponse {
  const destino = req.nextUrl.clone()
  destino.pathname = caminho
  return NextResponse.rewrite(destino, { request: { headers: cabecalhos } })
}

export default function proxy(req: NextRequest, ev: NextFetchEvent) {
  const caminho = req.nextUrl.pathname

  // Endereço da Calmarca x endereço do negócio padrão (lib/negocio/dominios.ts)
  const decisao = decidirDominio(
    hostDa(req),
    caminho,
    req.nextUrl.search,
    req.method,
    dominiosConfigurados()
  )
  if (decisao.tipo === 'redirecionar') return NextResponse.redirect(decisao.url, decisao.status)
  if (decisao.tipo === 'reescrever') return reescrever(req, decisao.caminho, cabecalhosDaPagina(req, decisao.caminho))

  // O tipo do auth() é o de rota de API; no proxy ele só repassa o segundo argumento
  if (caminho.startsWith('/admin')) return proxyDoPainel(req, ev as unknown as Parameters<typeof proxyDoPainel>[1])

  const rota = separarNegocio(caminho)
  if (!rota) {
    // "/estudio-luz/xyz": a página não existe, mas o aviso sai com a cara do negócio
    const slug = negocioDaPaginaInexistente(caminho)
    if (slug) {
      const cabecalhos = cabecalhosLimpos(req)
      cabecalhos.set(CABECALHO_NEGOCIO, slug)
      return reescrever(req, CAMINHO_INEXISTENTE, cabecalhos)
    }
    return NextResponse.next({ request: { headers: cabecalhosDaPagina(req, caminho) } })
  }

  const cabecalhos = cabecalhosLimpos(req)
  cabecalhos.set(CABECALHO_NEGOCIO, rota.slug)
  return reescrever(req, rota.caminho, cabecalhos)
}

export const config = {
  // Tudo, menos arquivos do próprio Next e as rotas de API (que não têm endereço de negócio)
  matcher: ['/((?!_next/static|_next/image|api/).*)'],
}
