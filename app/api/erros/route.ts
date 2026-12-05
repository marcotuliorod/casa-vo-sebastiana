// Erros que acontecem no navegador (telas de erro do site, app/error.tsx e
// app/global-error.tsx): entram na tela Saúde do sistema como os do servidor.
// Sem dado pessoal: a mensagem é mascarada e o endereço vai sem códigos de acesso.

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { registrarErro } from '@/lib/erros/registro'
import { LIMITES, consumirLimite, ipDaRequisicao } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

const schema = z.object({
  mensagem: z.string().max(2000),
  pilha: z.string().max(8000).nullish(),
  pagina: z.string().max(500).nullish(),
  /** Código que o Next dá aos erros do servidor: esses já foram registrados lá */
  codigo: z.string().max(100).nullish(),
})

export async function POST(req: NextRequest) {
  if (Number(req.headers.get('content-length') ?? 0) > 12_000) return new NextResponse(null, { status: 413 })
  // Só aceita pedidos do próprio site (o navegador manda Origin num fetch POST)
  const origem = req.headers.get('origin')
  if (origem && origem !== req.nextUrl.origin && !origem.endsWith(`//${req.headers.get('host')}`)) {
    return new NextResponse(null, { status: 403 })
  }
  const texto = await req.text().catch(() => '')
  if (texto.length > 12_000) return new NextResponse(null, { status: 413 })
  let dados: z.infer<typeof schema>
  try {
    dados = schema.parse(JSON.parse(texto))
  } catch {
    return new NextResponse(null, { status: 400 })
  }
  if (!consumirLimite(`erro-navegador:${await ipDaRequisicao()}`, LIMITES.erroNavegadorPorIp)) {
    return new NextResponse(null, { status: 429 })
  }
  if (!dados.codigo) {
    await registrarErro({ origem: 'navegador', mensagem: dados.mensagem, pilha: dados.pilha, pagina: dados.pagina })
  }
  return new NextResponse(null, { status: 204 })
}
