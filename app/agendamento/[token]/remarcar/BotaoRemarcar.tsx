'use client'

import { useState, useTransition } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { remarcarAgendamento } from '@/lib/actions/remarcar'

interface Props {
  token: string
  data: string
  horaInicio: string
  horaFim: string
}

export function BotaoRemarcar({ token, data, horaInicio, horaFim }: Props) {
  const [erro, setErro] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const remarcar = () => {
    setErro(null)
    startTransition(async () => {
      // Em caso de sucesso, a ação leva de volta à página do agendamento
      const resultado = await remarcarAgendamento(token, { data, hora_inicio: horaInicio, hora_fim: horaFim })
      if (resultado?.erro) setErro(resultado.erro)
    })
  }

  return (
    <div className="space-y-3">
      {erro && (
        <div role="alert" className="rounded-lg bg-brand-error/10 border border-brand-error/30 p-3 text-sm text-brand-error">
          {erro}
        </div>
      )}
      <Button size="lg" className="w-full bg-brand hover:bg-brand-hover" onClick={remarcar} disabled={isPending}>
        {isPending ? (
          <>
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            Remarcando...
          </>
        ) : (
          'Confirmar nova data'
        )}
      </Button>
    </div>
  )
}
