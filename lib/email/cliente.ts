// Cliente mínimo da API do Resend para os e-mails transacionais
// (confirmações, lembretes, cancelamentos e avisos à Casa).
// O magic link do login usa o provider do Auth.js (lib/auth/link-email.ts).

import { EMAIL_CALMARCA, REMETENTE_CALMARCA } from '@/lib/termos/versao'

export interface EmailMontado {
  assunto: string
  texto: string
  html: string
  /** Nome que aparece como remetente (o do negócio); vazio = o nome de EMAIL_FROM. */
  remetenteNome?: string
  /**
   * E-mail do negócio padrão do servidor (a Casa): sai de EMAIL_FROM (agenda.mtrm.tech).
   * Os outros (Calmarca e os negócios dela) saem do remetente da Calmarca.
   */
  doNegocioPadrao?: boolean
  /** Para onde vão as respostas (ex.: o contato do negócio). Vazio = o padrão de enviarEmail. */
  responderPara?: string | null
}

export interface ResultadoEnvioEmail {
  sucesso: boolean
  idMensagem?: string
  erro?: string
}

/** Remetente: EMAIL_FROM, ou o mesmo do login (AUTH_EMAIL_FROM) se não houver um próprio. */
function remetente(): string | undefined {
  return process.env.EMAIL_FROM || process.env.AUTH_EMAIL_FROM || undefined
}

/**
 * Remetente com o nome do negócio no lugar do nome de EMAIL_FROM, mantendo o
 * endereço (o domínio verificado no Resend é o mesmo para todos os negócios):
 * "Casa <contato@site>" + "Estúdio Luz" vira "Estúdio Luz" <contato@site>.
 */
export function remetenteComNome(from: string, nome: string | null | undefined): string {
  const limpo = (nome ?? '').replace(/[\r\n"<>\\]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80)
  if (!limpo) return from
  const endereco = from.match(/<([^>]+)>/)?.[1]?.trim() ?? from.trim()
  return `"${limpo}" <${endereco}>`
}

/**
 * Remetente da Calmarca e dos negócios dela: EMAIL_FROM_CALMARCA, ou contato@calmarca.com
 * (domínio verificado no Resend). A Casa continua com EMAIL_FROM, no endereço dela.
 */
export function remetenteDaCalmarca(): string {
  return process.env.EMAIL_FROM_CALMARCA?.trim() || REMETENTE_CALMARCA
}

/**
 * Para onde vão as respostas quando o e-mail não define um endereço: na Casa, EMAIL_REPLY_TO (se houver);
 * nos outros, o contato da Calmarca, para nenhuma resposta se perder.
 */
function responderPadrao(email: EmailMontado): string | undefined {
  if (email.doNegocioPadrao) return process.env.EMAIL_REPLY_TO?.trim() || undefined
  return EMAIL_CALMARCA
}

export function emailConfigurado(): boolean {
  return Boolean(process.env.RESEND_API_KEY && remetente())
}

/** Separa uma lista "a@x.com, b@y.com" em endereços. */
export function listaDeEmails(valor: string | null | undefined): string[] {
  return (valor ?? '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean)
}

export const TIMEOUT_RESEND_MS = 8000

/**
 * Envia um e-mail. Lança se o envio não estiver configurado (sem chave ou remetente);
 * falhas da API voltam como { sucesso: false }.
 */
export async function enviarEmail(
  para: string[],
  email: EmailMontado,
  opcoes: {
    responderPara?: string
    /** Remetente completo no lugar de EMAIL_FROM ("Nome <a@dominio>"); o domínio precisa estar verificado no Resend. */
    remetente?: string
  } = {}
): Promise<ResultadoEnvioEmail> {
  const apiKey = process.env.RESEND_API_KEY
  const from = opcoes.remetente || (email.doNegocioPadrao ? remetente() : remetenteDaCalmarca())
  if (!apiKey || !from) {
    throw new Error('E-mail: configure RESEND_API_KEY e EMAIL_FROM no .env')
  }

  const replyTo = opcoes.responderPara || email.responderPara || responderPadrao(email)

  // Sem limite, um Resend lento prende o formulário do consulente; o erro cai na fila de reenvio.
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(TIMEOUT_RESEND_MS),
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: remetenteComNome(from, email.remetenteNome),
      to: para,
      subject: email.assunto,
      html: email.html,
      text: email.texto,
      ...(replyTo ? { reply_to: replyTo } : {}),
    }),
  })

  const corpo = (await res.json().catch(() => ({}))) as { id?: string; message?: string; name?: string }
  if (!res.ok) {
    return { sucesso: false, erro: corpo.message ?? corpo.name ?? `HTTP ${res.status}` }
  }
  return { sucesso: true, idMensagem: corpo.id }
}
