import { notFound } from 'next/navigation'
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { CalendarRange } from 'lucide-react'
import { getEvento, getOcorrenciasEvento } from '@/lib/queries/eventos'
import { TextoFormatado } from '@/components/shared/TextoFormatado'
import { EventoInscricaoForm } from './EventoInscricaoForm'
import { whatsappNoFormulario } from '@/lib/whatsapp/avisos'

interface PageProps {
  params: Promise<{ id: string }>
}

export async function generateMetadata({ params }: PageProps) {
  const { id } = await params
  const evento = await getEvento(id)
  if (!evento) return { title: 'Evento não encontrado' }
  return { title: evento.titulo }
}

export default async function EventoPage({ params }: PageProps) {
  const { id } = await params
  const evento = await getEvento(id)

  if (!evento || !evento.ativo) {
    notFound()
  }

  const ocorrencias = await getOcorrenciasEvento(evento)

  return (
    <div>
      <div className="rounded-2xl bg-white p-6 shadow-sm border">
        <div className="flex items-start gap-3 mb-1">
          <CalendarRange className="h-6 w-6 text-brand flex-shrink-0 mt-0.5" />
          <div>
            <h2 className="text-xl font-serif font-semibold text-brand-dark">
              {evento.titulo}
            </h2>
            {evento.descricao && (
              <TextoFormatado texto={evento.descricao} className="text-sm text-gray-500 mt-2 leading-relaxed" />
            )}
          </div>
        </div>

        <div className="mt-4 mb-6 pt-4 border-t">
          <EventoInscricaoForm
            eventoId={evento.id}
            tituloEvento={evento.titulo}
            horaInicio={evento.hora_inicio}
            horaFim={evento.hora_fim}
            ocorrencias={ocorrencias}
            whatsapp={await whatsappNoFormulario()}
          />
        </div>

        <div className="pt-4 border-t">
          <Link href="/agendar/eventos" className="text-sm text-brand hover:underline">
            ← Voltar para eventos
          </Link>
        </div>
      </div>
    </div>
  )
}
