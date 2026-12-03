// Repasse do e-mail de contato: o Resend recebe as mensagens enviadas ao e-mail de
// contato da Casa (ex.: lgpd@dominio) e avisa o site por webhook; o site busca a
// mensagem na API do Resend e a reenvia para o "e-mail para repasse" do painel.
// Sem segredo de webhook: o aviso só traz o id, e a mensagem é lida com a nossa
// RESEND_API_KEY, então um aviso falso não tem o que repassar.

import { escapeHtml } from '@/lib/email/templates'
import type { EmailMontado } from '@/lib/email/cliente'

export interface EmailRecebido {
  id: string
  from: string
  to: string[]
  received_for?: string[] | null
  subject: string | null
  text: string | null
  html: string | null
  created_at?: string
  headers?: Record<string, string> | null
  attachments?: unknown[] | null
}

const dominio = (email: string) => email.split('@')[1]?.toLowerCase() ?? ''

/** Extrai o endereço de "Nome <a@b.com>" ou devolve o próprio valor. */
export function enderecoDe(valor: string): string {
  return (valor.match(/<([^>]+)>/)?.[1] ?? valor).trim().toLowerCase()
}

/**
 * Para onde repassar, ou o motivo de não repassar. Só repassa o que foi enviado
 * ao e-mail de contato, e nunca para o mesmo domínio (evita repasse em círculo).
 */
export function destinoDoRepasse(
  recebido: Pick<EmailRecebido, 'to' | 'received_for'>,
  contato: string | null,
  repasse: string | null
): { destino: string } | { motivo: string } {
  if (!contato) return { motivo: 'sem e-mail de contato' }
  if (!repasse) return { motivo: 'sem e-mail para repasse' }
  const alvo = contato.toLowerCase()
  const destinatarios = [...(recebido.to ?? []), ...(recebido.received_for ?? [])].map(enderecoDe)
  if (!destinatarios.includes(alvo)) return { motivo: 'não foi enviado ao e-mail de contato' }
  if (dominio(repasse) === dominio(alvo)) return { motivo: 'repasse no mesmo domínio do contato' }
  return { destino: repasse.toLowerCase() }
}

/** Monta a mensagem repassada: um cabeçalho curto e o conteúdo original. */
export function montarRepasse(recebido: EmailRecebido, contato: string): EmailMontado {
  const remetente = recebido.headers?.from || recebido.from
  const assuntoOriginal = recebido.subject?.trim() || '(sem assunto)'
  const anexos = recebido.attachments?.length ?? 0
  const avisoAnexos = anexos
    ? `A mensagem tinha ${anexos} anexo(s), que não foram repassados. Peça para reenviar, se precisar.`
    : ''
  const linhas = [
    `Mensagem recebida em ${contato}.`,
    `De: ${remetente}`,
    'Para responder, use "Responder": a resposta vai direto para quem escreveu.',
    avisoAnexos,
  ].filter(Boolean)

  const corpoTexto = recebido.text?.trim() || '(mensagem sem texto)'
  const corpoHtml = recebido.html?.trim()
    ? recebido.html
    : `<pre style="white-space:pre-wrap;font-family:inherit">${escapeHtml(corpoTexto)}</pre>`

  return {
    assunto: `[Contato do site] ${assuntoOriginal}`,
    texto: `${linhas.join('\n')}\n\n---\n\n${corpoTexto}`,
    html:
      `<div style="font-family:sans-serif;font-size:13px;color:#555;border-bottom:1px solid #ddd;padding-bottom:8px;margin-bottom:12px">` +
      linhas.map((l) => `<p style="margin:0 0 4px">${escapeHtml(l)}</p>`).join('') +
      `</div>${corpoHtml}`,
  }
}
