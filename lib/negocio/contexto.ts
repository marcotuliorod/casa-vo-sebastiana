// Negócio atual (SaaS): todas as consultas e gravações filtram por ele.
//
// Hoje o sistema atende um negócio só, a Casa de Vó Sebastiana (nº 1, criada na
// migração 0008), então o negócio atual é ela, ou o de NEGOCIO_PADRAO_ID no .env.
// Quando cada negócio tiver o próprio endereço, a escolha passa a vir do endereço
// da requisição, sem mudar quem chama negocioAtualId().
//
// comNegocio() roda um trecho como se fosse de outro negócio: usado pelo cron
// (que passa por todos os negócios) e pelos testes de isolamento.
//
// O banco confere o mesmo negócio por conta própria (migração 0009 e
// lib/db/isolamento.ts). comoOperacaoGeral() é a única saída dessa regra, para
// tarefas de manutenção que valem para todos os negócios de uma vez.

import { AsyncLocalStorage } from 'node:async_hooks'
import { eq } from 'drizzle-orm'
import type { PgColumn } from 'drizzle-orm/pg-core'

/** Casa de Vó Sebastiana: o negócio nº 1. O mesmo id está na migração 0008 e no seed.sql. */
export const NEGOCIO_CASA_ID = '00000000-0000-4000-8000-000000000001'

const negocioDoTrecho = new AsyncLocalStorage<string>()
const operacaoGeral = new AsyncLocalStorage<true>()

/**
 * Executa `fn` com `negocioId` como negócio atual (inclusive nas partes assíncronas).
 * O resultado é aguardado dentro do trecho: consultas do Drizzle só rodam quando
 * aguardadas, e precisam rodar ainda com o negócio certo.
 */
export function comNegocio<T>(negocioId: string, fn: () => T | PromiseLike<T>): Promise<T> {
  return negocioDoTrecho.run(negocioId, async () => await fn())
}

export function negocioAtualId(): string {
  return negocioDoTrecho.getStore() ?? (process.env.NEGOCIO_PADRAO_ID?.trim() || NEGOCIO_CASA_ID)
}

/** Condição "linha do negócio atual", para somar ao where de qualquer tabela com negocio_id. */
export function doNegocio(tabela: { negocioId: PgColumn }) {
  return eq(tabela.negocioId, negocioAtualId())
}

/**
 * Executa `fn` sem a barreira de negócio do banco, enxergando todos os negócios.
 * Só para manutenção que vale para todos (ex.: apagar registros de e-mail antigos).
 */
export function comoOperacaoGeral<T>(fn: () => T | PromiseLike<T>): Promise<T> {
  return operacaoGeral.run(true, async () => await fn())
}

/** Negócio que o banco deve impor na próxima consulta; `null` numa operação geral. */
export function negocioParaOBanco(): string | null {
  return operacaoGeral.getStore() ? null : negocioAtualId()
}
