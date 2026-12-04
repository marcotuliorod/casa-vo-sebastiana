'use server'

// Aceite dos termos de uso e da política de privacidade (tela /admin/aceite).

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { getUsuarioDoPainel } from '@/lib/auth/admin'
import { registrarAceite } from '@/lib/termos/aceite'
import { MENSAGEM_ACEITE } from '@/lib/termos/versao'

export type EstadoAceite = { erro?: string } | null

export async function aceitarTermos(_estado: EstadoAceite, formData: FormData): Promise<EstadoAceite> {
  const usuario = await getUsuarioDoPainel()
  if (!usuario?.email || usuario.plataforma) return { erro: 'Não autorizado.' }
  if (formData.get('aceite') !== 'sim') return { erro: MENSAGEM_ACEITE }

  await registrarAceite(usuario.email)
  revalidatePath('/admin', 'layout')
  redirect('/admin')
}
