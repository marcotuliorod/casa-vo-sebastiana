// Se a agenda pública do negócio atual está suspensa por atraso na mensalidade
// (regras em lib/negocio/suspensao.ts). Usado pelas páginas públicas e pelas ações
// que criam agendamentos; o painel usa lib/auth/admin.ts.

import { cache } from 'react'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { assinaturas } from '@/lib/db/schema'
import { hojeBr } from '@/lib/utils/date'
import { comoOperacaoGeral, negocioPadraoId } from './contexto'
import { negocioAtual } from './atual'
import { situacaoDaCobranca } from './suspensao'

export const MENSAGEM_AGENDA_SUSPENSA =
  'A agenda online está temporariamente indisponível. Para agendar ou remarcar, entre em contato diretamente com quem vai atender você.'

/** true quando o negócio está suspenso. O negócio principal do site nunca é. */
export async function negocioSuspenso(negocioId: string): Promise<boolean> {
  if (negocioId === negocioPadraoId()) return false
  const [linha] = await comoOperacaoGeral(() =>
    db
      .select({ situacao: assinaturas.situacao, atrasadaDesde: assinaturas.atrasadaDesde })
      .from(assinaturas)
      .where(eq(assinaturas.negocioId, negocioId))
      .limit(1)
  )
  return situacaoDaCobranca(linha, hojeBr()).tipo === 'suspensa'
}

/** O negócio atual está suspenso? (uma consulta por requisição) */
export const agendaSuspensa = cache(async (): Promise<boolean> => negocioSuspenso(await negocioAtual()))
