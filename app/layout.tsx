import type { Metadata } from 'next'
import { Inter, Playfair_Display } from 'next/font/google'
import './globals.css'
import { PrefixoNegocio } from '@/components/negocio/PrefixoNegocio'
import { negocioParaOLayout } from '@/lib/negocio/identidade-servidor'
import { IDENTIDADE_NEUTRA, referencias, tituloDoSite } from '@/lib/negocio/identidade'
import { iconesDoNegocio } from '@/lib/negocio/calmarca'
import { estiloDaCor } from '@/lib/negocio/cores'
import { negocioPadraoId } from '@/lib/negocio/contexto'
import { urlDaCalmarca, urlDoNegocioPadrao } from '@/lib/negocio/dominios'
import { Analise } from '@/components/analise/Analise'
import { areaDaAnalise, chaveValida, regiaoDoPostHog } from '@/lib/analise/config'

// Fontes servidas pelo próprio app (next/font baixa no build) — sem requisição
// ao Google no navegador, o que também simplifica a CSP.
const inter = Inter({ subsets: ['latin'], weight: ['400', '500', '600', '700'], variable: '--font-inter', display: 'swap' })
const playfair = Playfair_Display({ subsets: ['latin'], weight: ['400', '600', '700'], variable: '--font-playfair', display: 'swap' })

// Título, descrição, ícone e imagem de compartilhamento (WhatsApp, redes) vêm do negócio
// aberto (lib/negocio/identidade). Sem ícone próprio, vale o da Calmarca; sem imagem de
// compartilhamento própria, uma gerada com o logo e o nome (app/api/compartilhar).
export async function generateMetadata(): Promise<Metadata> {
  const { identidade, negocioId } = await negocioParaOLayout()
  const imagem = identidade.imagemCompartilhar
    ? { url: identidade.imagemCompartilhar, alt: identidade.imagemCompartilharAlt ?? identidade.nome }
    : negocioId === null
      ? undefined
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
    // O negócio padrão abre no endereço dele (URL_NEGOCIO_PADRAO); o resto, no da Calmarca
    metadataBase: new URL(negocioId === negocioPadraoId() ? urlDoNegocioPadrao() : urlDaCalmarca()),
    title: {
      default: tituloDoSite(identidade),
      // Páginas da Calmarca: "Termos de uso · Calmarca"; do negócio: "Agendar · <nome>"
      template: `%s · ${identidade.nome}`,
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
    icons: iconesDoNegocio(identidade.icone),
  }
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Links e navegação das telas mantêm o endereço do negócio (/<slug>/...)
  const { prefixo, identidade, negocioId } = await negocioParaOLayout()
  // Estatísticas de uso (lib/analise/config.ts): lidas em tempo de execução, sem novo build
  const chave = chaveValida(process.env.POSTHOG_KEY)
  const area = areaDaAnalise(negocioId, negocioPadraoId())
  return (
    <html lang="pt-BR" className={`${inter.variable} ${playfair.variable}`}>
      {/* Cor principal do negócio aberto; sem ela, a da Calmarca (app/globals.css) */}
      <body className="min-h-screen bg-background antialiased" style={estiloDaCor(identidade.corPrincipal)}>
        <PrefixoNegocio prefixo={prefixo} identidade={identidade}>{children}</PrefixoNegocio>
        {chave && area !== 'desligada' ? (
          <Analise
            chave={chave}
            regiao={regiaoDoPostHog(process.env.POSTHOG_REGIAO)}
            area={area}
            negocio={prefixo ? prefixo.slice(1) : null}
          />
        ) : null}
      </body>
    </html>
  )
}
