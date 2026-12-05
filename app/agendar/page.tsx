// Passo 1: Escolha a data
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { CalendarRange, ChevronRight } from 'lucide-react'
import { ProgressSteps } from '@/components/booking/ProgressSteps'
import { CalendarioAgendamento } from './CalendarioAgendamento'
import { getDadosCalendario, getProximosHorariosLivres } from '@/lib/queries/availability'
import { DIAS_ANTECEDENCIA_AGENDAMENTO, formatarDiaCurto, hojeBr, tituloDoDia } from '@/lib/utils/date'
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

/** "Hoje", "Amanhã" ou "sáb., 05/12" */
function diaCurto(data: string, hoje: string): string {
  const titulo = tituloDoDia(data, hoje)
  if (titulo.startsWith('Hoje')) return 'Hoje'
  if (titulo.startsWith('Amanhã')) return 'Amanhã'
  return formatarDiaCurto(data, hoje)
}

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
  const proximos = await getProximosHorariosLivres(datasComSlots, profissional?.id)
  const hoje = hojeBr()
  const sufixoProf = profissional ? `profissional=${profissional.id}&` : ''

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
        {proximos.length > 0 && (
          <section aria-labelledby="proximos-livres" className="mb-6">
            <h1 id="proximos-livres" className="text-xl font-serif font-semibold text-brand-dark mb-1">
              Próximos horários livres
            </h1>
            <p className="text-sm text-gray-600 mb-3">Toque em um para agendar.</p>
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {proximos.map((h) => (
                <li key={`${h.data}_${h.hora_inicio}`}>
                  <Link
                    href={`/agendar/confirmar?${sufixoProf}data=${h.data}&hora_inicio=${h.hora_inicio}&hora_fim=${h.hora_fim}`}
                    className="flex min-h-14 flex-col items-center justify-center rounded-xl border border-brand/25 bg-brand-light px-2 py-2 text-center transition-colors hover:border-brand hover:bg-brand-suave"
                  >
                    <span className="text-xs text-gray-600">{diaCurto(h.data, hoje)}</span>
                    <span className="text-lg font-bold text-brand-dark tabular-nums">{h.hora_inicio}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {proximos.length > 0 ? (
          <h2 className="text-lg font-serif font-semibold text-brand-dark mb-1 border-t border-brand/10 pt-6">Ou escolha uma data</h2>
        ) : (
          <h1 className="text-xl font-serif font-semibold text-brand-dark mb-1">Escolha uma data</h1>
        )}
        <p className="text-sm text-gray-600 mb-6">
          Escolha o dia do seu atendimento.
        </p>

        {datasComSlots.length === 0 ? (
          <div role="status" className="rounded-xl bg-brand-suave/40 border border-brand-muted/30 p-4 text-sm text-gray-700 space-y-2">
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
