// Passo 2: Escolha o horário
import { notFound, redirect } from 'next/navigation'
import { agendaPorProfissional, profissionalAtivo, type ProfissionalDaAgenda } from '@/lib/negocio/agenda'
import { caminhoDoNegocio } from '@/lib/negocio/atual'
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { ProgressSteps } from '@/components/booking/ProgressSteps'
import { TimeSlotGrid } from '@/components/booking/TimeSlotGrid'
import { getSlotsDisponiveis } from '@/lib/queries/availability'
import { formatarDataExtenso, formatarDataExtensoTitulo, ehDataPassada } from '@/lib/utils/date'
import { Button } from '@/components/ui/button'
import { AlertTriangle, CalendarDays, ChevronLeft } from 'lucide-react'

interface Props {
  params: Promise<{ data: string }>
  searchParams: Promise<{ profissional?: string }>
}

export async function generateMetadata({ params }: Props) {
  const { data } = await params
  return {
    title: `Horários de ${formatarDataExtenso(data)}`,
  }
}

export default async function HorariosPage({ params, searchParams }: Props) {
  const { data } = await params
  const { profissional: profissionalId } = await searchParams

  // Validar formato da data
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) notFound()

  // Não permitir datas passadas
  if (ehDataPassada(data)) {
    return (
      <div>
        <ProgressSteps passoAtual={2} registrar={false} />
        <div className="rounded-2xl bg-white p-8 shadow-sm border text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-amber-500" aria-hidden="true" />
          <p className="mt-2 font-medium text-gray-700">Esta data já passou.</p>
          <Button asChild className="mt-4" variant="outline">
            <Link href="/agendar">← Escolher outra data</Link>
          </Button>
        </div>
      </div>
    )
  }

  // Agenda por profissional: sem profissional escolhido, volta ao primeiro passo
  let profissional: ProfissionalDaAgenda | null = null
  if (await agendaPorProfissional()) {
    profissional = await profissionalAtivo(profissionalId)
    if (!profissional) redirect(await caminhoDoNegocio('/agendar'))
  }
  const sufixo = profissional ? `?profissional=${profissional.id}` : ''

  const { slots, erro } = await getSlotsDisponiveis(data, profissional?.id)

  return (
    <div>
      <ProgressSteps passoAtual={2} />

      <div className="rounded-2xl bg-white p-6 shadow-sm border">
        {/* Navegação de volta */}
        <Link
          href={`/agendar${sufixo}`}
          className="inline-flex items-center text-sm text-gray-500 hover:text-brand mb-4"
        >
          <ChevronLeft className="h-4 w-4" />
          Voltar
        </Link>

        <h1 className="text-xl font-serif font-semibold text-brand-dark mb-1">
          Escolha um horário
        </h1>
        <p className="text-sm text-gray-500 mb-6">
          <CalendarDays className="mr-1 inline-block h-4 w-4 align-[-0.15em]" aria-hidden="true" />
          {formatarDataExtensoTitulo(data)}
          {profissional && <> · com {profissional.nome}</>}
        </p>

        {erro ? (
          <div role="alert" className="text-center py-8 text-sm text-gray-700 space-y-3">
            <p>Não foi possível carregar os horários agora. Tente de novo em alguns instantes.</p>
            <Link href={`/agendar/${data}${sufixo}`} className="inline-block py-2 text-brand-dark underline underline-offset-2">
              Tentar de novo
            </Link>
          </div>
        ) : (
          <TimeSlotGrid
            slots={slots}
            data={data}
            destino={profissional ? `/agendar/confirmar?profissional=${profissional.id}&` : undefined}
            voltar={`/agendar${sufixo}`}
          />
        )}
      </div>
    </div>
  )
}
