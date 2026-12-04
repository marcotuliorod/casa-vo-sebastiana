import type { Metadata } from 'next'
import { Inter, Playfair_Display } from 'next/font/google'
import './globals.css'
import { PrefixoNegocio } from '@/components/negocio/PrefixoNegocio'
import { negocioParaOLayout } from '@/lib/negocio/identidade-servidor'
import { IDENTIDADE_NEUTRA, referencias, tituloDoSite } from '@/lib/negocio/identidade'

// Fontes servidas pelo próprio app (next/font baixa no build) — sem requisição
// ao Google no navegador, o que também simplifica a CSP.
const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-inter', display: 'swap' })
const playfair = Playfair_Display({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-playfair', display: 'swap' })

// Título, descrição e nome no compartilhamento vêm do negócio aberto (lib/negocio/identidade).
// Ícones e imagem de compartilhamento vêm dos arquivos app/icon.png, app/apple-icon.png
// e app/opengraph-image.jpg (convenção do Next).
export async function generateMetadata(): Promise<Metadata> {
  const { identidade } = await negocioParaOLayout()
  const descricao =
    identidade.descricao ??
    (identidade === IDENTIDADE_NEUTRA ? undefined : `Agende seu horário com ${referencias(identidade).oNome}.`)
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'),
    title: {
      default: tituloDoSite(identidade),
      template: identidade === IDENTIDADE_NEUTRA ? '%s' : `%s · ${identidade.nome}`,
    },
    description: descricao,
    applicationName: identidade.nome,
    openGraph: {
      title: identidade.nome,
      description: descricao,
      type: 'website',
      locale: 'pt_BR',
      siteName: identidade.nome,
      url: '/',
    },
    twitter: { card: 'summary_large_image' },
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Links e navegação das telas mantêm o endereço do negócio (/<slug>/...)
  const { prefixo, identidade } = await negocioParaOLayout()
  return (
    <html lang="pt-BR" className={`${inter.variable} ${playfair.variable}`}>
      <body className="min-h-screen bg-background antialiased">
        <PrefixoNegocio prefixo={prefixo} identidade={identidade}>{children}</PrefixoNegocio>
      </body>
    </html>
  )
}
