import { cn } from '@/lib/utils/cn'
import { Check } from 'lucide-react'
import { EtapaAgenda } from '@/components/analise/EtapaAgenda'

interface ProgressStepsProps {
  passoAtual: 1 | 2 | 3
  /** false nas telas de erro (data passada, horário ocupado): não contam como etapa nas estatísticas */
  registrar?: boolean
}

const passos = [
  { numero: 1, rotulo: 'Escolha a data' },
  { numero: 2, rotulo: 'Escolha o horário' },
  { numero: 3, rotulo: 'Confirme' },
]

export function ProgressSteps({ passoAtual, registrar = true }: ProgressStepsProps) {
  return (
    <nav aria-label="Passos do agendamento" className="mb-8">
      {registrar ? <EtapaAgenda etapa={passoAtual === 1 ? 'data' : passoAtual === 2 ? 'horario' : 'confirmar'} /> : null}
      {/* items-start: os círculos ficam na mesma linha mesmo quando um rótulo quebra em duas */}
      <ol className="flex items-start justify-center gap-0">
        {passos.map((passo, idx) => {
          const concluido = passo.numero < passoAtual
          const atual = passo.numero === passoAtual

          return (
            <li key={passo.numero} className="flex items-start" aria-current={atual ? 'step' : undefined}>
              {/* Círculo do passo */}
              <div className="flex w-16 flex-col items-center">
                <div
                  className={cn(
                    'flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-semibold transition-all',
                    concluido && 'border-brand bg-brand text-white',
                    atual && 'border-brand bg-white text-brand',
                    !concluido && !atual && 'border-gray-300 bg-white text-gray-500'
                  )}
                >
                  {concluido ? <Check className="h-4 w-4" /> : passo.numero}
                </div>
                <span
                  className={cn(
                    'mt-1 text-center text-xs font-medium leading-tight',
                    atual ? 'text-brand' : 'text-gray-500'
                  )}
                >
                  {passo.rotulo}
                </span>
              </div>

              {/* Linha conectora */}
              {idx < passos.length - 1 && (
                <div
                  className={cn(
                    // mt-[17px]: no meio do círculo de 36px
                    'mx-1 mt-[17px] h-0.5 w-10 sm:mx-2 sm:w-20 transition-colors',
                    passo.numero < passoAtual ? 'bg-brand' : 'bg-gray-200'
                  )}
                />
              )}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
