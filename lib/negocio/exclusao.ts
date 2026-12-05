// Exclusão definitiva (termos de uso): PRAZO_EXCLUSAO_DIAS depois de desligado, o
// negócio e todos os dados dele são apagados — clientes, agendamentos, eventos,
// profissionais, registros de e-mail, pedidos sobre dados, configurações, assinatura
// e quem administra.
// Roda no cron. Nunca apaga o negócio principal do site (a Casa) nem negócio ativo.

import { and, eq, inArray, isNotNull, lt, ne } from 'drizzle-orm'
import { db } from '@/lib/db'
import {
  agendamentos,
  clientes,
  configuracoesCasa,
  datasBloqueadas,
  emailQueue,
  eventos,
  gradeHorarios,
  logsEmail,
  mediuns,
  negocios,
  pedidosDados,
  recados,
} from '@/lib/db/schema'
import { NEGOCIO_CASA_ID, comoOperacaoGeral, negocioPadraoId } from './contexto'
import { limiteDeExclusao } from './encerramento'

/** Apaga os negócios desligados há mais de PRAZO_EXCLUSAO_DIAS. Devolve quantos apagou. */
export async function apagarNegociosEncerrados(agora: Date = new Date()): Promise<number> {
  return comoOperacaoGeral(() =>
    db.transaction(async (tx) => {
      const vencidos = await tx
        .select({ id: negocios.id })
        .from(negocios)
        .where(
          and(
            eq(negocios.ativo, false),
            isNotNull(negocios.desligadoEm),
            lt(negocios.desligadoEm, limiteDeExclusao(agora)),
            ne(negocios.id, NEGOCIO_CASA_ID),
            ne(negocios.id, negocioPadraoId())
          )
        )
        .for('update')
      const ids = vencidos.map((n) => n.id)
      if (ids.length === 0) return 0

      // Na ordem das ligações entre as tabelas (o banco não apaga em cascata a partir do negócio)
      const tabelas = [
        logsEmail,
        emailQueue,
        agendamentos,
        clientes,
        gradeHorarios,
        datasBloqueadas,
        eventos,
        recados,
        pedidosDados,
        mediuns,
        configuracoesCasa,
      ]
      for (const tabela of tabelas) {
        await tx.delete(tabela).where(inArray(tabela.negocioId, ids))
      }
      // A assinatura e quem administra saem junto com o negócio (cascata)
      const apagados = await tx.delete(negocios).where(inArray(negocios.id, ids)).returning({ id: negocios.id })
      return apagados.length
    })
  )
}
