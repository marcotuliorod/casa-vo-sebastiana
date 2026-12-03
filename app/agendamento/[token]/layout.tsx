// Páginas do agendamento (acesso pelo link do e-mail): mostram nome e telefone,
// então nunca devem ir para buscadores.
import { negocioAtual } from '@/lib/negocio/atual'

export const metadata = {
  title: 'Seu agendamento',
  robots: { index: false, follow: false },
}

export default async function LayoutAgendamento({ children }: { children: React.ReactNode }) {
  // Endereço de negócio que não existe: página não encontrada
  await negocioAtual()
  return children
}
