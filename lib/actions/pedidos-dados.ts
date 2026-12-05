'use server'

// Pedidos do cliente sobre os próprios dados (lib/pedidos-dados/regras.ts).
// O cliente só pede depois de entrar pelo link do e-mail ("Meus agendamentos"): o e-mail
// do pedido é o do link, conferido aqui pelo cookie, e nunca um valor digitado.

import { after } from 'next/server'
import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { pedidosDados } from '@/lib/db/schema'
import { getAdminUser } from '@/lib/auth/admin'
import { COOKIE_HISTORICO, verificarTokenHistorico } from '@/lib/historico/token'
import { comNegocio, doNegocio, negocioDaConsulta } from '@/lib/negocio/contexto'
import { caminhoDoNegocio, negocioAtual } from '@/lib/negocio/atual'
import { urlDaCalmarca } from '@/lib/negocio/dominios'
import { emailsDeAviso } from '@/lib/negocio/avisos'
import { enviarEmail } from '@/lib/email/cliente'
import { emailPedidoDadosAdmin } from '@/lib/email/templates'
import { getInfoCasa } from '@/lib/queries/casa'
import { dadosDoClientePorEmail } from '@/lib/queries/pedidos-dados'
import { LIMITES, MENSAGEM_LIMITE, consumirLimite } from '@/lib/rate-limit'
import { MAX_MENSAGEM, TIPOS_PEDIDO, prazoDoPedido } from '@/lib/pedidos-dados/regras'

const schemaPedido = z
  .object({
    tipo: z.enum(TIPOS_PEDIDO, { message: 'Escolha o que você quer pedir.' }),
    mensagem: z.string().trim().max(MAX_MENSAGEM, `Escreva no máximo ${MAX_MENSAGEM} caracteres.`),
  })
  .refine((p) => p.tipo !== 'correcao' || p.mensagem.length >= 3, {
    message: 'Conte o que precisa ser corrigido.',
    path: ['mensagem'],
  })

export type EstadoPedidoDados = { erro: string } | { enviado: true; prazo: string } | null

/** Registra o pedido de correção ou exclusão e avisa o negócio por e-mail. */
export async function pedirSobreDados(_estado: EstadoPedidoDados, formData: FormData): Promise<EstadoPedidoDados> {
  const acesso = verificarTokenHistorico((await cookies()).get(COOKIE_HISTORICO)?.value)
  if (!acesso) return { erro: 'Seu acesso expirou. Peça um novo link para fazer o pedido.' }

  const resultado = schemaPedido.safeParse({
    tipo: formData.get('tipo') ?? '',
    mensagem: formData.get('mensagem') ?? '',
  })
  if (!resultado.success) return { erro: resultado.error.issues[0].message }
  const { tipo, mensagem } = resultado.data

  // Só quem tem cadastro neste negócio faz pedido aqui
  const cadastros = await dadosDoClientePorEmail(acesso.email)
  if (cadastros.length === 0) return { erro: 'Não encontramos dados com este e-mail.' }

  const negocioId = await negocioAtual()
  if (!consumirLimite(`pedidos-dados:${negocioId}:${acesso.email}`, LIMITES.pedidosDadosPorEmail)) {
    return { erro: MENSAGEM_LIMITE }
  }

  let criadoEm: Date
  try {
    const [linha] = await db
      .insert(pedidosDados)
      .values({ negocioId: negocioDaConsulta(), email: acesso.email, tipo, mensagem: mensagem || null })
      .returning({ criadoEm: pedidosDados.criadoEm })
    criadoEm = linha.criadoEm
  } catch (erro) {
    console.error('[Pedidos de dados] Falha ao registrar:', erro)
    return { erro: 'Não foi possível registrar o pedido. Tente de novo em instantes.' }
  }
  const prazo = prazoDoPedido(criadoEm)

  // O aviso ao negócio sai depois da resposta, com o negócio desta requisição
  after(() =>
    comNegocio(negocioId, async () => {
      try {
        const para = await emailsDeAviso()
        if (para.length === 0) return
        const envio = await enviarEmail(
          para,
          emailPedidoDadosAdmin({
            tipo,
            emailCliente: acesso.email,
            mensagem: mensagem || null,
            prazo,
            urlPainel: `${urlDaCalmarca()}/admin/pedidos-dados`,
            casa: await getInfoCasa(),
          })
        )
        if (!envio.sucesso) console.error('[Pedidos de dados] Resend recusou o aviso:', envio.erro)
      } catch (erro) {
        console.error('[Pedidos de dados] Falha ao avisar o negócio:', erro)
      }
    })
  )

  revalidatePath(await caminhoDoNegocio('/historico'))
  return { enviado: true, prazo: prazo.toISOString() }
}

/** Painel: marca o pedido como atendido, guardando quando e por quem. */
export async function marcarPedidoAtendido(id: string): Promise<{ erro?: string }> {
  const usuario = await getAdminUser()
  if (!usuario) return { erro: 'Não autorizado.' }
  if (!z.string().uuid().safeParse(id).success) return { erro: 'Pedido não encontrado.' }

  const atualizados = await db
    .update(pedidosDados)
    .set({ situacao: 'atendido', atendidoEm: new Date(), atendidoPor: usuario.email ?? null })
    .where(and(doNegocio(pedidosDados), eq(pedidosDados.id, id), eq(pedidosDados.situacao, 'aberto')))
    .returning({ id: pedidosDados.id })
  if (atualizados.length === 0) return { erro: 'Pedido não encontrado ou já atendido.' }

  revalidatePath('/admin/pedidos-dados')
  revalidatePath('/admin')
  return {}
}
