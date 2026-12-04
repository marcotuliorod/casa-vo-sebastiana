'use client'

import { useState } from 'react'
import { gravarConsentimento } from './consentimento'

/** Botão da política de privacidade: apaga a escolha e mostra o aviso de cookies de novo. */
export function MudarEscolhaCookies() {
  const [pronto, setPronto] = useState(false)
  return (
    <span className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={() => {
          gravarConsentimento(null)
          setPronto(true)
        }}
        className="inline-flex min-h-11 items-center rounded-lg border border-[#2F5D55] px-4 py-2.5 font-medium text-[#2F5D55] hover:bg-[#EEF4F2] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F5D55]/40 focus-visible:ring-offset-2"
      >
        Mudar minha escolha sobre cookies
      </button>
      {pronto ? (
        <span role="status" className="text-sm">
          Pronto: o aviso apareceu no rodapé da página.
        </span>
      ) : null}
    </span>
  )
}
