// Planilha em CSV que abre direto no Excel e no Google Planilhas em português:
// separador ";" (a vírgula é o separador decimal no Brasil), BOM para os acentos
// e quebras de linha CRLF.

export type Celula = string | number | boolean | null | undefined

const BOM = '﻿'

/**
 * Texto de uma célula, com aspas quando precisa. Célula que começa com = + - @
 * ganha um apóstrofo na frente: sem ele, o Excel trataria o que um cliente digitou
 * (nome, observação) como fórmula ao abrir a planilha.
 */
export function celulaCsv(valor: Celula): string {
  if (valor === null || valor === undefined) return ''
  let texto = typeof valor === 'boolean' ? (valor ? 'sim' : 'não') : String(valor)
  if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`
  if (/[";\r\n]/.test(texto)) texto = `"${texto.replace(/"/g, '""')}"`
  return texto
}

export function paraCsv(cabecalho: string[], linhas: Celula[][]): string {
  return BOM + [cabecalho, ...linhas].map((linha) => linha.map(celulaCsv).join(';')).join('\r\n') + '\r\n'
}
