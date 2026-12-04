// Login dos donos e equipes dos negócios: fora dos buscadores, com as cores da Calmarca.
import { COR_CALMARCA, estiloDaCor } from '@/lib/negocio/cores'
import { ICONES_CALMARCA } from '@/lib/negocio/calmarca'

export const metadata = {
  title: 'Acesso da equipe',
  robots: { index: false, follow: false },
  icons: ICONES_CALMARCA,
}

export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return <div style={estiloDaCor(COR_CALMARCA)}>{children}</div>
}
