'use client'

import { useActionState } from 'react'
import { Loader2 } from 'lucide-react'
import { FormSemReset, useFormPending } from '@/components/shared/FormSemReset'
import { Button } from '@/components/ui/button'
import { aceitarTermos } from '@/lib/actions/termos'

function Enviar() {
  const pending = useFormPending()
  return (
    <Button type="submit" disabled={pending} className="w-full sm:w-auto bg-brand hover:bg-brand-hover">
      {pending ? <Loader2 className="h-4 w-4 animate-spin mr-2" aria-hidden="true" /> : null}
      Aceitar e continuar
    </Button>
  )
}

export function FormAceite() {
  const [estado, action] = useActionState(aceitarTermos, null)
  return (
    <FormSemReset action={action} className="space-y-4">
      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-3 text-sm text-gray-700">
        <input
          type="checkbox"
          name="aceite"
          value="sim"
          required
          aria-describedby={estado?.erro ? 'erro-aceite' : undefined}
          className="mt-0.5 h-5 w-5 shrink-0 accent-brand-dark"
        />
        <span>
          Li e aceito os{' '}
          <a href="/termos" target="_blank" rel="noopener" className="text-brand underline underline-offset-2">
            Termos de uso
          </a>{' '}
          e a{' '}
          <a href="/termos/privacidade" target="_blank" rel="noopener" className="text-brand underline underline-offset-2">
            Política de privacidade
          </a>{' '}
          da Calmarca.
        </span>
      </label>
      {estado?.erro ? (
        <p id="erro-aceite" role="alert" className="text-sm text-red-600">
          {estado.erro}
        </p>
      ) : null}
      <Enviar />
    </FormSemReset>
  )
}
