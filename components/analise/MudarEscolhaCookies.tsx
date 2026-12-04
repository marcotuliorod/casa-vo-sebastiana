'use client'

import { gravarConsentimento } from './consentimento'

/** Botão da política de privacidade: apaga a escolha e mostra o aviso de cookies de novo. */
export function MudarEscolhaCookies() {
  return (
    <button
      type="button"
      onClick={() => gravarConsentimento(null)}
      className="text-[#2F5D55] underline underline-offset-2"
    >
      Mudar minha escolha sobre cookies
    </button>
  )
}
