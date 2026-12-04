// Login dos donos e equipes dos negócios: é da Calmarca (nome, cores e ícone), seja
// qual for o endereço. Fora dos buscadores.
import type { Metadata } from 'next'
import { PrefixoNegocio } from '@/components/negocio/PrefixoNegocio'
import { COR_CALMARCA, estiloDaCor } from '@/lib/negocio/cores'
import { ICONES_CALMARCA, IMAGEM_COMPARTILHAR_CALMARCA, NOME_CALMARCA } from '@/lib/negocio/calmarca'
import { IDENTIDADE_NEUTRA } from '@/lib/negocio/identidade'

export const metadata: Metadata = {
  title: { absolute: `Acesso · ${NOME_CALMARCA}` },
  description: undefined,
  applicationName: NOME_CALMARCA,
  robots: { index: false, follow: false },
  icons: ICONES_CALMARCA,
  openGraph: { title: NOME_CALMARCA, siteName: NOME_CALMARCA, images: [IMAGEM_COMPARTILHAR_CALMARCA] },
}

export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return (
    <PrefixoNegocio prefixo="" identidade={IDENTIDADE_NEUTRA}>
      <div style={estiloDaCor(COR_CALMARCA)}>{children}</div>
    </PrefixoNegocio>
  )
}
