'use client'

// Escolha feita no aviso de cookies da Calmarca, guardada no próprio navegador.
// Guardar a escolha é necessário para não perguntar de novo; não identifica ninguém.
import { CHAVE_CONSENTIMENTO, type Consentimento } from '@/lib/analise/config'

const EVENTO_MUDANCA = 'calmarca-cookies-mudou'

export function lerConsentimento(): Consentimento {
  try {
    const valor = window.localStorage.getItem(CHAVE_CONSENTIMENTO)
    return valor === 'aceito' || valor === 'recusado' ? valor : null
  } catch {
    return null
  }
}

export function gravarConsentimento(valor: Consentimento): void {
  try {
    if (valor) window.localStorage.setItem(CHAVE_CONSENTIMENTO, valor)
    else window.localStorage.removeItem(CHAVE_CONSENTIMENTO)
  } catch {
    // Navegador sem armazenamento: vale só para esta página
  }
  window.dispatchEvent(new CustomEvent(EVENTO_MUDANCA, { detail: valor }))
}

export function aoMudarConsentimento(fn: (valor: Consentimento) => void): () => void {
  const ouvir = (e: Event) => fn((e as CustomEvent<Consentimento>).detail)
  window.addEventListener(EVENTO_MUDANCA, ouvir)
  return () => window.removeEventListener(EVENTO_MUDANCA, ouvir)
}

/** Para useSyncExternalStore: avisa quando a escolha muda (nesta aba ou em outra). */
export function assinarConsentimento(avisar: () => void): () => void {
  const pararAqui = aoMudarConsentimento(avisar)
  window.addEventListener('storage', avisar)
  return () => {
    pararAqui()
    window.removeEventListener('storage', avisar)
  }
}
