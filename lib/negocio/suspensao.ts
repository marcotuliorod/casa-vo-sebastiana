// Suspensão por falta de pagamento (termos de uso, item 4): com mais de
// PRAZO_SUSPENSAO_DIAS dias de atraso na mensalidade, o negócio fica suspenso.
// Durante a suspensão, a página de agendamento sai do ar e o dono só entra nas
// telas Assinatura, Exportar dados e Relatar problema; nada é apagado. Quando o Asaas avisa que o
// pagamento entrou (app/api/webhooks/asaas), a assinatura volta a "ativa" e tudo
// volta a funcionar na hora, sem ninguém precisar fazer nada.
//
// A suspensão não é gravada no banco: sai da situação da assinatura e da data em
// que a cobrança venceu (assinaturas.atrasada_desde), conferidas a cada acesso.
// O negócio principal do site (a Casa) nunca é suspenso: quem decide é quem chama.
//
// Este arquivo não consulta o banco: só as regras de prazo.

import { addDays, format, parseISO } from 'date-fns'

export const PRAZO_SUSPENSAO_DIAS = 15

export type SituacaoDaCobranca =
  /** Sem atraso (ou sem assinatura): nada muda */
  | { tipo: 'em-dia' }
  /** Pagamento atrasado, ainda dentro do prazo: o sistema funciona, com aviso no painel */
  | { tipo: 'atrasada'; vencidaEm: string; suspendeEm: string }
  /** Atraso maior que o prazo: agenda fora do ar e painel só com Assinatura, Exportar dados e Relatar problema */
  | { tipo: 'suspensa'; vencidaEm: string; suspensaDesde: string }

/** Dia em que o negócio é suspenso, se a cobrança vencida em `vencidaEm` não for paga. */
export function suspendeEm(vencidaEm: string): string {
  return format(addDays(parseISO(vencidaEm), PRAZO_SUSPENSAO_DIAS + 1), 'yyyy-MM-dd')
}

/**
 * Situação da cobrança de um negócio no dia `hoje` (aaaa-mm-dd, horário de Brasília).
 * Conta o atraso guardado em atrasadaDesde, que só um pagamento confirmado apaga:
 * cancelar a assinatura ou contratar de novo não tira a suspensão (o fim da
 * assinatura cancelada segue em lib/negocio/encerramento.ts).
 */
export function situacaoDaCobranca(
  assinatura: { situacao: string; atrasadaDesde: string | null } | null | undefined,
  hoje: string
): SituacaoDaCobranca {
  if (!assinatura?.atrasadaDesde || assinatura.situacao === 'ativa') return { tipo: 'em-dia' }
  const vencidaEm = assinatura.atrasadaDesde
  const dia = suspendeEm(vencidaEm)
  return hoje >= dia
    ? { tipo: 'suspensa', vencidaEm, suspensaDesde: dia }
    : { tipo: 'atrasada', vencidaEm, suspendeEm: dia }
}
