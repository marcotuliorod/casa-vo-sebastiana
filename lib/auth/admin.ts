// Helpers compartilhados de autorização admin — usados tanto pelo
// layout admin (gate de leitura) quanto pelas Server Actions (gate de mutação).

import { auth } from '@/lib/auth/config'
import { emailAutorizado } from './emails'
import { negociosDoMembro } from '@/lib/negocio/membros'
import { aceiteDaVersaoAtual } from '@/lib/termos/aceite'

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
  /**
   * O negócio aberto no painel está suspenso por atraso na mensalidade: só entra em
   * Assinatura, Exportar dados e Relatar problema até o pagamento (lib/negocio/suspensao.ts). Nunca
   * vale para a plataforma.
   */
  suspenso: boolean
  /**
   * Ainda não aceitou a versão atual dos termos de uso e da política de privacidade
   * (lib/termos): só vê a tela de aceite (/admin/aceite). Nunca vale para a
   * plataforma nem para quem só pode baixar os dados de um negócio desligado.
   */
  precisaAceitar: boolean
}

// Quem pode entrar no painel, ou null. Autorizado: está na allowlist da plataforma, ou
// administra algum negócio ativo ou desligado há menos de 30 dias (conferido no banco a
// cada vez, então quem perde o acesso sai mesmo com o token antigo).
export async function getUsuarioDoPainel(): Promise<UsuarioDoPainel | null> {
  const session = await auth()
  const user = session?.user
  if (!user?.email) return null
  const base = { id: user.id ?? '', email: user.email }

  if (emailAutorizado(user.email)) {
    return { ...base, plataforma: true, soExportacao: false, suspenso: false, precisaAceitar: false }
  }
  const negocios = await negociosDoMembro(user.email)
  if (negocios.length === 0) return null

  // Com mais de um negócio, o que vale é o que está aberto no painel
  let aberto = negocios[0]
  if (negocios.length > 1) {
    const { negocioDoPainel } = await import('@/lib/negocio/painel')
    const abertoId = await negocioDoPainel()
    aberto = negocios.find((n) => n.id === abertoId) ?? aberto
  }
  const soExportacao = aberto.exportarAte !== null
  const suspenso = !soExportacao && aberto.cobranca.tipo === 'suspensa'
  // Quem só baixa os dados de um negócio desligado não precisa aceitar nada para isso
  const precisaAceitar = !soExportacao && !(await aceiteDaVersaoAtual(user.email))
  return { ...base, plataforma: false, soExportacao, suspenso, precisaAceitar }
}

// Retorna o usuário com acesso completo ao painel, ou null. Quem só pode baixar os
// dados de um negócio desligado, quem está com o negócio suspenso e quem ainda não
// aceitou os termos ficam de fora: todas as telas e ações passam por aqui.
export async function getAdminUser(): Promise<AdminUser | null> {
  const usuario = await getUsuarioDoPainel()
  if (!usuario || usuario.soExportacao || usuario.suspenso || usuario.precisaAceitar) return null
  return { id: usuario.id, email: usuario.email, plataforma: usuario.plataforma }
}

// Para a tela Assinatura: também serve a quem está com o negócio suspenso, que
// precisa dela para pagar (ou cancelar).
export async function getUsuarioDaAssinatura(): Promise<AdminUser | null> {
  const usuario = await getUsuarioDoPainel()
  if (!usuario || usuario.soExportacao || usuario.precisaAceitar) return null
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
