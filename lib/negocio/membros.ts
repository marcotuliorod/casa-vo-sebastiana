// Quem administra cada negócio (tabela membros_negocio). Entrada por convite: a
// plataforma cadastra o negócio e o e-mail do dono, que então entra com o link de acesso.
// Estas consultas valem para todos os negócios (são lidas no login, antes de haver
// negócio atual), por isso rodam como operação geral.

import { and, asc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { membrosNegocio, negocios } from '@/lib/db/schema'
import { comoOperacaoGeral } from './contexto'

export type NegocioDoPainel = { id: string; nome: string; slug: string; ativo: boolean }

export function normalizarEmail(email: string): string {
  return email.trim().toLowerCase()
}

/** Negócios ativos que esse e-mail administra, em ordem de nome. */
export function negociosDoMembro(email: string | null | undefined): Promise<NegocioDoPainel[]> {
  if (!email) return Promise.resolve([])
  return comoOperacaoGeral(() =>
    db
      .select({ id: negocios.id, nome: negocios.nome, slug: negocios.slug, ativo: negocios.ativo })
      .from(membrosNegocio)
      .innerJoin(negocios, eq(negocios.id, membrosNegocio.negocioId))
      .where(and(eq(membrosNegocio.email, normalizarEmail(email)), eq(negocios.ativo, true)))
      .orderBy(asc(negocios.nome))
  )
}

/** Todos os negócios (para a plataforma), em ordem de nome. */
export function todosOsNegocios(): Promise<NegocioDoPainel[]> {
  return comoOperacaoGeral(() =>
    db
      .select({ id: negocios.id, nome: negocios.nome, slug: negocios.slug, ativo: negocios.ativo })
      .from(negocios)
      .orderBy(asc(negocios.nome))
  )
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
