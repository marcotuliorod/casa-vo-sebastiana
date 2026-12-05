'use client'

import { useActionState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { FormSemReset, useFormPending } from '@/components/shared/FormSemReset'
import { atualizarChamado } from '@/lib/actions/chamados'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { ESTADOS_CHAMADO } from '@/lib/suporte/chamados'

function Botao() {
  const pending = useFormPending()
  return (
    <Button type="submit" disabled={pending} className="bg-brand hover:bg-brand-hover">
      {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
      Salvar
    </Button>
  )
}

export function FormAtualizarChamado({
  numero,
  estado,
  resposta,
  temEmail,
}: {
  numero: number
  estado: string
  resposta: string | null
  temEmail: boolean
}) {
  const [resultado, enviar] = useActionState(atualizarChamado, null)
  return (
    <FormSemReset action={enviar} className="space-y-4">
      <input type="hidden" name="numero" value={numero} />
      <fieldset className="space-y-2">
        <legend className="text-sm font-medium text-gray-900">Situação</legend>
        <div className="flex flex-wrap gap-2">
          {Object.entries(ESTADOS_CHAMADO).map(([valor, rotulo]) => (
            <label
              key={valor}
              className="flex min-h-11 cursor-pointer items-center gap-2 rounded-md border px-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-light"
            >
              <input type="radio" name="estado" value={valor} defaultChecked={estado === valor} className="accent-brand" />
              {rotulo}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="resposta">Resposta (opcional)</Label>
        <Textarea
          id="resposta"
          name="resposta"
          rows={4}
          maxLength={3000}
          defaultValue={resposta ?? undefined}
          aria-describedby="ajuda-resposta"
        />
        <p id="ajuda-resposta" className="text-xs text-gray-600">
          {temEmail
            ? 'A resposta vai por e-mail para quem abriu o chamado, assinada pelo Suporte Calmarca, quando a situação é Resolvido (ao resolver ou ao mudar a resposta de um chamado já resolvido).'
            : 'Quem abriu não deixou e-mail: a resposta fica guardada só aqui.'}
        </p>
      </div>
      {resultado?.erro ? (
        <p role="alert" className="text-sm text-red-700">
          {resultado.erro}
        </p>
      ) : null}
      {resultado?.ok ? (
        <p role="status" className="flex items-center gap-1.5 text-sm text-green-700">
          <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> {resultado.ok}
        </p>
      ) : null}
      <Botao />
    </FormSemReset>
  )
}
