// Quem pode entrar no painel pelo link de login: a plataforma (ADMIN_EMAILS) ou quem
// administra algum negócio (lib/negocio/membros.ts). Fica separado para o envio do
// link (link-email.ts) e o callback do Auth.js (config.ts) usarem a mesma regra.

import { emailAutorizado } from './emails'
import { negociosDoMembro } from '@/lib/negocio/membros'

export async function podeEntrarNoPainel(email: string | null | undefined): Promise<boolean> {
  // Consulta o banco sempre, mesmo para a plataforma: o tempo não diferencia os casos
  const membro = (await negociosDoMembro(email)).length > 0
  return emailAutorizado(email) || membro
}
