// Quem administra cada negócio (tabela membros_negocio). Entrada por convite: a
// plataforma cadastra o negócio e o e-mail do dono, que então entra com o link de acesso.
// Estas consultas valem para todos os negócios (são lidas no login, antes de haver
// negócio atual), por isso rodam como operação geral.

import { and, asc, eq, gt, or } from 'drizzle-orm'
import { db } from '@/lib/db'
import { assinaturas, membrosNegocio, negocios } from '@/lib/db/schema'
import { hojeBr } from '@/lib/utils/date'
import { comoOperacaoGeral, negocioPadraoId } from './contexto'
import { inicioDaJanelaDeExportacao, situacaoDoNegocio } from './encerramento'
import { situacaoDaCobranca, type SituacaoDaCobranca } from './suspensao'

export type NegocioDoPainel = {
  id: string
  nome: string
  slug: string
  ativo: boolean
  /** Negócio desligado que o dono só pode abrir para baixar os dados, até esta data; null = painel completo */
  exportarAte: Date | null
  /** Atraso na mensalidade: aviso no painel ou, passado o prazo, suspensão (lib/negocio/suspensao.ts) */
  cobranca: SituacaoDaCobranca
}

const colunas = {
  id: negocios.id,
  nome: negocios.nome,
  slug: negocios.slug,
  ativo: negocios.ativo,
  desligadoEm: negocios.desligadoEm,
  situacaoAssinatura: assinaturas.situacao,
  atrasadaDesde: assinaturas.atrasadaDesde,
}

type Linha = {
  situacaoAssinatura: string | null
  atrasadaDesde: string | null
}

/** Situação da cobrança da linha; o negócio principal do site nunca é suspenso. */
function cobrancaDaLinha(id: string, linha: Linha, hoje: string): SituacaoDaCobranca {
  if (id === negocioPadraoId() || !linha.situacaoAssinatura) return { tipo: 'em-dia' }
  return situacaoDaCobranca({ situacao: linha.situacaoAssinatura, atrasadaDesde: linha.atrasadaDesde }, hoje)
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
  const hoje = hojeBr()
  const linhas = await comoOperacaoGeral(() =>
    db
      .select(colunas)
      .from(membrosNegocio)
      .innerJoin(negocios, eq(negocios.id, membrosNegocio.negocioId))
      .leftJoin(assinaturas, eq(assinaturas.negocioId, negocios.id))
      .where(
        and(
          eq(membrosNegocio.email, normalizarEmail(email)),
          or(eq(negocios.ativo, true), gt(negocios.desligadoEm, inicioDaJanelaDeExportacao(agora)))
        )
      )
      .orderBy(asc(negocios.nome))
  )
  return linhas.flatMap(({ desligadoEm, situacaoAssinatura, atrasadaDesde, ...n }) => {
    const situacao = situacaoDoNegocio({ ativo: n.ativo, desligadoEm }, agora)
    if (situacao.tipo === 'encerrado') return []
    return [
      {
        ...n,
        exportarAte: situacao.tipo === 'exportacao' ? situacao.ate : null,
        cobranca: cobrancaDaLinha(n.id, { situacaoAssinatura, atrasadaDesde }, hoje),
      },
    ]
  })
}

/** Todos os negócios (para a plataforma, que abre qualquer um com o painel completo), em ordem de nome. */
export async function todosOsNegocios(): Promise<(NegocioDoPainel & { desligadoEm: Date | null })[]> {
  const hoje = hojeBr()
  const linhas = await comoOperacaoGeral(() =>
    db
      .select(colunas)
      .from(negocios)
      .leftJoin(assinaturas, eq(assinaturas.negocioId, negocios.id))
      .orderBy(asc(negocios.nome))
  )
  // A plataforma abre qualquer negócio com o painel completo, mas vê o aviso de atraso
  return linhas.map(({ situacaoAssinatura, atrasadaDesde, ...n }) => ({
    ...n,
    exportarAte: null,
    cobranca: cobrancaDaLinha(n.id, { situacaoAssinatura, atrasadaDesde }, hoje),
  }))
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
