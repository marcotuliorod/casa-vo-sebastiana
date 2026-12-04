'use client'

import { useActionState } from 'react'
import { FormSemReset, useFormPending } from '@/components/shared/FormSemReset'
import { enviarEmailTesteContato } from '@/lib/actions/casa'
import { Button } from '@/components/ui/button'
import { AdminCard, AdminCardBody } from '@/components/admin/AdminCard'
import { CheckCircle2, Loader2, Mail } from 'lucide-react'

function BotaoEnviar({ desabilitado }: { desabilitado: boolean }) {
  const pending = useFormPending()
  return (
    <Button type="submit" variant="outline" disabled={pending || desabilitado}>
      {pending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Mail className="h-4 w-4 mr-2" />}
      Enviar e-mail de teste
    </Button>
  )
}

/** Botão que manda uma mensagem curta ao e-mail de contato salvo, para conferir se ele recebe. */
export function TesteEmailContato({ destino }: { destino: string | null }) {
  const [estado, action] = useActionState(enviarEmailTesteContato, null)

  return (
    <AdminCard>
      <AdminCardBody>
        <FormSemReset action={action} className="space-y-3">
          <div>
            <h2 className="text-sm font-semibold text-gray-800">Testar o e-mail de contato</h2>
            <p className="text-sm text-gray-500 mt-1">
              {destino ? (
                <>
                  Envia uma mensagem curta para <strong className="text-gray-700">{destino}</strong>. É para este
                  endereço que as pessoas atendidas escrevem sobre os dados deles (página de Privacidade). Se mudou o
                  e-mail acima, salve antes de testar.
                </>
              ) : (
                'Cadastre e salve um e-mail de contato acima para poder testá-lo.'
              )}
            </p>
          </div>

          {estado?.erro && (
            <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
              {estado.erro}
            </p>
          )}
          {estado?.ok && (
            <p role="status" className="flex items-center gap-2 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              E-mail de teste enviado para {estado.para}. Confira a caixa de entrada (e o spam) em alguns minutos.
            </p>
          )}

          <BotaoEnviar desabilitado={!destino} />
        </FormSemReset>
      </AdminCardBody>
    </AdminCard>
  )
}
