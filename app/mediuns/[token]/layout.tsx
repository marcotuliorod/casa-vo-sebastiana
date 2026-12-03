// Portal do médium (link privado): fora dos buscadores.
import { negocioAtual } from '@/lib/negocio/atual'

export const metadata = {
  title: 'Portal do médium',
  robots: { index: false, follow: false },
}

export default async function LayoutMedium({ children }: { children: React.ReactNode }) {
  // Endereço de negócio que não existe: página não encontrada
  await negocioAtual()
  return children
}
