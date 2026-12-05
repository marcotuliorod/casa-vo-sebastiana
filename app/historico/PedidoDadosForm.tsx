'use client'

import { useActionState, useState } from 'react'
import { useFormStatus } from 'react-dom'
import { CheckCircle2 } from 'lucide-react'
import { pedirSobreDados } from '@/lib/actions/pedidos-dados'
import { MAX_MENSAGEM, PRAZO_RESPOSTA_DIAS, type TipoPedido } from '@/lib/pedidos-dados/regras'

function BotaoEnviar() {
  const { pending } = useFormStatus()
  return (
    <button
      type="submit"
      disabled={pending}
      className="rounded-xl bg-brand px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-hover transition-colors disabled:opacity-60"
    >
      {pending ? 'Enviando…' : 'Enviar pedido'}
    </button>
  )
}

const OPCOES: Array<{ valor: TipoPedido; titulo: string; ajuda: string }> = [
  { valor: 'correcao', titulo: 'Corrigir meus dados', ajuda: 'Conte o que está errado e como deve ficar.' },
  {
    valor: 'exclusao',
    titulo: 'Apagar meus dados',
    ajuda: 'Seu cadastro e o histórico de agendamentos serão apagados. Agendamentos futuros precisam ser cancelados antes.',
  },
]

/** quemResponde: o negócio com artigo e inicial maiúscula ("O Espaço Respiro"). */
export function PedidoDadosForm({ quemResponde }: { quemResponde: string }) {
  const [estado, acao] = useActionState(pedirSobreDados, null)
  const [tipo, setTipo] = useState<TipoPedido>('correcao')

  if (estado && 'enviado' in estado) {
    const prazo = new Date(estado.prazo).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'America/Sao_Paulo',
    })
    return (
      <div className="rounded-xl border border-brand-muted bg-white p-5 text-center" role="status">
        <CheckCircle2 className="mx-auto h-8 w-8 text-brand mb-2" aria-hidden="true" />
        <p className="text-base font-medium text-gray-900">Pedido enviado</p>
        <p className="mt-2 text-xs text-gray-500">
          {quemResponde} vai responder por e-mail até {prazo}.
        </p>
      </div>
    )
  }

  const opcao = OPCOES.find((o) => o.valor === tipo)!

  return (
    <form action={acao} className="space-y-3 rounded-xl border bg-white p-4">
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="text-sm font-medium text-gray-800">O que você quer pedir?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {OPCOES.map((o) => (
            <label
              key={o.valor}
              className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2.5 text-sm ${
                tipo === o.valor ? 'border-brand bg-brand-light text-brand-dark' : 'border-gray-200 text-gray-700'
              }`}
            >
              <input
                type="radio"
                name="tipo"
                value={o.valor}
                checked={tipo === o.valor}
                onChange={() => setTipo(o.valor)}
                className="h-4 w-4 shrink-0 accent-brand-dark"
              />
              {o.titulo}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <label htmlFor="pedido-mensagem" className="text-sm font-medium text-gray-800">
          {tipo === 'correcao' ? 'O que precisa ser corrigido?' : 'Quer explicar algo? (opcional)'}
        </label>
        <p className="mt-0.5 text-xs text-gray-500">{opcao.ajuda}</p>
        <textarea
          id="pedido-mensagem"
          name="mensagem"
          rows={3}
          maxLength={MAX_MENSAGEM}
          required={tipo === 'correcao'}
          className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-2.5 text-base md:text-sm focus:outline-none focus:ring-2 focus:ring-brand-muted"
        />
      </div>

      {estado && 'erro' in estado && (
        <p className="text-xs text-red-600" role="alert">
          {estado.erro}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-gray-500">Resposta por e-mail em até {PRAZO_RESPOSTA_DIAS} dias.</p>
        <BotaoEnviar />
      </div>
    </form>
  )
}
