'use client'

import Link from 'next/link'

const FOCO = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2'

/** Aviso de cookies das páginas da Calmarca (calmarca.com, painel, login, termos). */
export function AvisoCookies({ onEscolher }: { onEscolher: (valor: 'aceito' | 'recusado') => void }) {
  return (
    <>
      {/* Espaço do tamanho do aviso, para o fim da página não ficar escondido atrás dele */}
      <div aria-hidden="true" className="h-40 sm:h-28 print:hidden" />
      <div role="region" aria-label="Aviso de cookies" className="fixed inset-x-0 bottom-0 z-50 p-2 sm:p-4 print:hidden">
        <div className="mx-auto flex max-w-[45rem] flex-col gap-2 rounded-xl border border-border bg-white p-3 text-sm text-gray-700 shadow-lg sm:flex-row sm:items-center sm:gap-3 sm:p-4">
          <p className="flex-1 leading-relaxed">
            <span className="sm:hidden">
              Usamos cookies de análise e, com o seu aceite, gravamos a tela com os textos cobertos.
            </span>
            <span className="hidden sm:inline">
              Usamos cookies de análise para entender como o site é usado e melhorar a Calmarca. Com o seu aceite,
              também gravamos a tela, mas textos e dados digitados ficam sempre cobertos.
            </span>{' '}
            <Link
              href="/termos/privacidade#cookies"
              className={`whitespace-nowrap rounded text-brand underline underline-offset-2 ${FOCO}`}
            >
              Saiba mais
            </Link>
          </p>
          <div className="flex gap-2 sm:flex-shrink-0">
            <button
              type="button"
              onClick={() => onEscolher('recusado')}
              className={`min-h-11 flex-1 rounded-lg border border-brand px-4 py-2.5 font-medium text-brand hover:bg-brand-light sm:flex-none ${FOCO}`}
            >
              Recusar
            </button>
            <button
              type="button"
              onClick={() => onEscolher('aceito')}
              className={`min-h-11 flex-1 rounded-lg bg-brand px-4 py-2.5 font-medium text-white hover:bg-brand-hover sm:flex-none ${FOCO}`}
            >
              Aceitar
            </button>
          </div>
        </div>
      </div>
    </>
  )
}
