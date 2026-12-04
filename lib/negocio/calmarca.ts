// Marca da plataforma (Calmarca): o que aparece onde não há negócio aberto ou
// quando o negócio não tem o próprio (ícone, painel, login, páginas do sistema).
// A cor fica em lib/negocio/cores.ts (COR_CALMARCA).

import type { Metadata } from 'next'

export const NOME_CALMARCA = 'Calmarca'

// Logo oficial (escolhido em 04/12/2026): a "folha que confirma", uma folha verde com
// a nervura em forma de sinal de confirmado. Arquivos em public/icones:
// calmarca.svg (ícone), calmarca-simbolo.svg (só a folha), calmarca-horizontal.svg e
// calmarca-vertical.svg (folha + nome, com o texto já desenhado), PNGs do ícone e
// calmarca-compartilhar.png (imagem para WhatsApp e redes, 1200x630).

export const LOGO_HORIZONTAL_CALMARCA = '/icones/calmarca-horizontal.svg'
export const LOGO_VERTICAL_CALMARCA = '/icones/calmarca-vertical.svg'

/** Imagem de compartilhamento da Calmarca (WhatsApp, redes sociais). */
export const IMAGEM_COMPARTILHAR_CALMARCA = {
  url: '/icones/calmarca-compartilhar.png',
  width: 1200,
  height: 630,
  alt: 'Calmarca · Agenda online para quem cuida',
}

/** Ícone da aba e do celular: a folha clara num quadrado verde. */
export const ICONES_CALMARCA: NonNullable<Metadata['icons']> = {
  icon: [
    { url: '/icones/calmarca.svg', type: 'image/svg+xml' },
    { url: '/icones/calmarca-64.png', sizes: '64x64', type: 'image/png' },
    { url: '/icones/calmarca-512.png', sizes: '512x512', type: 'image/png' },
  ],
  apple: { url: '/icones/calmarca-180.png', sizes: '180x180', type: 'image/png' },
}

/** Ícones de um negócio: o dele, ou o da Calmarca. */
export function iconesDoNegocio(icone: string | null): NonNullable<Metadata['icons']> {
  return icone ? { icon: icone, apple: icone } : ICONES_CALMARCA
}
