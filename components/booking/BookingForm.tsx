'use client'

import { useActionState, useState } from 'react'
import { CampoIsca } from '@/components/shared/CampoIsca'
import { ConsentimentoDados } from '@/components/booking/ConsentimentoDados'
import { AvisosWhatsApp } from '@/components/booking/AvisosWhatsApp'
import { usePhoneMask } from '@/components/booking/usePhoneMask'
import { FormSemReset, useFormPending } from '@/components/shared/FormSemReset'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { criarAgendamento, type EstadoFormAgendamento } from '@/lib/actions/booking'
import { formatarDataExtensoTitulo } from '@/lib/utils/date'
import { cn } from '@/lib/utils/cn'
import { Loader2, MapPin, Video } from 'lucide-react'
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { referencias } from '@/lib/negocio/identidade'
import type { Modalidade } from '@/lib/agendamento/sala'

interface BookingFormProps {
  data: string
  horaInicio: string
  horaFim: string
  /** Agenda por profissional: com quem é o atendimento */
  profissional?: { id: string; nome: string }
  /** Oferece os avisos pelo WhatsApp (negócio com os avisos ligados) */
  whatsapp?: boolean
  /** Presencial, online ou os dois (quem agenda escolhe) */
  modalidade?: Modalidade
}


function AppointmentSummary({ data, horaInicio, horaFim, profissional }: BookingFormProps) {
  return (
    <div className="rounded-xl bg-brand-suave/40 p-4 text-center border border-brand-muted/30">
      <p className="text-sm text-brand font-medium">Você está agendando para:</p>
      <p className="text-lg font-bold text-brand-dark">{formatarDataExtensoTitulo(data)}</p>
      <p className="text-brand">
        {horaInicio} — {horaFim}
      </p>
      {profissional && <p className="text-sm text-brand mt-1">com {profissional.nome}</p>}
    </div>
  )
}

function SubmitButton() {
  const pending = useFormPending()
  return (
    <Button
      type="submit"
      size="xl"
      className="w-full bg-brand hover:bg-brand-hover"
      disabled={pending}
    >
      {pending ? (
        <>
          <Loader2 className="mr-2 h-5 w-5 animate-spin" />
          Enviando pedido...
        </>
      ) : (
        'Pedir agendamento'
      )}
    </Button>
  )
}

export function BookingForm({ data, horaInicio, horaFim, profissional, whatsapp, modalidade = 'presencial' }: BookingFormProps) {
  const identidade = useIdentidade()
  const [estado, action] = useActionState<EstadoFormAgendamento, FormData>(
    criarAgendamento,
    null
  )
  const [nome, setNome] = useState('')
  const [telefone, handleTelefoneInput] = usePhoneMask()
  const [email, setEmail] = useState('')
  const [notas, setNotas] = useState('')
  const NOTAS_MAX = 500

  // Campos que mostram o próprio erro; os demais (data, horário) vão para a caixa geral
  const CAMPOS_COM_ERRO = ['formato', 'nome', 'telefone', 'email', 'notas', 'consentimento']
  const erroGeral = estado?.erro && !CAMPOS_COM_ERRO.includes(estado.campo ?? '') ? estado.erro : null
  const erroDo = (campo: string) => (estado?.campo === campo ? estado.erro : undefined)
  const acessivel = (campo: string) =>
    erroDo(campo) ? { 'aria-invalid': true as const, 'aria-describedby': `${campo}-erro` } : {}

  return (
    <FormSemReset action={action} className="space-y-5">
      <input type="hidden" name="data" value={data} />
      <input type="hidden" name="hora_inicio" value={horaInicio} />
      <input type="hidden" name="hora_fim" value={horaFim} />
      {profissional && <input type="hidden" name="profissional" value={profissional.id} />}
      <CampoIsca />

      <AppointmentSummary data={data} horaInicio={horaInicio} horaFim={horaFim} profissional={profissional} />

      {modalidade === 'online' && (
        <p className="flex items-start gap-2 rounded-xl border border-brand-muted/30 bg-brand-suave/40 p-3 text-sm text-brand-dark">
          <Video className="mt-0.5 h-4 w-4 flex-shrink-0" aria-hidden="true" />
          <span>O atendimento é online, por vídeo. O link da sala chega por e-mail junto com a confirmação.</span>
        </p>
      )}

      {modalidade === 'ambos' && (
        <fieldset
          className="space-y-2"
          aria-describedby={erroDo('formato') ? 'formato-erro' : undefined}
        >
          <legend className="text-sm font-medium">Formato do atendimento *</legend>
          {[
            { valor: 'presencial', rotulo: 'Presencial', Icone: MapPin },
            { valor: 'online', rotulo: 'Online, por vídeo', Icone: Video },
          ].map(({ valor, rotulo, Icone }) => (
            <label
              key={valor}
              htmlFor={`formato-${valor}`}
              className="flex min-h-12 cursor-pointer items-center gap-3 rounded-lg border border-gray-200 bg-white p-3 text-sm has-[:checked]:border-brand has-[:checked]:bg-brand-light"
            >
              <input
                id={`formato-${valor}`}
                name="formato"
                type="radio"
                value={valor}
                required
                className="h-5 w-5 flex-shrink-0 accent-brand-dark"
              />
              <Icone className="h-4 w-4 flex-shrink-0 text-brand" aria-hidden="true" />
              <span>{rotulo}</span>
            </label>
          ))}
          <p className="text-xs text-gray-600">No online, o link da sala chega por e-mail junto com a confirmação.</p>
          {erroDo('formato') && (
            <p id="formato-erro" role="alert" className="text-xs text-brand-error">{erroDo('formato')}</p>
          )}
        </fieldset>
      )}

      {erroGeral && (
        <div role="alert" className="rounded-lg bg-brand-error/10 border border-brand-error/30 p-3 text-sm text-brand-error space-y-2">
          <p>{erroGeral}</p>
          {(erroGeral.includes('horário') || erroGeral.includes('data')) && (
            <Link
              href={`/agendar/${data}`}
              className="inline-flex items-center py-1 text-sm font-medium text-brand-error underline hover:opacity-80"
            >
              ← Escolher outro horário
            </Link>
          )}
        </div>
      )}

      <div className="space-y-1.5">
        <Label htmlFor="nome">Nome completo *</Label>
        <Input
          id="nome"
          name="nome"
          placeholder="Seu nome completo"
          required
          autoComplete="name"
          maxLength={120}
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          className={cn(erroDo('nome') && 'border-brand-error')}
          {...acessivel('nome')}
        />
        {erroDo('nome') && (
          <p id="nome-erro" role="alert" className="text-xs text-brand-error">{erroDo('nome')}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="telefone">
          Telefone *{' '}
          <span className="font-normal text-gray-500 text-xs">(celular com DDD)</span>
        </Label>
        <Input
          id="telefone"
          name="telefone"
          type="tel"
          placeholder="(11) 99999-9999"
          required
          autoComplete="tel"
          maxLength={15}
          value={telefone}
          inputMode="tel"
          onInput={handleTelefoneInput}
          className={cn(erroDo('telefone') && 'border-brand-error')}
          {...acessivel('telefone')}
        />
        {erroDo('telefone') && (
          <p id="telefone-erro" role="alert" className="text-xs text-brand-error">
            {erroDo('telefone') === 'Telefone inválido'
              ? 'Informe um celular válido com DDD, ex: (11) 99999-9999'
              : erroDo('telefone')}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="email">
          E-mail *{' '}
          <span className="font-normal text-gray-500 text-xs">(para confirmação)</span>
        </Label>
        <Input
          id="email"
          name="email"
          type="email"
          placeholder="seu@email.com"
          required
          autoComplete="email"
          inputMode="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className={cn(erroDo('email') && 'border-brand-error')}
          {...acessivel('email')}
        />
        {erroDo('email') && (
          <p id="email-erro" role="alert" className="text-xs text-brand-error">{erroDo('email')}</p>
        )}
      </div>

      <div className="space-y-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="notas">
            Observações{' '}
            <span className="font-normal text-gray-500 text-xs">(opcional)</span>
          </Label>
          <span className={cn(
            'text-xs tabular-nums',
            notas.length > NOTAS_MAX * 0.9 ? 'text-brand-warning' : 'text-gray-500'
          )}>
            {notas.length}/{NOTAS_MAX}
          </span>
        </div>
        <Textarea
          id="notas"
          name="notas"
          placeholder={`Algo que ${referencias(identidade).oCurto} precise saber antes do atendimento`}
          rows={3}
          maxLength={NOTAS_MAX}
          value={notas}
          onChange={(e) => setNotas(e.target.value)}
          aria-describedby="notas-dica"
          {...acessivel('notas')}
        />
        <p id="notas-dica" className="text-xs text-gray-600">
          Opcional. Escreva só o necessário para o atendimento. Não é preciso contar detalhes de saúde ou da sua vida pessoal; isso pode ser conversado pessoalmente.
        </p>
        {erroDo('notas') && (
          <p id="notas-erro" role="alert" className="text-xs text-brand-error">{erroDo('notas')}</p>
        )}
      </div>

      {whatsapp && <AvisosWhatsApp />}

      <ConsentimentoDados erro={erroDo('consentimento')} />

      <SubmitButton />

      <p className="text-center text-xs text-gray-500">Você receberá a confirmação por e-mail.</p>
    </FormSemReset>
  )
}
