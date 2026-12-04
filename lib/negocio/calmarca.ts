// Marca da plataforma (Calmarca): o que aparece onde não há negócio aberto ou
// quando o negócio não tem o próprio (ícone, painel, login, páginas do sistema).
// A cor fica em lib/negocio/cores.ts (COR_CALMARCA).

import type { Metadata } from 'next'

export const NOME_CALMARCA = 'Calmarca'

/** Ícone provisório (a letra C no verde da Calmarca), em public/icones. */
export const ICONES_CALMARCA: NonNullable<Metadata['icons']> = {
  icon: [
    { url: '/icones/calmarca-64.png', sizes: '64x64', type: 'image/png' },
    { url: '/icones/calmarca-512.png', sizes: '512x512', type: 'image/png' },
  ],
  apple: { url: '/icones/calmarca-180.png', sizes: '180x180', type: 'image/png' },
}

/** Ícones de um negócio: o dele, ou o da Calmarca. */
export function iconesDoNegocio(icone: string | null): NonNullable<Metadata['icons']> {
  return icone ? { icon: icone, apple: icone } : ICONES_CALMARCA
}
