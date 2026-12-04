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

export type UsuarioDoPainel = AdminUser & {
  /**
   * O negócio aberto no painel foi desligado há menos de 30 dias: só pode baixar os
   * dados (/admin/exportar). Nunca vale para a plataforma.
   */
  soExportacao: boolean
}

// Quem pode entrar no painel, ou null. Autorizado: está na allowlist da plataforma, ou
// administra algum negócio ativo ou desligado há menos de 30 dias (conferido no banco a
// cada vez, então quem perde o acesso sai mesmo com o token antigo).
export async function getUsuarioDoPainel(): Promise<UsuarioDoPainel | null> {
  const session = await auth()
  const user = session?.user
  if (!user?.email) return null
  const base = { id: user.id ?? '', email: user.email }

  if (emailAutorizado(user.email)) return { ...base, plataforma: true, soExportacao: false }
  const negocios = await negociosDoMembro(user.email)
  if (negocios.length === 0) return null

  const completos = negocios.filter((n) => !n.exportarAte)
  let soExportacao = completos.length === 0
  if (completos.length > 0 && completos.length < negocios.length) {
    // Tem negócio em uso e negócio desligado: depende de qual está aberto no painel
    const { negocioDoPainel } = await import('@/lib/negocio/painel')
    const aberto = await negocioDoPainel()
    soExportacao = !completos.some((n) => n.id === aberto)
  }
  return { ...base, plataforma: false, soExportacao }
}

// Retorna o usuário com acesso completo ao painel, ou null. Quem só pode baixar os
// dados de um negócio desligado fica de fora: todas as telas e ações passam por aqui.
export async function getAdminUser(): Promise<AdminUser | null> {
  const usuario = await getUsuarioDoPainel()
  if (!usuario || usuario.soExportacao) return null
  return { id: usuario.id, email: usuario.email, plataforma: usuario.plataforma }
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
