// Pedidos do cliente sobre os próprios dados (LGPD, art. 18): pelo "Meus agendamentos",
// depois de entrar pelo link enviado ao e-mail, o cliente vê os dados que o negócio tem
// dele e pode pedir correção ou exclusão. O pedido fica registrado e vai para o painel do
// negócio, que é o controlador e decide; a Calmarca só guarda e encaminha (operadora).
//
// Este arquivo não consulta o banco: só as regras, para servir à página, ao painel e aos testes.

/** Prazo para o negócio responder (LGPD, art. 19, II: até 15 dias). */
export const PRAZO_RESPOSTA_DIAS = 15

export const TIPOS_PEDIDO = ['correcao', 'exclusao'] as const
export type TipoPedido = (typeof TIPOS_PEDIDO)[number]

export const SITUACOES_PEDIDO = ['aberto', 'atendido'] as const
export type SituacaoPedido = (typeof SITUACOES_PEDIDO)[number]

export const NOME_TIPO: Record<TipoPedido, string> = {
  correcao: 'Correção de dados',
  exclusao: 'Exclusão de dados',
}

/** Tamanho máximo do texto do pedido. */
export const MAX_MENSAGEM = 1000

const DIA_MS = 24 * 60 * 60 * 1000

/** Até quando o negócio deve responder um pedido feito em `criadoEm`. */
export function prazoDoPedido(criadoEm: Date): Date {
  return new Date(criadoEm.getTime() + PRAZO_RESPOSTA_DIAS * DIA_MS)
}

/** Pedido em aberto com o prazo já vencido. */
export function pedidoAtrasado(
  pedido: { situacao: string; criadoEm: Date },
  agora: Date = new Date()
): boolean {
  return pedido.situacao === 'aberto' && prazoDoPedido(pedido.criadoEm) < agora
}
