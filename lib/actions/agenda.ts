'use server'

// Liga e desliga a agenda separada por profissional do negócio aberto no painel.

import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { negocios } from '@/lib/db/schema'
import { verificarAdmin } from '@/lib/auth/admin'
import { mensagemErro } from '@/lib/db/errors'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'
import { negocioAtual } from '@/lib/negocio/atual'
import { assinaturaDoNegocio } from '@/lib/cobranca/assinatura'
import { podeTerAgendaPorProfissional } from '@/lib/negocio/agenda-plano'

export async function definirAgendaPorProfissional(ligar: boolean): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const negocioId = await negocioAtual()
  if (ligar && !podeTerAgendaPorProfissional(await assinaturaDoNegocio(negocioId))) {
    return { erro: 'A agenda separada por profissional faz parte do plano Espaço.' }
  }

  try {
    await comoOperacaoGeral(() =>
      db.update(negocios).set({ agendaPorProfissional: ligar }).where(eq(negocios.id, negocioId))
    )
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin', 'layout')
  revalidatePath('/agendar')
  return {}
}
