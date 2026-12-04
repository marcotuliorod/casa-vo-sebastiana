'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { assumirAgendamento, liberarAgendamento } from '@/lib/actions/mediuns'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'

interface MediumActionsProps {
  agendamentoId: string
  mediumToken: string
  tipo: 'assumir' | 'liberar'
}

export function MediumActions({ agendamentoId, mediumToken, tipo }: MediumActionsProps) {
  const router = useRouter()
  const [erro, setErro] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const handleClick = () => {
    setErro(null)
    startTransition(async () => {
      const resultado =
        tipo === 'assumir'
          ? await assumirAgendamento(agendamentoId, mediumToken)
          : await liberarAgendamento(agendamentoId, mediumToken)

      if (resultado.erro) {
        setErro(resultado.erro)
      } else {
        router.refresh()
      }
    })
  }

  return (
    <div className="flex flex-col items-stretch gap-1 sm:items-end">
      <Button
        size="sm"
        variant={tipo === 'assumir' ? 'default' : 'outline'}
        onClick={handleClick}
        disabled={isPending}
        className={
          tipo === 'assumir'
            ? 'bg-brand hover:bg-brand-hover text-white'
            : 'text-gray-700 border-gray-300 hover:bg-gray-50'
        }
      >
        {isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : tipo === 'assumir' ? (
          'Assumir atendimento'
        ) : (
          'Devolver para a equipe'
        )}
      </Button>
      {erro && <p role="alert" className="text-xs text-red-700">{erro}</p>}
    </div>
  )
}
