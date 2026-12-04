// Imagem de compartilhamento (WhatsApp, redes sociais) de cada negócio: a enviada pelo
// painel ou, sem ela, uma gerada com o logo (se houver), o nome e a apresentação, em 1200x630.
// Negócios com imagem cadastrada como arquivo do site (ex.: a Casa) nem chegam aqui (app/layout.tsx).

import { ImageResponse } from 'next/og'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { negocios } from '@/lib/db/schema'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'
import { tomDaCor } from '@/lib/negocio/cores'

// Formatos que o gerador de imagem sabe desenhar
const TIPOS_DESENHAVEIS = new Set(['image/png', 'image/jpeg'])

export async function GET(_req: Request, { params }: { params: Promise<{ negocioId: string }> }) {
  const id = z.uuid().safeParse((await params).negocioId)
  if (!id.success) return new Response('Não encontrado', { status: 404 })

  const [n] = await comoOperacaoGeral(() =>
    db
      .select({
        nome: negocios.nome,
        descricao: negocios.descricao,
        ativo: negocios.ativo,
        logoImagem: negocios.logoImagem,
        logoTipo: negocios.logoTipo,
        corPrincipal: negocios.corPrincipal,
        compartilharImagem: negocios.compartilharImagem,
        compartilharTipo: negocios.compartilharTipo,
      })
      .from(negocios)
      .where(eq(negocios.id, id.data))
      .limit(1)
  )
  if (!n?.ativo) return new Response('Não encontrado', { status: 404 })

  if (n.compartilharImagem && n.compartilharTipo) {
    return new Response(Buffer.from(n.compartilharImagem, 'base64'), {
      headers: {
        'Content-Type': n.compartilharTipo,
        'Cache-Control': 'public, max-age=31536000, immutable',
        'X-Content-Type-Options': 'nosniff',
        'Content-Security-Policy': "default-src 'none'",
      },
    })
  }

  const logo =
    n.logoImagem && n.logoTipo && TIPOS_DESENHAVEIS.has(n.logoTipo)
      ? `data:${n.logoTipo};base64,${n.logoImagem}`
      : null
  const descricao = n.descricao?.trim() || 'Agende seu horário online'

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: `linear-gradient(180deg, ${tomDaCor(n.corPrincipal, '--brand-light')} 0%, #ffffff 100%)`,
          padding: '60px 80px',
          textAlign: 'center',
        }}
      >
        {logo ? (
          // eslint-disable-next-line @next/next/no-img-element -- desenho do next/og, não página
          <img src={logo} alt="" style={{ maxHeight: 200, maxWidth: 520, objectFit: 'contain', marginBottom: 40 }} />
        ) : null}
        <div style={{ fontSize: logo ? 64 : 84, fontWeight: 700, color: tomDaCor(n.corPrincipal, '--brand-dark'), lineHeight: 1.1 }}>{n.nome}</div>
        <div style={{ fontSize: 34, color: '#4b5563', marginTop: 24, lineHeight: 1.3, maxWidth: 1000 }}>
          {descricao.length > 120 ? `${descricao.slice(0, 117)}...` : descricao}
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=3600' },
    }
  )
}
