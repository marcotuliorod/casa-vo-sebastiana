import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { RodapePublico } from '@/components/shared/RodapePublico'
import { Calendar, CalendarRange, Clock } from 'lucide-react'
import { Logo } from '@/components/shared/Logo'
import { InfoCasaBloco } from '@/components/shared/InfoCasaBloco'
import { getInfoCasa } from '@/lib/queries/casa'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { agendaSuspensa } from '@/lib/negocio/suspensao-servidor'
import { AgendaPausada } from '@/components/shared/AgendaPausada'

// Lê as informações do negócio a cada visita (editáveis no painel)
export const dynamic = 'force-dynamic'

export default async function Home() {
  const [infoCasa, identidade, suspensa] = await Promise.all([getInfoCasa(), getIdentidade(), agendaSuspensa()])

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-muted/20 via-white to-white flex flex-col">
      <main className="flex-1 flex flex-col items-center justify-center px-4 py-12 max-w-lg mx-auto w-full space-y-8">

        {/* Identidade visual */}
        <div className="text-center space-y-3">
          <h1 className="sr-only">{identidade.nome}</h1>
          <Logo size="lg" className="mx-auto" />
          {identidade.descricao && (
            <p className="text-base text-gray-600 leading-relaxed mt-4">{identidade.descricao}</p>
          )}
        </div>

        {suspensa ? (
          // Mensalidade com mais de 15 dias de atraso: a agenda sai do ar até o pagamento
          <AgendaPausada info={infoCasa} />
        ) : (
          <>
            {/* Ações principais */}
            <div className="w-full space-y-3">
              <Link
                href="/agendar"
                className="flex items-center gap-4 w-full bg-brand-dark text-white px-5 py-4 rounded-xl hover:opacity-90 transition-opacity shadow-sm"
              >
                <Calendar className="h-5 w-5 flex-shrink-0" />
                <div className="text-left">
                  <p className="font-semibold">Agendar atendimento</p>
                  <p className="text-sm text-brand-muted">Escolha data e horário disponível</p>
                </div>
              </Link>

              <Link
                href="/agendar/eventos"
                className="flex items-center gap-4 w-full bg-white border border-brand-muted text-brand-dark px-5 py-4 rounded-xl hover:bg-brand-muted/10 transition-colors shadow-sm"
              >
                <CalendarRange className="h-5 w-5 flex-shrink-0 text-brand-dark" />
                <div className="text-left">
                  <p className="font-semibold">Participar de um evento</p>
                  <p className="text-sm text-gray-500">Ver eventos abertos para inscrição</p>
                </div>
              </Link>
            </div>

            {/* Ação terciária */}
            <Link
              href="/historico"
              className="flex items-center gap-2 text-sm text-brand-dark/60 hover:text-brand-dark hover:underline transition-colors"
            >
              <Clock className="h-4 w-4" />
              Ver meus agendamentos
            </Link>

            <InfoCasaBloco info={infoCasa} />
          </>
        )}

      </main>

      <RodapePublico />
    </div>
  )
}
