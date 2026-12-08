'use client'

import { FormSemReset, useFormPending } from '@/components/shared/FormSemReset'
import { useActionState, useTransition, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import {
  criarMedium,
  toggleMediumAtivo,
  editarMedium,
  excluirMedium,
  gerarNovoLinkAgenda,
  type EstadoFormMedium,
} from '@/lib/actions/admin'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils/cn'
import { AdminCardSub } from '@/components/admin/AdminCard'
import { CalendarDays, Link2, Loader2, UserCheck, UserX, Sparkles, Pencil, X, Trash2 } from 'lucide-react'
import type { Medium } from '@/types/database'
import { useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { maiuscula } from '@/lib/negocio/identidade'
import { LinkDaAgenda } from '@/components/agenda/LinkDaAgenda'
import { linkDaAgenda } from '@/lib/agendamento/link-agenda'

/** Limite do plano para ter mais alguém ativo (app/admin/profissionais/page.tsx) */
export interface LimiteDoPlano {
  /** Plano cheio: explica por que não dá para cadastrar nem reativar */
  cheio: string | null
  /** Mais alguém ativo é profissional extra: o valor por mês a confirmar */
  extra: string | null
}

interface MediunsManagerProps {
  /** Endereço completo do negócio aberto no painel, sem barra no fim */
  enderecoDoNegocio: string
  mediuns: Medium[]
  limite: LimiteDoPlano
}

function SubmitButton({ label, disabled = false }: { label?: string; disabled?: boolean }) {
  const pending = useFormPending()
  const { termos } = useIdentidade()
  return (
    <Button type="submit" disabled={pending || disabled} className="bg-brand hover:bg-brand-hover">
      {pending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
      {label ?? `Cadastrar ${termos.profissional}`}
    </Button>
  )
}

// `base` é o endereço do negócio aberto no painel (o da Casa ou calmarca.com/<nome>):
// sem ele, o link levaria ao portal do negócio padrão, e não ao deste negócio.
function CopiarLink({ token, base }: { token: string; base: string }) {
  const handleCopy = () => {
    navigator.clipboard.writeText(`${base}/portal/${token}`)
  }

  return (
    <button
      onClick={handleCopy}
      title="Copiar link de acesso"
      className="-mx-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-xs text-brand hover:text-brand-dark hover:underline sm:min-h-0"
    >
      <Link2 className="h-3.5 w-3.5" />
      Copiar acesso
    </button>
  )
}

function LinhaMedium({
  medium,
  enderecoDoNegocio,
  limite,
}: {
  medium: Medium
  enderecoDoNegocio: string
  limite: LimiteDoPlano
}) {
  const router = useRouter()
  const { termos } = useIdentidade()
  const [mudando, startTransition] = useTransition()
  const [editando, setEditando] = useState(false)
  const [vendoAgenda, setVendoAgenda] = useState(false)
  const [confirmandoExcluir, setConfirmandoExcluir] = useState(false)
  const [erroAcao, setErroAcao] = useState<string | null>(null)
  const [confirmandoExtra, setConfirmandoExtra] = useState(false)

  const editarComId = editarMedium.bind(null, medium.id)
  // Fecha o formulário e atualiza a lista na própria ação, quando salvar dá certo
  const [estadoEditar, actionEditar] = useActionState(
    async (estado: EstadoFormMedium, formData: FormData): Promise<EstadoFormMedium> => {
      const resultado = await editarComId(estado, formData)
      if (resultado?.ok) {
        setEditando(false)
        router.refresh()
      }
      return resultado
    },
    null
  )

  const handleToggle = (confirmouExtra = false) => {
    setErroAcao(null)
    // Reativar alguém acima das incluídas no plano: o dono confirma o acréscimo antes
    if (!medium.ativo && limite.extra && !confirmouExtra) {
      setConfirmandoExtra(true)
      return
    }
    setConfirmandoExtra(false)
    startTransition(async () => {
      const resultado = await toggleMediumAtivo(medium.id, !medium.ativo, confirmouExtra)
      if (resultado.erro) setErroAcao(resultado.erro)
      else router.refresh()
    })
  }

  const handleExcluir = async () => {
    const resultado = await excluirMedium(medium.id)
    if (resultado.erro) {
      setErroAcao(resultado.erro)
      setConfirmandoExcluir(false)
    } else {
      router.refresh()
    }
  }

  return (
    <div className="border-b last:border-b-0">
      <div className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          {/* Informações */}
          <div className={cn('min-w-0 flex-1', !medium.ativo && 'opacity-60')}>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-gray-900">{medium.nome}</span>
              <span
                className={cn(
                  'inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium',
                  medium.ativo
                    ? 'bg-green-50 text-green-700 border border-green-200'
                    : 'bg-gray-100 text-gray-500 border border-gray-200'
                )}
              >
                {medium.ativo ? 'Ativo' : 'Inativo'}
              </span>
            </div>
            <div className="mt-1.5 text-sm text-gray-500 flex flex-wrap gap-x-4 gap-y-1">
              {medium.especialidade && (
                <span className="flex items-center gap-1.5">
                  <Sparkles className="h-3.5 w-3.5 flex-shrink-0" />
                  {medium.especialidade}
                </span>
              )}
              {medium.telefone && <span>{medium.telefone}</span>}
              {medium.email && <span>{medium.email}</span>}
            </div>
          </div>

          {/* Ações */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2 sm:flex-shrink-0 sm:justify-end">
            {medium.ativo && <CopiarLink token={medium.token_acesso} base={enderecoDoNegocio} />}

            {medium.ativo && (
              <button
                onClick={() => setVendoAgenda(!vendoAgenda)}
                aria-expanded={vendoAgenda}
                className={cn(
                  '-mx-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-xs font-medium hover:text-brand sm:min-h-0',
                  vendoAgenda ? 'text-brand' : 'text-gray-500'
                )}
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Link da agenda
              </button>
            )}

            {/* Editar */}
            <button
              onClick={() => setEditando(!editando)}
              title={`Editar ${termos.profissional}`}
              className="-mx-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-xs font-medium text-gray-500 hover:text-brand sm:min-h-0"
            >
              {editando ? <X className="h-3.5 w-3.5" /> : <Pencil className="h-3.5 w-3.5" />}
              {editando ? 'Fechar' : 'Editar'}
            </button>

            {/* Toggle ativo */}
            <button
              onClick={() => handleToggle()}
              disabled={mudando || confirmandoExtra || (!medium.ativo && Boolean(limite.cheio))}
              title={
                !medium.ativo && limite.cheio
                  ? 'Todas as vagas do plano estão em uso'
                  : `${medium.ativo ? 'Desativar' : 'Reativar'} ${termos.profissional}`
              }
              className={cn(
                '-mx-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-0',
                medium.ativo ? 'text-red-600 hover:text-red-700' : 'text-green-700 hover:text-green-800'
              )}
            >
              {medium.ativo ? (
                <>
                  <UserX className="h-3.5 w-3.5" />
                  Desativar
                </>
              ) : (
                <>
                  <UserCheck className="h-3.5 w-3.5" />
                  Reativar
                </>
              )}
            </button>

            {/* Excluir */}
            {confirmandoExcluir ? (
              <div className="flex items-center gap-1">
                <span className="text-xs text-gray-500">Excluir?</span>
                <button
                  onClick={handleExcluir}
                  className="text-xs font-medium text-red-600 hover:text-red-800"
                >
                  Sim
                </button>
                <button
                  onClick={() => setConfirmandoExcluir(false)}
                  className="text-xs font-medium text-gray-500 hover:text-gray-700"
                >
                  Não
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmandoExcluir(true)}
                title={`Excluir ${termos.profissional}`}
                className="-mx-1 inline-flex min-h-11 items-center gap-1.5 px-1 text-xs font-medium text-red-400 hover:text-red-600 sm:min-h-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Excluir
              </button>
            )}
          </div>
        </div>

        {confirmandoExtra && (
          <div
            role="group"
            aria-label="Confirmar vaga extra"
            className="mt-3 flex flex-col gap-3 rounded-xl border border-brand-muted bg-brand-light p-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <p className="text-sm text-gray-800">
              Reativar ocupa uma vaga extra: a mensalidade aumenta <strong>{limite.extra} por mês</strong>.
            </p>
            <div className="flex shrink-0 gap-2">
              <Button
                type="button"
                size="sm"
                disabled={mudando}
                onClick={() => handleToggle(true)}
                className="h-9 bg-brand hover:bg-brand-hover"
              >
                Sim, reativar
              </Button>
              <Button type="button" size="sm" variant="outline" className="h-9" onClick={() => setConfirmandoExtra(false)}>
                Não
              </Button>
            </div>
          </div>
        )}

        {erroAcao && (
          <p className="mt-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
            {erroAcao}
          </p>
        )}
      </div>

      {vendoAgenda && medium.ativo && (
        <AdminCardSub>
          <p className="text-sm text-gray-600 mb-3">
            Envie este link para {medium.nome}. Na agenda do Google ou do celular, ele mostra só os atendimentos dessa pessoa. O mesmo link também aparece na área pessoal (o endereço que você
            copia em &quot;Copiar acesso&quot;).
          </p>
          <LinkDaAgenda
            link={linkDaAgenda(enderecoDoNegocio, medium.token_agenda)}
            rotulo={`Link da agenda de ${medium.nome}`}
            gerarNovo={() => gerarNovoLinkAgenda(medium.id)}
          />
        </AdminCardSub>
      )}

      {/* Formulário de edição inline */}
      {editando && (
        <AdminCardSub>
          <p className="text-xs font-medium text-gray-600 uppercase mb-3">Editar {termos.profissional}</p>
          <FormSemReset action={actionEditar} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor={`nome-${medium.id}`} className="text-xs">Nome *</Label>
                <Input
                  id={`nome-${medium.id}`}
                  name="nome"
                  defaultValue={medium.nome}
                  required
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`esp-${medium.id}`} className="text-xs">
                  Especialidade <span className="text-gray-400 font-normal">(opcional)</span>
                </Label>
                <Input
                  id={`esp-${medium.id}`}
                  name="especialidade"
                  defaultValue={medium.especialidade ?? ''}
                  placeholder="Ex: Atendimento individual, Grupo"
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`tel-${medium.id}`} className="text-xs">
                  Telefone <span className="text-gray-400 font-normal">(opcional)</span>
                </Label>
                <Input
                  id={`tel-${medium.id}`}
                  name="telefone"
                  type="tel"
                  defaultValue={medium.telefone ?? ''}
                  placeholder="(11) 99999-9999"
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`email-${medium.id}`} className="text-xs">
                  E-mail <span className="text-gray-400 font-normal">(para avisos de atendimento)</span>
                </Label>
                <Input
                  id={`email-${medium.id}`}
                  name="email"
                  type="email"
                  defaultValue={medium.email ?? ''}
                  placeholder="nome@email.com"
                  className="h-8 text-sm"
                />
              </div>
              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor={`sala-${medium.id}`} className="text-xs">
                  Link da sala online <span className="text-gray-400 font-normal">(opcional)</span>
                </Label>
                <Input
                  id={`sala-${medium.id}`}
                  name="link_sala"
                  type="url"
                  defaultValue={medium.link_sala ?? ''}
                  placeholder="https://meet.google.com/..."
                  aria-describedby={`sala-ajuda-${medium.id}`}
                  className="h-8 text-sm"
                />
                <p id={`sala-ajuda-${medium.id}`} className="text-xs text-gray-500">
                  Se ficar em branco, vale o link do negócio.
                </p>
              </div>
            </div>
            {estadoEditar?.erro && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
                {estadoEditar.erro}
              </p>
            )}
            <div className="flex gap-2">
              <SubmitButton label="Salvar" />
              <Button type="button" variant="outline" className="h-10" onClick={() => setEditando(false)}>
                Cancelar
              </Button>
            </div>
          </FormSemReset>
        </AdminCardSub>
      )}
    </div>
  )
}

export function MediunsManager({ mediuns, enderecoDoNegocio, limite }: MediunsManagerProps) {
  const router = useRouter()
  const { termos } = useIdentidade()
  const [estado, action] = useActionState(
    async (anterior: { erro?: string } | null, formData: FormData): Promise<{ erro?: string } | null> => {
      const resultado = await criarMedium(anterior, formData)
      if (resultado && !resultado.erro) router.refresh()
      return resultado
    },
    null
  )

  return (
    <div className="space-y-6">
      {/* Formulário de cadastro */}
      <div className="bg-white rounded-xl border p-5">
        <h2 className="text-base font-semibold text-gray-800 mb-4">Adicionar {termos.profissional}</h2>
        {limite.cheio ? (
          <p className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
            {limite.cheio}{' '}
            <Link href="/admin/assinatura" className="font-medium underline">
              Ver assinatura
            </Link>
          </p>
        ) : null}
        <FormSemReset action={action} limparApos={estado && !estado.erro ? estado : null} className="space-y-4">
          <fieldset disabled={Boolean(limite.cheio)} className="space-y-4 disabled:opacity-60">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label htmlFor="nome">Nome completo *</Label>
                <Input id="nome" name="nome" placeholder="Ex.: Maria Silva" required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="especialidade">
                  Especialidade{' '}
                  <span className="font-normal text-gray-400 text-xs">(opcional)</span>
                </Label>
                <Input
                  id="especialidade"
                  name="especialidade"
                  placeholder="Ex: Atendimento individual, Grupo"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="telefone">
                  Telefone{' '}
                  <span className="font-normal text-gray-400 text-xs">(opcional)</span>
                </Label>
                <Input id="telefone" name="telefone" type="tel" placeholder="(11) 99999-9999" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">
                  E-mail{' '}
                  <span className="font-normal text-gray-400 text-xs">(recebe avisos de atendimento)</span>
                </Label>
                <Input id="email" name="email" type="email" placeholder="nome@email.com" />
              </div>
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="link_sala">
                  Link da sala online{' '}
                  <span className="font-normal text-gray-400 text-xs">(opcional)</span>
                </Label>
                <Input
                  id="link_sala"
                  name="link_sala"
                  type="url"
                  placeholder="https://meet.google.com/..."
                  aria-describedby="link_sala-ajuda"
                />
                <p id="link_sala-ajuda" className="text-xs text-gray-500">
                  Se ficar em branco, vale o link do negócio.
                </p>
              </div>
            </div>

            {limite.extra ? (
              <label className="flex items-start gap-3 rounded-xl border border-brand-muted bg-brand-light p-4 text-sm text-gray-800">
                <input type="checkbox" name="confirmar_extra" value="sim" required className="mt-0.5 h-5 w-5 shrink-0 accent-brand-dark" />
                <span>
                  Este cadastro ocupa uma vaga extra de {termos.profissional}. Confirmo o acréscimo de{' '}
                  <strong>{limite.extra} por mês</strong> na mensalidade.
                </span>
              </label>
            ) : null}

            {estado?.erro && (
              <p className="text-sm text-red-600">{estado.erro}</p>
            )}

            <SubmitButton disabled={Boolean(limite.cheio)} />
          </fieldset>
        </FormSemReset>
      </div>

      {/* Lista de médiuns */}
      <div className="bg-white rounded-xl border overflow-hidden">
        <div className="px-5 py-3 border-b bg-gray-50">
          <h2 className="text-base font-semibold text-gray-800">
            {maiuscula(termos.profissionais)} cadastrados{' '}
            <span className="text-sm font-normal text-gray-500">({mediuns.length})</span>
          </h2>
        </div>

        {mediuns.length === 0 ? (
          <div className="py-12 text-center text-gray-400 text-sm">
            Ninguém cadastrado ainda.
          </div>
        ) : (
          <div>
            {mediuns.map((m) => (
              <LinhaMedium key={m.id} medium={m} enderecoDoNegocio={enderecoDoNegocio} limite={limite} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
