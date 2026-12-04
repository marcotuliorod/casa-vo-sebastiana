// Login dos donos e equipes dos negócios: fora dos buscadores, com as cores da Calmarca.
import { COR_CALMARCA, estiloDaCor } from '@/lib/negocio/cores'

export const metadata = {
  title: 'Acesso da equipe',
  robots: { index: false, follow: false },
}

export default function LayoutAuth({ children }: { children: React.ReactNode }) {
  return <div style={estiloDaCor(COR_CALMARCA)}>{children}</div>
}
