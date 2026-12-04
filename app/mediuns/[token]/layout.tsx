// Portal do médium (link privado): fora dos buscadores.
import { negocioAtual } from '@/lib/negocio/atual'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'

export async function generateMetadata() {
  const { termos } = await getIdentidade()
  return {
    title: termos.profissional === 'médium' ? 'Portal do médium' : 'Portal de quem atende',
    robots: { index: false, follow: false },
  }
}

export default async function LayoutMedium({ children }: { children: React.ReactNode }) {
  // Endereço de negócio que não existe: página não encontrada
  await negocioAtual()
  return children
}
