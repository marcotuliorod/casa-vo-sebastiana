'use server'

// Tela Saúde do sistema (só plataforma): marcar um erro como resolvido.
// Se o mesmo erro voltar, ele reaparece e gera novo aviso.

import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { errosSistema } from '@/lib/db/schema'
import { getUsuarioPlataforma } from '@/lib/auth/admin'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'

export async function marcarErroResolvido(formData: FormData): Promise<void> {
  if (!(await getUsuarioPlataforma())) return
  const id = formData.get('id')
  if (typeof id !== 'string' || !/^[0-9a-f-]{36}$/i.test(id)) return
  await comoOperacaoGeral(() =>
    db.update(errosSistema).set({ resolvidoEm: new Date(), avisadoEm: null }).where(eq(errosSistema.id, id))
  )
  revalidatePath('/admin/saude')
}
