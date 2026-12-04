// Ícone da aba e do celular de cada negócio: o enviado pelo painel ou, sem ele, um
// quadrado branco com o logo no meio (ver iconeDoLogo em lib/negocio/identidade-servidor.ts).
// O endereço leva ?v=<versão>, que muda a cada envio: pode ficar guardado no navegador.

import { ImageResponse } from 'next/og'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { negocios } from '@/lib/db/schema'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'

const TIPOS_DESENHAVEIS = new Set(['image/png', 'image/jpeg'])
const GUARDAR = 'public, max-age=31536000, immutable'

export async function GET(_req: Request, { params }: { params: Promise<{ negocioId: string }> }) {
  const id = z.uuid().safeParse((await params).negocioId)
  if (!id.success) return new Response('Não encontrado', { status: 404 })

  const [n] = await comoOperacaoGeral(() =>
    db
      .select({
        ativo: negocios.ativo,
        iconeImagem: negocios.iconeImagem,
        iconeTipo: negocios.iconeTipo,
        logoImagem: negocios.logoImagem,
        logoTipo: negocios.logoTipo,
      })
      .from(negocios)
      .where(eq(negocios.id, id.data))
      .limit(1)
  )
  if (!n?.ativo) return new Response('Não encontrado', { status: 404 })

  if (n.iconeImagem && n.iconeTipo) {
    return new Response(Buffer.from(n.iconeImagem, 'base64'), {
      headers: {
        'Content-Type': n.iconeTipo,
        'Cache-Control': GUARDAR,
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
      },
    })
  }

  if (!n.logoImagem || !n.logoTipo || !TIPOS_DESENHAVEIS.has(n.logoTipo)) {
    return new Response('Não encontrado', { status: 404 })
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#ffffff',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- desenho do gerador de imagens, não uma página */}
        <img
          src={`data:${n.logoTipo};base64,${n.logoImagem}`}
          alt=""
          style={{ maxWidth: '84%', maxHeight: '84%', objectFit: 'contain' }}
        />
      </div>
    ),
    { width: 512, height: 512, headers: { 'Cache-Control': GUARDAR } }
  )
}
