'use client'

import Link from 'next/link'

/** Aviso de cookies das páginas da Calmarca (calmarca.com, painel, login, termos). */
export function AvisoCookies({ onEscolher }: { onEscolher: (valor: 'aceito' | 'recusado') => void }) {
  return (
    <div
      role="region"
      aria-label="Aviso de cookies"
      className="fixed inset-x-0 bottom-0 z-50 p-3 sm:p-4 print:hidden"
    >
      <div className="mx-auto flex max-w-3xl flex-col gap-3 rounded-xl border border-[#D5E3DE] bg-white p-4 text-sm text-[#2E4A44] shadow-lg sm:flex-row sm:items-center">
        <p className="flex-1 leading-relaxed">
          Usamos cookies de análise para entender como o site é usado e melhorar a Calmarca. Textos e dados digitados
          ficam sempre cobertos.{' '}
          <Link href="/termos/privacidade#cookies" className="text-[#2F5D55] underline underline-offset-2">
            Saiba mais
          </Link>
        </p>
        <div className="flex gap-2 sm:flex-shrink-0">
          <button
            type="button"
            onClick={() => onEscolher('recusado')}
            className="flex-1 rounded-lg border border-[#2F5D55] px-4 py-2 font-medium text-[#2F5D55] hover:bg-[#EEF4F2] sm:flex-none"
          >
            Recusar
          </button>
          <button
            type="button"
            onClick={() => onEscolher('aceito')}
            className="flex-1 rounded-lg bg-[#2F5D55] px-4 py-2 font-medium text-white hover:bg-[#264C45] sm:flex-none"
          >
            Aceitar
          </button>
        </div>
      </div>
    </div>
  )
}
