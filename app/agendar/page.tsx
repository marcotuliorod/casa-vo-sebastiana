// Passo 1: Escolha a data
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { CalendarRange, ChevronRight } from 'lucide-react'
import { ProgressSteps } from '@/components/booking/ProgressSteps'
import { CalendarioAgendamento } from './CalendarioAgendamento'
import { getDadosCalendario } from '@/lib/queries/availability'
import { DIAS_ANTECEDENCIA_AGENDAMENTO } from '@/lib/utils/date'
import { getInfoCasa } from '@/lib/queries/casa'
import { InfoCasaBloco } from '@/components/shared/InfoCasaBloco'
import { agendaPorProfissional, profissionalAtivo, type ProfissionalDaAgenda } from '@/lib/negocio/agenda'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { maiuscula } from '@/lib/negocio/identidade'
import { EscolhaProfissional } from './EscolhaProfissional'

export const metadata = {
  title: 'Agendar: escolha a data',
}

// Disponibilidade muda a cada agendamento — nunca prerenderizar estaticamente
export const dynamic = 'force-dynamic'

interface Props {
  searchParams: Promise<{ profissional?: string }>
}

export default async function AgendarPage({ searchParams }: Props) {
  const { profissional: profissionalId } = await searchParams

  // Agenda por profissional: primeiro escolhe com quem, depois a data
  let profissional: ProfissionalDaAgenda | null = null
  if (await agendaPorProfissional()) {
    profissional = await profissionalAtivo(profissionalId)
    if (!profissional) return <EscolhaProfissional />
  }

  const [{ datasBlockeadas, diasAtivos, datasComSlots }, infoCasa, { termos }] = await Promise.all([
    getDadosCalendario(profissional?.id),
    getInfoCasa(),
    getIdentidade(),
  ])

  return (
    <div>
      {/* Banner de acesso a eventos */}
      <Link
        href="/agendar/eventos"
        className="flex items-center gap-3 rounded-xl border bg-white p-4 mb-4 hover:bg-brand-light transition-colors shadow-sm"
      >
        <CalendarRange className="h-5 w-5 text-brand flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-gray-800 text-sm">Participar de um evento</p>
          <p className="text-xs text-gray-500">Ver eventos abertos para inscrição</p>
        </div>
        <ChevronRight className="h-4 w-4 text-gray-500 flex-shrink-0" />
      </Link>

      <ProgressSteps passoAtual={1} />

      <div className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm border">
        {profissional && (
          <p className="mb-3 text-sm text-gray-600">
            {maiuscula(termos.profissional)}: <strong className="text-brand-dark">{profissional.nome}</strong>{' '}
            <Link href="/agendar" className="text-brand underline underline-offset-2">
              trocar
            </Link>
          </p>
        )}
        <h2 className="text-xl font-serif font-semibold text-brand-dark mb-1">
          Escolha uma data
        </h2>
        <p className="text-sm text-gray-500 mb-6">
          Selecione o dia em que deseja ser atendido(a).
        </p>

        {datasComSlots.length === 0 ? (
          <div role="status" className="rounded-xl bg-brand-areia/40 border border-brand-muted/30 p-4 text-sm text-gray-700 space-y-2">
            <p className="font-semibold text-brand-dark">No momento não há horários livres.</p>
            <p>
              Todos os horários dos próximos {DIAS_ANTECEDENCIA_AGENDAMENTO} dias estão ocupados ou ainda não
              foram abertos. Volte em breve ou veja os eventos abertos.
            </p>
            <InfoCasaBloco info={infoCasa} className="mt-3" />
          </div>
        ) : (
          <CalendarioAgendamento
            datasBlockeadas={datasBlockeadas}
            diasComAtendimento={diasAtivos}
            datasComSlots={datasComSlots}
            destino={profissional ? `/agendar/{data}?profissional=${profissional.id}` : undefined}
          />
        )}
      </div>
    </div>
  )
}
