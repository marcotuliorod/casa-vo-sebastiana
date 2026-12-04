'use client'

import { useActionState } from 'react'
import { FormSemReset, useFormPending } from '@/components/shared/FormSemReset'
import { adicionarDono, criarNegocio, criarNegocioDemonstracao, type EstadoFormNegocio } from '@/lib/actions/negocios'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CheckCircle2, Loader2 } from 'lucide-react'

const classeSelect =
  'w-full h-9 rounded-md border border-input bg-background px-3 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

function BotaoEnviar({ children }: { children: React.ReactNode }) {
  const pending = useFormPending()
  return (
    <Button type="submit" disabled={pending} className="bg-brand hover:bg-brand-hover">
      {pending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
      {children}
    </Button>
  )
}

function Resultado({ estado }: { estado: EstadoFormNegocio }) {
  if (estado?.erro) {
    return (
      <p role="alert" className="text-sm text-red-600">
        {estado.erro}
      </p>
    )
  }
  if (estado?.ok) {
    return (
      <p role="status" className="text-sm text-green-700 flex items-center gap-1.5">
        <CheckCircle2 className="h-4 w-4" /> {estado.ok}
      </p>
    )
  }
  return null
}

export function FormNovoNegocio({ baseUrl }: { baseUrl: string }) {
  const [estado, enviar] = useActionState(criarNegocio, null)
  const erroEm = (campo: string) => (estado?.campo === campo ? true : undefined)

  return (
    <FormSemReset action={enviar} limparApos={estado?.ok ? estado : null} className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="nome">Nome do negócio</Label>
          <Input id="nome" name="nome" required maxLength={120} placeholder="Estúdio Luz" aria-invalid={erroEm('nome')} />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="slug">Endereço</Label>
          <Input
            id="slug"
            name="slug"
            required
            maxLength={50}
            placeholder="estudio-luz"
            autoCapitalize="none"
            aria-invalid={erroEm('slug')}
            aria-describedby="ajuda-slug"
          />
          <p id="ajuda-slug" className="text-xs text-gray-500">
            A página fica em {baseUrl}/<span className="font-medium">endereço</span>
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="genero">Como o nome entra nas frases</Label>
          <select id="genero" name="genero" defaultValue="n" className={classeSelect} aria-invalid={erroEm('genero')}>
            <option value="n">Sem artigo (&quot;agendado com Estúdio Luz&quot;)</option>
            <option value="f">Feminino (&quot;agendado na Clínica&quot;)</option>
            <option value="m">Masculino (&quot;agendado no Espaço&quot;)</option>
          </select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="email_dono">E-mail de quem vai administrar</Label>
          <Input
            id="email_dono"
            name="email_dono"
            type="email"
            required
            maxLength={254}
            placeholder="dona@exemplo.com"
            aria-invalid={erroEm('email_dono')}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <BotaoEnviar>Cadastrar negócio</BotaoEnviar>
        <Resultado estado={estado} />
      </div>
    </FormSemReset>
  )
}

export function FormAdicionarDono({ negocioId }: { negocioId: string }) {
  const [estado, enviar] = useActionState(adicionarDono, null)

  return (
    <FormSemReset action={enviar} limparApos={estado?.ok ? estado : null} className="space-y-2">
      <input type="hidden" name="negocio_id" value={negocioId} />
      <div className="flex flex-wrap gap-2">
        <Input
          name="email"
          type="email"
          required
          maxLength={254}
          placeholder="outro@exemplo.com"
          aria-label="E-mail de mais alguém para administrar"
          className="max-w-xs"
        />
        <BotaoEnviar>Dar acesso</BotaoEnviar>
      </div>
      <Resultado estado={estado} />
    </FormSemReset>
  )
}

export function FormDemonstracao() {
  const [estado, enviar] = useActionState(criarNegocioDemonstracao, null)
  return (
    <FormSemReset action={enviar} className="space-y-3">
      <BotaoEnviar>Criar o Espaço Respiro</BotaoEnviar>
      <Resultado estado={estado} />
    </FormSemReset>
  )
}
