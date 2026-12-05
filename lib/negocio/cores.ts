// Cores das telas. A Calmarca tem a sua (painel, login, páginas do sistema) e cada
// negócio pode escolher uma cor principal para as páginas públicas e os e-mails.
// Da cor principal saem os demais tons (claro, escuro, bordas), sempre no mesmo matiz.
//
// Este arquivo não acessa o banco: é usado também no navegador.

import type { CSSProperties } from 'react'

/** Verde da Calmarca (o mesmo da página /calmarca). */
export const COR_CALMARCA = '#2F5D55'

/** Contraste mínimo do texto branco sobre a cor principal (WCAG AA, texto normal). */
export const CONTRASTE_MINIMO = 4.5

const FORMATO_HEX = /^#[0-9a-f]{6}$/i

/** "#2d69aa", "2D69AA" ou " #2D69AA " viram "#2D69AA"; formato inválido vira null. */
export function normalizarCor(valor: string | null | undefined): string | null {
  const limpo = valor?.trim() ?? ''
  if (!limpo) return null
  const comCerquilha = limpo.startsWith('#') ? limpo : `#${limpo}`
  return FORMATO_HEX.test(comCerquilha) ? comCerquilha.toUpperCase() : null
}

function rgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** Contraste entre a cor e o branco (1 a 21). */
export function contrasteComBranco(hex: string): number {
  const canal = (c: number) => {
    const v = c / 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }
  const [r, g, b] = rgb(hex)
  const luminancia = 0.2126 * canal(r) + 0.7152 * canal(g) + 0.0722 * canal(b)
  return 1.05 / (luminancia + 0.05)
}

function hsl(hex: string): { h: number; s: number; l: number } {
  const [r, g, b] = rgb(hex).map((c) => c / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return { h: 0, s: 0, l: l * 100 }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: h * 60, s: s * 100, l: l * 100 }
}

function tom(h: number, s: number, l: number): string {
  const limite = (v: number) => Math.round(Math.min(100, Math.max(0, v)))
  return `${Math.round(h)} ${limite(s)}% ${limite(l)}%`
}

/**
 * Variáveis CSS da cor (formato "matiz saturação% luminosidade%", usado pelo Tailwind
 * em hsl(var(--brand) / <alpha>)). Cobrem as classes brand-* e as cores dos
 * componentes de formulário (botão principal, foco, bordas).
 */
export function variaveisDaCor(cor: string): Record<string, string> {
  const { h, s, l } = hsl(normalizarCor(cor) ?? COR_CALMARCA)
  const marca = tom(h, s, l)
  return {
    '--brand': marca,
    '--brand-hover': tom(h, s, l * 0.8),
    '--brand-dark': tom(h, Math.min(s + 7, 100), l * 0.7),
    '--brand-muted': tom(h, s, 78),
    '--brand-light': tom(h, s, 96),
    '--brand-suave': tom(h, s * 0.4, 90),
    '--primary': marca,
    // Contorno de foco na própria cor (o tom claro ficava com 1,5:1 sobre o branco)
    '--ring': marca,
    '--border': tom(h, Math.min(s, 35), 87),
    '--input': tom(h, Math.min(s, 35), 87),
    '--muted': tom(h, Math.min(s, 30), 95),
    '--secondary': tom(h, s * 0.4, 90),
    '--accent': tom(h, s * 0.4, 90),
  }
}

/** As mesmas variáveis como estilo de um elemento (React). */
export function estiloDaCor(cor: string | null | undefined): CSSProperties | undefined {
  const valida = normalizarCor(cor)
  return valida ? (variaveisDaCor(valida) as CSSProperties) : undefined
}

/** Um tom da cor como CSS ("hsl(211, 58%, 30%)"), para e-mails e imagens geradas. */
export function tomDaCor(cor: string | null | undefined, variavel: keyof ReturnType<typeof variaveisDaCor> | string): string {
  const valor = variaveisDaCor(normalizarCor(cor) ?? COR_CALMARCA)[variavel] ?? variaveisDaCor(COR_CALMARCA)['--brand']
  return `hsl(${valor.replace(/ /g, ', ')})`
}
