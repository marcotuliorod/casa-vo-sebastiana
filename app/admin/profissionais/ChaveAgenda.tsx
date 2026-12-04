'use client'

// Liga e desliga a agenda separada por profissional (plano Espaço)
import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { definirAgendaPorProfissional } from '@/lib/actions/agenda'

interface Props {
  ligada: boolean
  /** O plano do negócio inclui o recurso */
  permitida: boolean
  termoProfissional: string
  termoProfissionais: string
}

export function ChaveAgenda({ ligada, permitida, termoProfissional, termoProfissionais }: Props) {
  const router = useRouter()
  const [erro, setErro] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const alternar = () => {
    setErro(null)
    startTransition(async () => {
      const r = await definirAgendaPorProfissional(!ligada)
      if (r.erro) setErro(r.erro)
      else router.refresh()
    })
  }

  return (
    <section className="rounded-xl border bg-white p-4 space-y-2" aria-labelledby="titulo-agenda-separada">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="titulo-agenda-separada" className="font-semibold text-gray-800">
            Agenda separada por {termoProfissional}
          </h2>
          <p className="text-sm text-gray-500 mt-1">
            {ligada
              ? `Cada ${termoProfissional} tem a própria grade de horários (em Disponibilidade) e quem agenda escolhe com quem quer ser atendido.`
              : `Hoje a agenda é uma só para todos os ${termoProfissionais}. Ligue para cada ${termoProfissional} ter a própria grade e quem agenda escolher com quem quer ser atendido.`}
          </p>
          {ligada && (
            <p className="text-xs text-gray-500 mt-1">
              Só aparecem no site os {termoProfissionais} ativos com pelo menos um horário aberto na grade.
            </p>
          )}
          {!permitida && !ligada && (
            <p className="text-xs text-amber-700 mt-1">Disponível no plano Espaço.</p>
          )}
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={ligada}
          aria-labelledby="titulo-agenda-separada"
          onClick={alternar}
          disabled={isPending || (!permitida && !ligada)}
          className={`relative inline-flex h-6 w-11 flex-shrink-0 rounded-full transition-colors disabled:opacity-50 ${
            ligada ? 'bg-brand' : 'bg-gray-300'
          }`}
        >
          <span
            className={`inline-block h-5 w-5 translate-y-0.5 rounded-full bg-white shadow transition-transform ${
              ligada ? 'translate-x-5' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
      {erro && (
        <p role="alert" className="text-sm text-red-700">
          {erro}
        </p>
      )}
    </section>
  )
}
