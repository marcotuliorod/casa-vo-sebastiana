'use client'

// Cartão "Seu link de agendamento" da Visão geral: o endereço que o negócio manda aos
// clientes, com botões para copiar e para mandar pelo WhatsApp.
import { useState } from 'react'
import { Check, Copy, MessageCircle } from 'lucide-react'

/** onde: o nome com a preposição certa ("no Espaço Respiro"), para a mensagem do WhatsApp. */
export function SeuLink({ url, onde }: { url: string; onde: string }) {
  const [copiado, setCopiado] = useState(false)
  const semProtocolo = url.replace(/^https?:\/\//, '')
  const mensagem = `Para marcar seu horário ${onde}, é só escolher o dia e a hora aqui: ${url}`

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      // Sem acesso à área de transferência: o endereço continua visível para copiar à mão
    }
  }

  const botao =
    'flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-3 text-sm font-medium text-brand-dark hover:bg-brand-light'

  return (
    <section aria-labelledby="seu-link" className="rounded-xl border bg-white p-4 space-y-3">
      <div>
        <h2 id="seu-link" className="text-sm font-semibold text-gray-900">
          Seu link de agendamento
        </h2>
        <a href={url} target="_blank" rel="noopener noreferrer" className="break-all text-sm text-brand underline-offset-2 hover:underline">
          {semProtocolo}
        </a>
      </div>
      <div className="flex gap-2">
        <button type="button" onClick={copiar} className={botao}>
          {copiado ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {copiado ? 'Copiado' : 'Copiar link'}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(mensagem)}`}
          target="_blank"
          rel="noopener noreferrer"
          className={botao}
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          WhatsApp
        </a>
      </div>
      <p aria-live="polite" className="sr-only">
        {copiado ? 'Link copiado' : ''}
      </p>
    </section>
  )
}
