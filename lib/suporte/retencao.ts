// Retenção (LGPD) dos chamados e dos erros, rodada pelo cron de hora em hora:
// - imagem da tela: apagada RETENCAO_PRINT_DIAS depois de o chamado ser resolvido;
// - chamado resolvido: apagado RETENCAO_CHAMADO_DIAS depois;
// - erro do sistema: apagado RETENCAO_ERRO_DIAS depois da última vez em que aconteceu.

import { and, isNotNull, lt } from 'drizzle-orm'
import { db } from '@/lib/db'
import { chamados, errosSistema } from '@/lib/db/schema'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'
import { RETENCAO_CHAMADO_DIAS, RETENCAO_PRINT_DIAS } from './chamados'

export const RETENCAO_ERRO_DIAS = 90
const DIA_MS = 24 * 60 * 60 * 1000

export async function limparSuporteAntigo(agora = new Date()): Promise<number> {
  const antes = (dias: number) => new Date(agora.getTime() - dias * DIA_MS)
  return comoOperacaoGeral(async () => {
    const prints = await db
      .update(chamados)
      .set({ printImagem: null, printTipo: null })
      .where(and(isNotNull(chamados.printImagem), lt(chamados.resolvidoEm, antes(RETENCAO_PRINT_DIAS))))
      .returning({ id: chamados.id })
    const resolvidos = await db
      .delete(chamados)
      .where(lt(chamados.resolvidoEm, antes(RETENCAO_CHAMADO_DIAS)))
      .returning({ id: chamados.id })
    const erros = await db
      .delete(errosSistema)
      .where(lt(errosSistema.ultimoEm, antes(RETENCAO_ERRO_DIAS)))
      .returning({ id: errosSistema.id })
    return prints.length + resolvidos.length + erros.length
  })
}
