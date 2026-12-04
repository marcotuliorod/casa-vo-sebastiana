import type { Metadata } from 'next'
import { Inter, Playfair_Display } from 'next/font/google'
import './globals.css'
import { PrefixoNegocio } from '@/components/negocio/PrefixoNegocio'
import { negocioParaOLayout } from '@/lib/negocio/identidade-servidor'
import { IDENTIDADE_NEUTRA, referencias, tituloDoSite } from '@/lib/negocio/identidade'
import { NEGOCIO_CASA_ID } from '@/lib/negocio/contexto'
import { estiloDaCor } from '@/lib/negocio/cores'

// Fontes servidas pelo próprio app (next/font baixa no build) — sem requisição
// ao Google no navegador, o que também simplifica a CSP.
const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-inter', display: 'swap' })
const playfair = Playfair_Display({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-playfair', display: 'swap' })

// Título, descrição e nome no compartilhamento vêm do negócio aberto (lib/negocio/identidade).
// Ícones vêm de app/icon.png e app/apple-icon.png (convenção do Next). A imagem de
// compartilhamento (WhatsApp, redes) é a ilustração da Casa para a Casa e, para os
// demais negócios, uma imagem gerada com o logo e o nome (app/api/compartilhar).
export async function generateMetadata(): Promise<Metadata> {
  const { identidade, negocioId } = await negocioParaOLayout()
  const imagem =
    negocioId === null
      ? undefined
      : negocioId === NEGOCIO_CASA_ID
        ? {
            url: '/compartilhar-casa.jpg',
            width: 1200,
            height: 630,
            alt: 'Casa de Vó Sebastiana: ilustração de uma senhora segurando uma vela acesa, com o nome da Casa.',
          }
        : {
            // A versão do logo no endereço faz as redes buscarem a imagem nova depois de uma troca
            url: `/api/compartilhar/${negocioId}${identidade.logoHorizontal?.match(/\?v=\d+/)?.[0] ?? ''}`,
            width: 1200,
            height: 630,
            alt: identidade.nome,
          }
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
      images: imagem ? [imagem] : undefined,
    },
    twitter: { card: 'summary_large_image' },
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Links e navegação das telas mantêm o endereço do negócio (/<slug>/...)
  const { prefixo, identidade } = await negocioParaOLayout()
  return (
    <html lang="pt-BR" className={`${inter.variable} ${playfair.variable}`}>
      {/* Cor principal do negócio aberto; sem ela, a da Calmarca (app/globals.css) */}
      <body className="min-h-screen bg-background antialiased" style={estiloDaCor(identidade.corPrincipal)}>
        <PrefixoNegocio prefixo={prefixo} identidade={identidade}>{children}</PrefixoNegocio>
      </body>
    </html>
  )
}
