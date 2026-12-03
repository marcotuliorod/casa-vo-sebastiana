// Negócios cadastrados no sistema (SaaS).

import { asc, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { negocios } from '@/lib/db/schema'

/** Ids dos negócios ativos — o cron passa por cada um. */
export async function listarIdsNegociosAtivos(): Promise<string[]> {
  const linhas = await db
    .select({ id: negocios.id })
    .from(negocios)
    .where(eq(negocios.ativo, true))
    .orderBy(asc(negocios.criadoEm))
  return linhas.map((l) => l.id)
}
