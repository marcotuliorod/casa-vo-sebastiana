import { RodapePublico } from '@/components/shared/RodapePublico'
import { Logo } from '@/components/shared/Logo'
import { negocioAtual } from '@/lib/negocio/atual'

export default async function AgendarLayout({ children }: { children: React.ReactNode }) {
  // Endereço de negócio que não existe: página não encontrada
  await negocioAtual()
  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-light via-background to-background">
      {/* Header */}
      <header className="pt-8 pb-4 text-center">
        <Logo size="md" href="/" />
      </header>

      {/* Conteúdo principal */}
      <main className="mx-auto max-w-lg px-4 pb-12">
        {children}
      </main>

      {/* Footer */}
      <RodapePublico />
    </div>
  )
}
