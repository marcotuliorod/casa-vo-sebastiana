// Quais telas do painel cada pessoa pode abrir agora. Chamado pelo layout (primeira
// carga) e pelo template (a cada troca de página: o layout não roda de novo quando
// se navega dentro do painel, então sozinho ele deixaria passar telas bloqueadas).
// As ações de gravar já recusam por conta própria (getAdminUser).
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { UsuarioDoPainel } from '@/lib/auth/admin'
import { CABECALHO_CAMINHO_PAINEL } from '@/lib/negocio/rotas'

export const CAMINHO_ACEITE = '/admin/aceite'

/** Telas que continuam abertas com o negócio suspenso por atraso (lib/negocio/suspensao.ts). */
const TELAS_DA_SUSPENSAO = ['/admin/assinatura', '/admin/exportar', '/admin/suporte']

export async function caminhoDoPainel(): Promise<string> {
  return (await headers()).get(CABECALHO_CAMINHO_PAINEL) ?? ''
}

/** Manda para a tela permitida quando a pedida está bloqueada para essa pessoa. */
export function conferirTela(user: UsuarioDoPainel, caminho: string): void {
  if (user.soExportacao) {
    // Negócio desligado há menos de 30 dias: só a tela de exportação
    if (caminho !== '/admin/exportar') redirect('/admin/exportar')
  } else if (user.precisaAceitar) {
    // Primeiro acesso (ou nova versão dos termos): só a tela de aceite
    if (caminho !== CAMINHO_ACEITE) redirect(CAMINHO_ACEITE)
  } else if (caminho === CAMINHO_ACEITE) {
    redirect('/admin')
  } else if (user.suspenso && !TELAS_DA_SUSPENSAO.some((t) => caminho === t || caminho.startsWith(`${t}/`))) {
    // Mensalidade com mais de 15 dias de atraso: só Assinatura, Exportar dados e Relatar problema
    redirect('/admin/assinatura')
  }
}
