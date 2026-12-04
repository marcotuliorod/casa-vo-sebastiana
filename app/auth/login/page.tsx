import { Suspense } from 'react'
import { redirect } from 'next/navigation'
import { getUsuarioDoPainel } from '@/lib/auth/admin'
import { LoginForm } from './LoginForm'

export const dynamic = 'force-dynamic'

export default async function LoginPage() {
  // Quem já está autenticado (e autorizado) não precisa pedir novo link.
  const user = await getUsuarioDoPainel()
  if (user) redirect(user.soExportacao ? '/admin/exportar' : '/admin')

  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  )
}
