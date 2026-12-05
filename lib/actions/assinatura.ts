'use server'

// Assinatura do sistema do negócio aberto no painel (tela /admin/assinatura). Também
// funciona com o negócio suspenso por atraso: é por aqui que o dono volta a pagar.

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { getUsuarioDaAssinatura } from '@/lib/auth/admin'
import { negocioAtual } from '@/lib/negocio/atual'
import { negocioPadraoId } from '@/lib/negocio/contexto'
import { cobrancaConfigurada, ErroAsaas } from '@/lib/cobranca/asaas'
import { cancelar, contratar } from '@/lib/cobranca/assinatura'
import { documentoValido } from '@/lib/cobranca/documento'
import { planoValido } from '@/lib/cobranca/planos'

export type EstadoAssinatura = { erro?: string; campo?: string; ok?: string } | null

const schema = z.object({
  plano: z.string().refine(planoValido, 'Escolha um plano'),
  nome: z.string().trim().min(3, 'Nome de quem paga: pelo menos 3 letras').max(120, 'Nome: no máximo 120 caracteres'),
  documento: z.string().transform((v, ctx) => {
    const numeros = documentoValido(v)
    if (!numeros) {
      ctx.addIssue({ code: 'custom', message: 'CPF ou CNPJ inválido' })
      return z.NEVER
    }
    return numeros
  }),
})

async function negocioQuePaga(): Promise<string | { erro: string }> {
  const negocioId = await negocioAtual()
  if (negocioId === negocioPadraoId()) return { erro: 'O negócio principal do site não paga assinatura.' }
  return negocioId
}

export async function contratarPlano(_estado: EstadoAssinatura, formData: FormData): Promise<EstadoAssinatura> {
  const usuario = await getUsuarioDaAssinatura()
  if (!usuario?.email) return { erro: 'Não autorizado.' }
  if (!cobrancaConfigurada()) return { erro: 'A cobrança ainda não está ligada no servidor.' }

  const negocio = await negocioQuePaga()
  if (typeof negocio !== 'string') return negocio

  const resultado = schema.safeParse({
    plano: String(formData.get('plano') ?? ''),
    nome: String(formData.get('nome') ?? ''),
    documento: String(formData.get('documento') ?? ''),
  })
  if (!resultado.success) {
    const primeiro = resultado.error.issues[0]
    return { erro: primeiro.message, campo: String(primeiro.path[0]) }
  }
  const v = resultado.data

  try {
    await contratar({
      negocioId: negocio,
      plano: v.plano as Parameters<typeof contratar>[0]['plano'],
      nome: v.nome,
      documento: v.documento,
      email: usuario.email,
      confirmouExtra: formData.get('confirmar_extra') === 'sim',
    })
  } catch (erro) {
    if (erro instanceof ErroAsaas) return { erro: erro.message }
    console.error('[Assinatura] Falha ao contratar:', erro instanceof Error ? erro.message : erro)
    return { erro: 'Não foi possível falar com o Asaas agora. Tente de novo em alguns minutos.' }
  }

  revalidatePath('/admin/assinatura')
  return { ok: 'Assinatura criada. Use o botão de pagamento para pagar a primeira mensalidade.' }
}

export async function cancelarPlano(_estado: EstadoAssinatura): Promise<EstadoAssinatura> {
  if (!(await getUsuarioDaAssinatura())) return { erro: 'Não autorizado.' }
  const negocio = await negocioQuePaga()
  if (typeof negocio !== 'string') return negocio
  let desligado = false
  try {
    ;({ desligado } = await cancelar(negocio))
  } catch (erro) {
    if (erro instanceof ErroAsaas) return { erro: erro.message }
    return { erro: 'Não foi possível falar com o Asaas agora. Tente de novo em alguns minutos.' }
  }
  if (desligado) {
    // O período pago já tinha acabado: o negócio foi desligado e só resta a exportação
    revalidatePath('/admin', 'layout')
    redirect('/admin/exportar')
  }
  revalidatePath('/admin/assinatura')
  return { ok: 'Assinatura cancelada. Nenhuma nova cobrança será feita.' }
}
