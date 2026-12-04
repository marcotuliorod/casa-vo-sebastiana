// Helpers compartilhados de autorização admin — usados tanto pelo
// layout admin (gate de leitura) quanto pelas Server Actions (gate de mutação).

import { auth } from '@/lib/auth/config'
import { emailAutorizado } from './emails'
import { negociosDoMembro } from '@/lib/negocio/membros'

export { emailAutorizado }

type AdminUser = {
  id: string
  email: string | null | undefined
  /** Da plataforma (ADMIN_EMAILS): vê todos os negócios e cadastra novos */
  plataforma: boolean
}

// Retorna o usuário autenticado e autorizado, ou null. Autorizado: está na allowlist
// da plataforma, ou administra algum negócio ativo (conferido no banco a cada vez,
// então quem perde o acesso sai mesmo com o token antigo).
export async function getAdminUser(): Promise<AdminUser | null> {
  const session = await auth()
  const user = session?.user
  if (!user?.email) return null

  if (emailAutorizado(user.email)) return { id: user.id ?? '', email: user.email, plataforma: true }
  if ((await negociosDoMembro(user.email)).length > 0) {
    return { id: user.id ?? '', email: user.email, plataforma: false }
  }
  return null
}

// Para as telas e ações só da plataforma (cadastro de negócios).
export async function getUsuarioPlataforma(): Promise<AdminUser | null> {
  const user = await getAdminUser()
  return user?.plataforma ? user : null
}

// Usado pelas Server Actions: retorna mensagem de erro, ou null se autorizado.
export async function verificarAdmin(): Promise<string | null> {
  const user = await getAdminUser()
  return user ? null : 'Não autorizado.'
}
