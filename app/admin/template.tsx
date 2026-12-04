// Roda a cada troca de página no painel (o layout não): confere de novo se a tela
// pedida está liberada, para quem ficou suspenso ou ainda precisa aceitar os termos
// com o painel já aberto. Ver app/admin/_acesso.ts.
import { redirect } from 'next/navigation'
import { getUsuarioDoPainel } from '@/lib/auth/admin'
import { caminhoDoPainel, conferirTela } from './_acesso'

export default async function AdminTemplate({ children }: { children: React.ReactNode }) {
  const user = await getUsuarioDoPainel()
  if (!user) redirect('/auth/login')
  conferirTela(user, await caminhoDoPainel())
  return children
}
