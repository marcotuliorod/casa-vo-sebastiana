import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { cn } from '@/lib/utils/cn'
import type { SlotDisponivel } from '@/types/database'
import { CalendarX } from 'lucide-react'

interface TimeSlotGridProps {
  slots: SlotDisponivel[]
  data: string
  slotSelecionado?: string
  /** Endereço do passo seguinte, completado com data=…&hora_inicio=…&hora_fim=… (padrão: '/agendar/confirmar?') */
  destino?: string
  /** Para onde volta quando o dia não tem horário livre (padrão: '/agendar') */
  voltar?: string
}

export function TimeSlotGrid({
  slots,
  data,
  slotSelecionado,
  destino = '/agendar/confirmar?',
  voltar = '/agendar',
}: TimeSlotGridProps) {
  if (slots.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-gray-200 p-10 text-center">
        <CalendarX className="mx-auto h-8 w-8 text-gray-300" aria-hidden="true" />
        <p className="mt-2 text-gray-600">Não há horários livres neste dia.</p>
        <p className="text-sm text-gray-500 mt-1">Escolha outra data no calendário.</p>
        <Link
          href={voltar}
          className="inline-flex items-center justify-center mt-4 py-2 text-sm text-brand-dark underline underline-offset-2"
        >
          ← Voltar ao calendário
        </Link>
      </div>
    )
  }

  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
      {slots.map((slot) => {
        const isSelecionado = slot.hora_inicio === slotSelecionado
        const href = `${destino}data=${data}&hora_inicio=${slot.hora_inicio}&hora_fim=${slot.hora_fim}`

        return (
          <Link
            key={slot.hora_inicio}
            href={href}
            className={cn(
              'flex min-h-12 flex-col items-center justify-center rounded-xl border-2 p-4 text-center transition-all hover:shadow-md active:scale-95',
              isSelecionado
                ? 'border-brand bg-brand-light text-brand shadow-md'
                : 'border-gray-200 bg-white text-gray-700 hover:border-brand-muted hover:bg-brand-light'
            )}
          >
            <span className="text-lg font-bold">{slot.hora_inicio}</span>
            <span className="text-xs text-gray-500">até {slot.hora_fim}</span>
          </Link>
        )
      })}
    </div>
  )
}
