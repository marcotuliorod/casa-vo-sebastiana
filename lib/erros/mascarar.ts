// Limpeza dos erros antes de gravar: nada de dado pessoal nem código de acesso.
// Sem dependências de servidor (também é usada nos testes).

import { createHash } from 'node:crypto'

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g
// Códigos longos (tokens dos links, ids, chaves): letras e números juntos, 16 ou mais
const CODIGO = /\b(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{16,}\b/g
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/gi
// Telefones, CPFs, documentos e outros números com 6 dígitos ou mais
const NUMERO_LONGO = /\d[\d.\-/() ]{4,}\d/g
// Valores entre parênteses que o Postgres mostra nos erros: (email)=(fulano@...)
const VALOR_PG = /\)=\([^)]*\)/g

export const LIMITE_MENSAGEM = 500
export const LIMITE_DETALHE = 3000

/** Tira e-mails, códigos, ids e números longos de um texto de erro. */
export function mascarar(texto: string, limite = LIMITE_MENSAGEM): string {
  return texto
    .replace(VALOR_PG, ')=(…)')
    .replace(EMAIL, '[e-mail]')
    .replace(UUID, '[id]')
    .replace(CODIGO, '[código]')
    .replace(NUMERO_LONGO, '[número]')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, limite)
}

/** Pilha do erro mascarada, sem as linhas de dentro das bibliotecas. */
export function mascararPilha(pilha: string | undefined | null): string | null {
  if (!pilha) return null
  const linhas = pilha
    .split('\n')
    .filter((l) => !l.includes('node_modules') && !l.includes('node:internal'))
    .slice(0, 15)
    .map((l) => mascarar(l, 300))
  return linhas.join('\n').slice(0, LIMITE_DETALHE) || null
}

/**
 * Endereço da página sem a busca (?...), o fragmento (#...) e os trechos que dão
 * acesso a algo (tokens dos links de agendamento, do portal e do histórico).
 */
export function limparPagina(endereco: string | null | undefined): string | null {
  if (!endereco) return null
  let caminho = endereco.trim()
  try {
    caminho = new URL(caminho).pathname
  } catch {
    caminho = caminho.split(/[?#]/)[0]
  }
  if (!caminho.startsWith('/')) return null
  return (
    caminho
      .split('/')
      .map((trecho) => (/^(?=.*\d)[A-Za-z0-9_-]{16,}$/.test(trecho) ? ':codigo' : trecho))
      .join('/')
      .slice(0, 200) || '/'
  )
}

/**
 * Assinatura do erro: o mesmo erro, na mesma página, cai sempre na mesma linha.
 * Números soltos (linhas, contagens) não mudam a assinatura.
 */
export function assinaturaDoErro(origem: string, mensagem: string, pagina: string | null): string {
  const base = `${origem}|${mensagem.replace(/\d+/g, '#')}|${(pagina ?? '').replace(/\d+/g, '#')}`
  return createHash('sha256').update(base).digest('hex').slice(0, 32)
}
