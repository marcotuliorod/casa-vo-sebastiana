// Fim da conta de um negócio (termos de uso, item 10): depois de desligado — pela
// plataforma ou pelo fim de uma assinatura cancelada — o dono ainda entra no painel
// por PRAZO_EXPORTACAO_DIAS, só para baixar os dados em planilha (/admin/exportar).
// Passado o prazo, o acesso termina. PRAZO_EXCLUSAO_DIAS depois de desligado, o
// negócio e todos os dados dele são apagados de vez (lib/negocio/exclusao.ts, no cron).
//
// Este arquivo não consulta o banco: só as regras de prazo, para servir ao painel,
// ao login e ao cron.

export const PRAZO_EXPORTACAO_DIAS = 30
export const PRAZO_EXCLUSAO_DIAS = 90

const DIA_MS = 24 * 60 * 60 * 1000

/** Até quando o dono pode baixar os dados de um negócio desligado em `desligadoEm`. */
export function exportarAte(desligadoEm: Date): Date {
  return new Date(desligadoEm.getTime() + PRAZO_EXPORTACAO_DIAS * DIA_MS)
}

/** Início da janela: negócios desligados depois deste momento ainda podem ser exportados. */
export function inicioDaJanelaDeExportacao(agora: Date = new Date()): Date {
  return new Date(agora.getTime() - PRAZO_EXPORTACAO_DIAS * DIA_MS)
}

/** Quando os dados de um negócio desligado em `desligadoEm` são apagados. */
export function apagarEm(desligadoEm: Date): Date {
  return new Date(desligadoEm.getTime() + PRAZO_EXCLUSAO_DIAS * DIA_MS)
}

/** Negócios desligados antes deste momento já podem ser apagados. */
export function limiteDeExclusao(agora: Date = new Date()): Date {
  return new Date(agora.getTime() - PRAZO_EXCLUSAO_DIAS * DIA_MS)
}

export type SituacaoDoNegocio =
  /** Em uso: painel completo */
  | { tipo: 'ativo' }
  /** Desligado há menos de PRAZO_EXPORTACAO_DIAS: só a exportação */
  | { tipo: 'exportacao'; ate: Date }
  /** Desligado há mais tempo (ou sem data): sem acesso */
  | { tipo: 'encerrado' }

export function situacaoDoNegocio(
  negocio: { ativo: boolean; desligadoEm: Date | null },
  agora: Date = new Date()
): SituacaoDoNegocio {
  if (negocio.ativo) return { tipo: 'ativo' }
  if (!negocio.desligadoEm) return { tipo: 'encerrado' }
  const ate = exportarAte(negocio.desligadoEm)
  return ate > agora ? { tipo: 'exportacao', ate } : { tipo: 'encerrado' }
}

/**
 * Se a assinatura cancelada já chegou ao fim (o período pago acabou) e o negócio
 * deve ser desligado agora. Sem período pago (cancelada antes do primeiro pagamento),
 * o negócio volta a ficar como quem nunca assinou: não desliga.
 */
export function assinaturaTerminou(
  assinatura: { situacao: string; pagoAte: string | null; encerradaEm: Date | null },
  hoje: string
): boolean {
  if (assinatura.situacao !== 'cancelada' || assinatura.encerradaEm) return false
  return assinatura.pagoAte !== null && assinatura.pagoAte <= hoje
}
