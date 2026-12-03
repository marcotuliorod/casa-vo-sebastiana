// Proxy (antigo middleware.ts no Next ≤15):
//   - /admin/* requer sessão Auth.js válida e email autorizado;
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
import { CABECALHO_NEGOCIO, separarNegocio } from '@/lib/negocio/rotas'

const { auth } = NextAuth(authConfig)

export default auth((req) => {
  if (!req.nextUrl.pathname.startsWith('/admin')) {
    const cabecalhos = new Headers(req.headers)
    cabecalhos.delete(CABECALHO_NEGOCIO)
    const rota = separarNegocio(req.nextUrl.pathname)
    if (!rota) return NextResponse.next({ request: { headers: cabecalhos } })

    cabecalhos.set(CABECALHO_NEGOCIO, rota.slug)
    const destino = req.nextUrl.clone()
    destino.pathname = rota.caminho
    return NextResponse.rewrite(destino, { request: { headers: cabecalhos } })
  }

  const user = req.auth?.user

  if (!user || !emailAutorizado(user.email)) {
    const loginUrl = new URL('/auth/login', req.url)
    return NextResponse.redirect(loginUrl)
  }

  return NextResponse.next()
})

export const config = {
  // Tudo, menos arquivos do próprio Next e as rotas de API (que não têm endereço de negócio)
  matcher: ['/((?!_next/static|_next/image|api/).*)'],
}
