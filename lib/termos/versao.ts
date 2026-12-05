// Versão dos termos de uso e da política de privacidade da Calmarca (páginas /termos
// e /termos/privacidade). Quem administra um negócio aceita os dois textos no
// primeiro acesso ao painel; o aceite fica guardado com a versão e a data
// (lib/termos/aceite.ts). Ao mudar qualquer um dos textos, mude a versão e a data:
// todo mundo volta a ver a tela de aceite no próximo acesso.

export const VERSAO_TERMOS = '0.5'
export const DATA_TERMOS = '2026-12-05'

/** Versão provisória: o texto ainda passa pela revisão de um advogado. */
export const TERMOS_PROVISORIOS = true

/** Contato da Calmarca para suporte e dúvidas sobre os termos. */
export const EMAIL_CALMARCA = 'calmarca.agenda@gmail.com'

/**
 * Contato da Calmarca para assuntos de dados pessoais (LGPD). Não tem caixa própria: o
 * Resend recebe e o site repassa para EMAIL_CALMARCA (app/api/webhooks/resend). O contato
 * LGPD da Casa é outro e fica no painel dela.
 */
export const EMAIL_LGPD = 'lgpd@calmarca.com'

/** Encarregado pelo tratamento de dados pessoais da Calmarca (decidido pelo Marco em 05/12/2026). */
export const ENCARREGADO_LGPD = 'Marco Túlio Rodrigues de Medeiros'

export const MENSAGEM_ACEITE =
  'Para continuar, marque a caixa confirmando que você leu e aceita os termos de uso e a política de privacidade.'
