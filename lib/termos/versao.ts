// Versão dos termos de uso e da política de privacidade da Calmarca (páginas /termos
// e /termos/privacidade). Quem administra um negócio aceita os dois textos no
// primeiro acesso ao painel; o aceite fica guardado com a versão e a data
// (lib/termos/aceite.ts). Ao mudar qualquer um dos textos, mude a versão e a data:
// todo mundo volta a ver a tela de aceite no próximo acesso.

export const VERSAO_TERMOS = '0.10'
export const DATA_TERMOS = '2026-12-11'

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

/**
 * Endereço de onde saem os e-mails da Calmarca e dos negócios dela (o domínio
 * calmarca.com está verificado no Resend). Não tem caixa própria: o que chega nele
 * vai para EMAIL_CALMARCA.
 */
export const EMAIL_CONTATO_CALMARCA = 'contato@calmarca.com'

/** Remetente da Calmarca e dos negócios dela (lib/email/cliente.ts). A Casa usa EMAIL_FROM. */
export const REMETENTE_CALMARCA = `Calmarca <${EMAIL_CONTATO_CALMARCA}>`

/**
 * Setor que atende os pedidos sobre dados pessoais. O Marco pediu nome de setor, e não de
 * pessoa (05/12/2026): como agente de pequeno porte, a Calmarca está dispensada de indicar
 * encarregado (Resolução CD/ANPD nº 2/2022, art. 11) e mantém só o canal. Se um dia indicar
 * um encarregado, a Resolução CD/ANPD nº 18/2024 exige publicar o nome dele.
 */
export const SETOR_PRIVACIDADE = 'Privacidade e Proteção de Dados da Calmarca'

export const MENSAGEM_ACEITE =
  'Para continuar, marque a caixa confirmando que você leu e aceita os termos de uso e a política de privacidade.'
