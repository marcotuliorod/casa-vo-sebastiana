'use client'

import { useActionState, useState } from 'react'
import { FormSemReset, useFormPending } from '@/components/shared/FormSemReset'
import { cancelarPlano, contratarPlano } from '@/lib/actions/assinatura'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AdminCard, AdminCardBody } from '@/components/admin/AdminCard'
import { cn } from '@/lib/utils/cn'
import { CheckCircle2, Loader2 } from 'lucide-react'

function Enviar({ children, variante }: { children: React.ReactNode; variante?: 'outline' }) {
  const pending = useFormPending()
  return (
    <Button
      type="submit"
      disabled={pending}
      variant={variante}
      className={variante ? undefined : 'bg-brand hover:bg-brand-hover'}
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
      {children}
    </Button>
  )
}

interface PlanoTela {
  id: string
  nome: string
  descricao: string
  valor: string
}

export function FormContratar({ planos }: { planos: PlanoTela[] }) {
  const [estado, action] = useActionState(contratarPlano, null)
  const [escolhido, setEscolhido] = useState(planos[0]?.id ?? '')

  return (
    <AdminCard>
      <AdminCardBody>
        <FormSemReset action={action} className="space-y-5">
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold text-gray-800 mb-2">Escolha o plano</legend>
            {planos.map((p) => (
              <label
                key={p.id}
                className={cn(
                  'flex cursor-pointer items-start gap-3 rounded-lg border p-3',
                  escolhido === p.id ? 'border-brand bg-brand-light' : 'border-gray-200',
                )}
              >
                <input
                  type="radio"
                  name="plano"
                  value={p.id}
                  checked={escolhido === p.id}
                  onChange={() => setEscolhido(p.id)}
                  className="mt-1"
                />
                <span>
                  <span className="block text-sm font-medium text-gray-900">
                    {p.nome} · {p.valor} por mês
                  </span>
                  <span className="block text-xs text-gray-500">{p.descricao}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">Quem paga</legend>
            <div className="space-y-1">
              <Label htmlFor="nome">Nome ou razão social</Label>
              <Input
                id="nome"
                name="nome"
                required
                maxLength={120}
                aria-invalid={estado?.campo === 'nome' || undefined}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="documento">CPF ou CNPJ</Label>
              <Input
                id="documento"
                name="documento"
                required
                inputMode="numeric"
                maxLength={18}
                aria-invalid={estado?.campo === 'documento' || undefined}
                aria-describedby="documento-ajuda"
              />
              <p id="documento-ajuda" className="text-xs text-gray-500">
                Exigido pelo Asaas, que faz a cobrança. Os recibos chegam no seu e-mail de acesso.
              </p>
            </div>
          </fieldset>

          {estado?.erro ? (
            <p role="alert" className="text-sm text-red-600">
              {estado.erro}
            </p>
          ) : null}
          {estado?.ok ? (
            <p role="status" className="flex items-center gap-2 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4" /> {estado.ok}
            </p>
          ) : null}

          <Enviar>Assinar</Enviar>
        </FormSemReset>
      </AdminCardBody>
    </AdminCard>
  )
}

export function CancelarAssinatura() {
  const [estado, action] = useActionState(cancelarPlano, null)
  const [confirmando, setConfirmando] = useState(false)

  if (!confirmando) {
    return (
      <button type="button" onClick={() => setConfirmando(true)} className="block text-xs text-red-600 hover:underline">
        Cancelar assinatura
      </button>
    )
  }
  return (
    <FormSemReset action={() => action()} className="space-y-2 rounded-lg border border-red-200 bg-red-50 p-3">
      <p className="text-sm text-red-800">
        Cancelar a assinatura? As cobranças em aberto são apagadas no Asaas. O sistema continua funcionando até o fim
        do período pago; depois disso, a página de agendamento sai do ar, você tem 30 dias para baixar os dados em
        Exportar dados e, 90 dias depois, os dados são apagados.
      </p>
      {estado?.erro ? (
        <p role="alert" className="text-sm text-red-600">
          {estado.erro}
        </p>
      ) : null}
      <div className="flex gap-2">
        <Enviar variante="outline">Sim, cancelar</Enviar>
        <Button type="button" variant="outline" onClick={() => setConfirmando(false)}>
          Voltar
        </Button>
      </div>
    </FormSemReset>
  )
}
