// Remarcação pelo próprio cliente: escolhe nova data, novo horário e confirma.
// Os três passos ficam no mesmo endereço (?data=…&hora_inicio=…&hora_fim=…).
import { notFound } from 'next/navigation'
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { Logo } from '@/components/shared/Logo'
import { RodapePublico } from '@/components/shared/RodapePublico'
import { TimeSlotGrid } from '@/components/booking/TimeSlotGrid'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { CalendarioAgendamento } from '@/app/agendar/CalendarioAgendamento'
import { getAgendamentoPorToken } from '@/lib/queries/appointments'
import { getDadosCalendario, getSlotsDisponiveis } from '@/lib/queries/availability'
import { motivoSemRemarcacao } from '@/lib/agendamento/remarcacao'
import { erroDeDataAgendamento, formatarDataExtensoTitulo } from '@/lib/utils/date'
import { CalendarDays, ChevronLeft } from 'lucide-react'
import { BotaoRemarcar } from './BotaoRemarcar'

export const metadata = {
  title: 'Remarcar agendamento',
  robots: { index: false, follow: false },
}

interface Props {
  params: Promise<{ token: string }>
  searchParams: Promise<{ data?: string; hora_inicio?: string; hora_fim?: string }>
}

const DATA = /^\d{4}-\d{2}-\d{2}$/
const HORA = /^\d{2}:\d{2}$/

export default async function RemarcarPage({ params, searchParams }: Props) {
  const { token } = await params
  const busca = await searchParams
  const agendamento = await getAgendamentoPorToken(token)
  if (!agendamento) notFound()

  const base = `/agendamento/${token}`
  const motivo = motivoSemRemarcacao({
    status: agendamento.status,
    dataAgendada: agendamento.data_agendada,
    horaInicio: agendamento.hora_inicio,
    eventoId: agendamento.evento_id,
  })

  // Agenda por profissional: os horários livres são os de quem vai atender
  const profissional = agendamento.por_profissional ? agendamento.medium_id : null

  const data = busca.data && DATA.test(busca.data) ? busca.data : undefined
  const horaInicio = data && busca.hora_inicio && HORA.test(busca.hora_inicio) ? busca.hora_inicio : undefined
  const horaFim = horaInicio && busca.hora_fim && HORA.test(busca.hora_fim) ? busca.hora_fim : undefined

  let conteudo: React.ReactNode
  if (motivo) {
    conteudo = (
      <div className="text-center space-y-4">
        <p role="alert" className="text-sm text-gray-700">{motivo}</p>
        <Button asChild variant="outline">
          <Link href={base}>← Voltar ao agendamento</Link>
        </Button>
      </div>
    )
  } else if (data && horaInicio && horaFim) {
    // Passo 3: confirmar
    conteudo = (
      <div className="space-y-4">
        <Link href={`${base}/remarcar?data=${data}`} className="inline-flex items-center text-sm text-gray-500 hover:text-brand">
          <ChevronLeft className="h-4 w-4" />
          Voltar
        </Link>
        <h1 className="text-xl font-serif font-semibold text-brand-dark">Confirmar remarcação</h1>
        <dl className="space-y-2 text-sm">
          <div className="rounded-lg bg-gray-50 p-3">
            <dt className="text-gray-500">De</dt>
            <dd className="text-gray-700 line-through">
              {formatarDataExtensoTitulo(agendamento.data_agendada)}, {agendamento.hora_inicio.slice(0, 5)}
            </dd>
          </div>
          <div className="rounded-lg bg-brand-light p-3">
            <dt className="text-gray-500">Para</dt>
            <dd className="font-semibold text-brand-dark">
              {formatarDataExtensoTitulo(data)}, {horaInicio} às {horaFim}
            </dd>
          </div>
        </dl>
        <p className="text-xs text-gray-500">Você receberá a nova data e o novo horário por e-mail.</p>
        <BotaoRemarcar token={token} data={data} horaInicio={horaInicio} horaFim={horaFim} />
      </div>
    )
  } else if (data) {
    // Passo 2: horário
    const erroData = erroDeDataAgendamento(data)
    const { slots, erro } = erroData ? { slots: [], erro: undefined } : await getSlotsDisponiveis(data, profissional)
    conteudo = (
      <div>
        <Link href={`${base}/remarcar`} className="inline-flex items-center text-sm text-gray-500 hover:text-brand mb-4">
          <ChevronLeft className="h-4 w-4" />
          Voltar
        </Link>
        <h1 className="text-xl font-serif font-semibold text-brand-dark mb-1">Escolha o novo horário</h1>
        <p className="text-sm text-gray-500 mb-6">
          <CalendarDays className="mr-1 inline-block h-4 w-4 align-[-0.15em]" aria-hidden="true" />
          {formatarDataExtensoTitulo(data)}
        </p>
        {erroData || erro ? (
          <p role="alert" className="text-sm text-gray-700">
            {erroData ?? 'Não foi possível carregar os horários agora. Tente de novo em alguns instantes.'}
          </p>
        ) : (
          <TimeSlotGrid
            slots={slots.filter(
              (s) => !(data === agendamento.data_agendada && s.hora_inicio === agendamento.hora_inicio.slice(0, 5))
            )}
            data={data}
            destino={`${base}/remarcar?`}
            voltar={`${base}/remarcar`}
          />
        )}
      </div>
    )
  } else {
    // Passo 1: data
    const { datasBlockeadas, diasAtivos, datasComSlots } = await getDadosCalendario(profissional)
    conteudo = (
      <div>
        <Link href={base} className="inline-flex items-center text-sm text-gray-500 hover:text-brand mb-4">
          <ChevronLeft className="h-4 w-4" />
          Voltar
        </Link>
        <h1 className="text-xl font-serif font-semibold text-brand-dark mb-1">Remarcar agendamento</h1>
        <p className="text-sm text-gray-500 mb-6">
          Agendado para: {formatarDataExtensoTitulo(agendamento.data_agendada)}, às {agendamento.hora_inicio.slice(0, 5)}.
          Escolha a nova data.
        </p>
        {datasComSlots.length === 0 ? (
          <p role="status" className="text-sm text-gray-700">
            No momento não há outros horários livres. Volte em breve.
          </p>
        ) : (
          <CalendarioAgendamento
            datasBlockeadas={datasBlockeadas}
            diasComAtendimento={diasAtivos}
            datasComSlots={datasComSlots}
            destino={`${base}/remarcar?data={data}`}
          />
        )}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-light via-background to-background">
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="text-center mb-8">
          <Logo size="sm" href="/" />
        </div>
        <Card>
          <CardContent className="p-6">{conteudo}</CardContent>
        </Card>
        <RodapePublico className="mt-2" />
      </div>
    </div>
  )
}
