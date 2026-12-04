import { RodapePublico } from '@/components/shared/RodapePublico'
import { Logo } from '@/components/shared/Logo'
import { negocioAtual } from '@/lib/negocio/atual'
import { agendaSuspensa } from '@/lib/negocio/suspensao-servidor'
import { getInfoCasa } from '@/lib/queries/casa'
import { AgendaPausada } from '@/components/shared/AgendaPausada'

export default async function AgendarLayout({ children }: { children: React.ReactNode }) {
  // Endereço de negócio que não existe: página não encontrada
  await negocioAtual()
  // Mensalidade com mais de 15 dias de atraso: a agenda sai do ar até o pagamento
  const suspensa = await agendaSuspensa()
  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-light via-background to-background">
      {/* Header */}
      <header className="pt-8 pb-4 text-center">
        <Logo size="md" href="/" />
      </header>

      {/* Conteúdo principal */}
      <main className="mx-auto max-w-lg px-4 pb-12">
        {suspensa ? <AgendaPausada info={await getInfoCasa()} /> : children}
      </main>

      {/* Footer */}
      <RodapePublico />
    </div>
  )
}
