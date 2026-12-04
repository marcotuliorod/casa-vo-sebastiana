// Logo enviado pelo painel de cada negócio (ver lib/actions/identidade.ts).
// O endereço leva ?v=<versão>, que muda a cada envio: pode ficar guardado no navegador.

import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { negocios } from '@/lib/db/schema'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'

export async function GET(_req: Request, { params }: { params: Promise<{ negocioId: string }> }) {
  const id = z.uuid().safeParse((await params).negocioId)
  if (!id.success) return new Response('Não encontrado', { status: 404 })

  const [linha] = await comoOperacaoGeral(() =>
    db
      .select({ imagem: negocios.logoImagem, tipo: negocios.logoTipo })
      .from(negocios)
      .where(eq(negocios.id, id.data))
      .limit(1)
  )
  if (!linha?.imagem || !linha.tipo) return new Response('Não encontrado', { status: 404 })

  return new Response(Buffer.from(linha.imagem, 'base64'), {
    headers: {
      'Content-Type': linha.tipo,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    },
  })
}
