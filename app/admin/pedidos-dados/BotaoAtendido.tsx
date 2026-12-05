'use client'

import { useState, useTransition } from 'react'
import { Check } from 'lucide-react'
import { marcarPedidoAtendido } from '@/lib/actions/pedidos-dados'

export function BotaoAtendido({ id }: { id: string }) {
  const [pendente, iniciar] = useTransition()
  const [erro, setErro] = useState<string | null>(null)

  return (
    <div className="flex items-center gap-2">
      {erro && (
        <span className="text-xs text-red-600" role="alert">
          {erro}
        </span>
      )}
      <button
        type="button"
        disabled={pendente}
        onClick={() =>
          iniciar(async () => {
            const resultado = await marcarPedidoAtendido(id)
            setErro(resultado.erro ?? null)
          })
        }
        className="inline-flex items-center gap-1.5 rounded-xl bg-brand px-3 py-2 text-sm font-medium text-white hover:bg-brand-hover transition-colors disabled:opacity-60"
      >
        <Check className="h-4 w-4" aria-hidden="true" />
        {pendente ? 'Salvando…' : 'Marcar como atendido'}
      </button>
    </div>
  )
}
