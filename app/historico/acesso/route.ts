// Destino do link enviado por e-mail: valida o token, guarda-o num cookie
// httpOnly e redireciona para /historico — assim o token sai da barra de
// endereço e o "voltar" da página do agendamento continua funcionando.

import { NextResponse, type NextRequest } from 'next/server'
import { COOKIE_HISTORICO, verificarTokenHistorico } from '@/lib/historico/token'
import { caminhoDoNegocio, origemDoNegocio } from '@/lib/negocio/atual'

export async function GET(req: NextRequest) {
  // O cookie precisa ficar no mesmo endereço em que o histórico abre
  const base = await origemDoNegocio()
  const token = req.nextUrl.searchParams.get('t')
  const valido = verificarTokenHistorico(token)
  // Dentro do endereço do negócio de quem abriu o link (/<slug>/historico)
  const historico = await caminhoDoNegocio('/historico')

  if (!valido) {
    return NextResponse.redirect(new URL(`${historico}?link=invalido`, base))
  }

  const resposta = NextResponse.redirect(new URL(historico, base))
  resposta.cookies.set(COOKIE_HISTORICO, token!, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: historico,
    expires: new Date(valido.expiraEm),
  })
  // O token não deve ir para a página seguinte via Referer
  resposta.headers.set('Referrer-Policy', 'no-referrer')
  return resposta
}
