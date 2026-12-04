// Para quem vão os avisos de novo agendamento e de cancelamento do negócio atual:
// os donos cadastrados (lib/negocio/membros.ts) e, no negócio padrão, também a
// lista ADMIN_EMAIL_NOTIFICACOES do servidor (como era antes do cadastro de donos).

import { listaDeEmails } from '@/lib/email/cliente'
import { negocioPadraoId } from './contexto'
import { negocioAtual } from './atual'
import { emailsDosDonos } from './membros'

export async function emailsDeAviso(): Promise<string[]> {
  const negocioId = await negocioAtual()
  const emails = await emailsDosDonos(negocioId)
  if (negocioId === negocioPadraoId()) emails.push(...listaDeEmails(process.env.ADMIN_EMAIL_NOTIFICACOES))
  return [...new Set(emails.map((e) => e.trim().toLowerCase()))]
}
