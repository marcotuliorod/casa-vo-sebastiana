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
import { NextResponse } from 'next/server'
import { authConfig } from '@/lib/auth/config.edge'
import { emailAutorizado } from '@/lib/auth/emails'
import { CABECALHO_CAMINHO_PAINEL, CABECALHO_NEGOCIO, CABECALHO_PAINEL, separarNegocio } from '@/lib/negocio/rotas'

const { auth } = NextAuth(authConfig)

export default auth((req) => {
  const cabecalhos = new Headers(req.headers)
  cabecalhos.delete(CABECALHO_NEGOCIO)
  cabecalhos.delete(CABECALHO_PAINEL)
  cabecalhos.delete(CABECALHO_CAMINHO_PAINEL)

  if (!req.nextUrl.pathname.startsWith('/admin')) {
    const rota = separarNegocio(req.nextUrl.pathname)
    if (!rota) return NextResponse.next({ request: { headers: cabecalhos } })

    cabecalhos.set(CABECALHO_NEGOCIO, rota.slug)
    const destino = req.nextUrl.clone()
    destino.pathname = rota.caminho
    return NextResponse.rewrite(destino, { request: { headers: cabecalhos } })
  }

  const user = req.auth?.user

  // Plataforma (allowlist) ou dono de algum negócio (marcado no login). O painel
  // confere de novo no banco qual negócio essa pessoa pode abrir (lib/negocio/painel.ts).
  if (!user || !(emailAutorizado(user.email) || user.membro === true)) {
    const loginUrl = new URL('/auth/login', req.url)
    return NextResponse.redirect(loginUrl)
  }

  cabecalhos.set(CABECALHO_PAINEL, '1')
  cabecalhos.set(CABECALHO_CAMINHO_PAINEL, req.nextUrl.pathname)
  return NextResponse.next({ request: { headers: cabecalhos } })
})

export const config = {
  // Tudo, menos arquivos do próprio Next e as rotas de API (que não têm endereço de negócio)
  matcher: ['/((?!_next/static|_next/image|api/).*)'],
}
