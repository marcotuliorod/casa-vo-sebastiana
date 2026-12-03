// Negócio atual (SaaS): todas as consultas e gravações valem para ele.
//
// De onde vem o negócio atual (ver lib/negocio/atual.ts):
//   1. de um trecho comNegocio(id, ...): o cron (que passa por todos os negócios)
//      e os testes;
//   2. do endereço da requisição (agenda.mtrm.tech/<slug>/..., lib/negocio/rotas.ts);
//   3. do negócio padrão do servidor: NEGOCIO_PADRAO_ID no .env, ou a Casa.
//
// O banco recebe esse negócio em cada consulta (app.negocio_id, ver
// lib/db/isolamento.ts) e, com ele, aplica as próprias regras (migração 0009).
// doNegocio() e negocioDaConsulta() usam esse mesmo valor, então código e banco
// nunca discordam sobre qual é o negócio. comoOperacaoGeral() é a única saída
// dessa regra, para manutenção que vale para todos os negócios de uma vez.

import { AsyncLocalStorage } from 'node:async_hooks'
import { sql, type SQL } from 'drizzle-orm'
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

/**
 * Executa `fn` sem a barreira de negócio do banco, enxergando todos os negócios.
 * Só para manutenção que vale para todos (ex.: apagar registros de e-mail antigos).
 */
export function comoOperacaoGeral<T>(fn: () => T | PromiseLike<T>): Promise<T> {
  return operacaoGeral.run(true, async () => await fn())
}

/** Negócio de um trecho comNegocio() em andamento, se houver. */
export function negocioDoTrechoId(): string | undefined {
  return negocioDoTrecho.getStore()
}

export function emOperacaoGeral(): boolean {
  return operacaoGeral.getStore() === true
}

/** Negócio de quem acessa sem endereço de negócio: NEGOCIO_PADRAO_ID ou a Casa. */
export function negocioPadraoId(): string {
  return process.env.NEGOCIO_PADRAO_ID?.trim() || NEGOCIO_CASA_ID
}

/** Negócio da consulta em andamento, como o banco o recebeu (app.negocio_id). */
export function negocioDaConsulta(): SQL {
  return sql`nullif(current_setting('app.negocio_id', true), '')::uuid`
}

/** Condição "linha do negócio atual", para somar ao where de qualquer tabela com negocio_id. */
export function doNegocio(tabela: { negocioId: PgColumn }): SQL {
  return sql`${tabela.negocioId} = ${negocioDaConsulta()}`
}
