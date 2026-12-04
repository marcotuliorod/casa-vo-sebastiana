// Aceite dos termos de uso e da política de privacidade por quem administra um
// negócio (tabela aceites_termos). Vale para a pessoa (o e-mail), seja qual for o
// negócio aberto no painel, e é pedido de novo a cada nova versão dos textos.
// Fica fora da barreira por negócio: roda como operação geral.

import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { aceitesTermos } from '@/lib/db/schema'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'
import { normalizarEmail } from '@/lib/negocio/membros'
import { VERSAO_TERMOS } from './versao'

/** Quando esse e-mail aceitou a versão atual dos termos, ou null se ainda não aceitou. */
export async function aceiteDaVersaoAtual(email: string): Promise<Date | null> {
  const [linha] = await comoOperacaoGeral(() =>
    db
      .select({ aceitoEm: aceitesTermos.aceitoEm })
      .from(aceitesTermos)
      .where(and(eq(aceitesTermos.email, normalizarEmail(email)), eq(aceitesTermos.versao, VERSAO_TERMOS)))
      .limit(1)
  )
  return linha?.aceitoEm ?? null
}

/** Guarda o aceite da versão atual. Aceitar de novo a mesma versão mantém a data do primeiro aceite. */
export async function registrarAceite(email: string): Promise<void> {
  await comoOperacaoGeral(() =>
    db
      .insert(aceitesTermos)
      .values({ email: normalizarEmail(email), versao: VERSAO_TERMOS })
      .onConflictDoNothing()
  )
}
