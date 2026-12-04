// Quem administra cada negócio (tabela membros_negocio). Entrada por convite: a
// plataforma cadastra o negócio e o e-mail do dono, que então entra com o link de acesso.
// Estas consultas valem para todos os negócios (são lidas no login, antes de haver
// negócio atual), por isso rodam como operação geral.

import { and, asc, eq, gt, or } from 'drizzle-orm'
import { db } from '@/lib/db'
import { membrosNegocio, negocios } from '@/lib/db/schema'
import { comoOperacaoGeral } from './contexto'
import { inicioDaJanelaDeExportacao, situacaoDoNegocio } from './encerramento'

export type NegocioDoPainel = {
  id: string
  nome: string
  slug: string
  ativo: boolean
  /** Negócio desligado que o dono só pode abrir para baixar os dados, até esta data; null = painel completo */
  exportarAte: Date | null
}

const colunas = {
  id: negocios.id,
  nome: negocios.nome,
  slug: negocios.slug,
  ativo: negocios.ativo,
  desligadoEm: negocios.desligadoEm,
}

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase()
}

/**
 * Negócios que esse e-mail administra, em ordem de nome: os ativos e os desligados
 * há menos de PRAZO_EXPORTACAO_DIAS (esses só para baixar os dados, lib/negocio/encerramento.ts).
 */
export async function negociosDoMembro(email: string | null | undefined): Promise<NegocioDoPainel[]> {
  if (!email) return []
  const agora = new Date()
  const linhas = await comoOperacaoGeral(() =>
    db
      .select(colunas)
      .from(membrosNegocio)
      .innerJoin(negocios, eq(negocios.id, membrosNegocio.negocioId))
      .where(
        and(
          eq(membrosNegocio.email, normalizarEmail(email)),
          or(eq(negocios.ativo, true), gt(negocios.desligadoEm, inicioDaJanelaDeExportacao(agora)))
        )
      )
      .orderBy(asc(negocios.nome))
  )
  return linhas.flatMap(({ desligadoEm, ...n }) => {
    const situacao = situacaoDoNegocio({ ativo: n.ativo, desligadoEm }, agora)
    if (situacao.tipo === 'encerrado') return []
    return [{ ...n, exportarAte: situacao.tipo === 'exportacao' ? situacao.ate : null }]
  })
}

/** Todos os negócios (para a plataforma, que abre qualquer um com o painel completo), em ordem de nome. */
export async function todosOsNegocios(): Promise<(NegocioDoPainel & { desligadoEm: Date | null })[]> {
  const linhas = await comoOperacaoGeral(() => db.select(colunas).from(negocios).orderBy(asc(negocios.nome)))
  return linhas.map((n) => ({ ...n, exportarAte: null }))
}

/** E-mails de quem administra o negócio (para os avisos de novo agendamento). */
export async function emailsDosDonos(negocioId: string): Promise<string[]> {
  const linhas = await comoOperacaoGeral(() =>
    db
      .select({ email: membrosNegocio.email })
      .from(membrosNegocio)
      .where(eq(membrosNegocio.negocioId, negocioId))
      .orderBy(asc(membrosNegocio.criadoEm))
  )
  return linhas.map((l) => l.email)
}
