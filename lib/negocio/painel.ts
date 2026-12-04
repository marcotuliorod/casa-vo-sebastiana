// Qual negócio o painel (/admin) está mostrando.
//
// Quem é da plataforma (ADMIN_EMAILS) enxerga todos os negócios e escolhe qual abrir;
// sem escolha, abre o negócio padrão. O dono de um negócio só enxerga os negócios
// que administra (lib/negocio/membros.ts); sem escolha, abre o primeiro deles.
// A escolha fica no cookie COOKIE_PAINEL e é sempre conferida contra o acesso de
// quem está entrando, então editar o cookie não abre o negócio de outra pessoa.

import { cache } from 'react'
import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth/config'
import { emailAutorizado } from '@/lib/auth/emails'
import { negocioPadraoId } from './contexto'
import { negociosDoMembro, todosOsNegocios, type NegocioDoPainel } from './membros'

export const COOKIE_PAINEL = 'negocio_painel'

export type AcessoAoPainel = {
  /** Da plataforma: vê e cria todos os negócios */
  plataforma: boolean
  /** Negócios que pode abrir no painel */
  negocios: NegocioDoPainel[]
}

/** O que esse e-mail pode abrir no painel. Sem acesso: plataforma false e lista vazia. */
export async function acessoDoUsuario(email: string | null | undefined): Promise<AcessoAoPainel> {
  if (!email) return { plataforma: false, negocios: [] }
  if (emailAutorizado(email)) return { plataforma: true, negocios: await todosOsNegocios() }
  return { plataforma: false, negocios: await negociosDoMembro(email) }
}

/** Escolhe o negócio do painel a partir do acesso e da escolha guardada; null = nenhum. */
export function escolherNegocio(acesso: AcessoAoPainel, escolhido: string | undefined): string | null {
  if (escolhido && acesso.negocios.some((n) => n.id === escolhido)) return escolhido
  if (acesso.plataforma) return negocioPadraoId()
  return acesso.negocios[0]?.id ?? null
}

/** Acesso de quem está logado agora (uma vez por requisição). */
export const acessoDaSessao = cache(async (): Promise<AcessoAoPainel & { email: string | null }> => {
  const sessao = await auth()
  const email = sessao?.user?.email ?? null
  return { email, ...(await acessoDoUsuario(email)) }
})

/** Negócio aberto no painel. Quem não tem acesso a nenhum volta para o login. */
export const negocioDoPainel = cache(async (): Promise<string> => {
  const acesso = await acessoDaSessao()
  const escolhido = (await cookies()).get(COOKIE_PAINEL)?.value
  const id = escolherNegocio(acesso, escolhido)
  if (!id) redirect('/auth/login')
  return id
})
