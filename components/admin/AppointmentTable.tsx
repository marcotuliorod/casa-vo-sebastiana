'use client'

import { useActionState, useState, useTransition } from 'react'
import { FormSemReset, useFormPending } from '@/components/shared/FormSemReset'
import { useRouter } from 'next/navigation'
import { StatusBadge } from './StatusBadge'
import { AdminCard, AdminCardBody, AdminCardSub } from './AdminCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { CampoData, CampoHora } from '@/components/ui/campo-data'
import { Label } from '@/components/ui/label'
import {
  atualizarStatusAgendamento,
  atribuirMedium,
  editarAgendamento,
  excluirAgendamento,
  type EstadoFormAgendamento,
} from '@/lib/actions/admin'
import { formatarDiaCurto as dataCurta, hojeBr, tituloDoDia } from '@/lib/utils/date'
import { formatarTelefone as fmtPhone } from '@/lib/utils/phone'
import type { AgendamentoComCliente, AppointmentStatus, Medium } from '@/types/database'
import { Check, X, Loader2, Download, MessageCircle, Clock, Pencil, Trash2, CalendarX, ChevronDown, UserX } from 'lucide-react'
import { useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { maiuscula } from '@/lib/negocio/identidade'

/** Item da lista Mais ações: linha inteira tocável no celular, botão no computador. */
const itemAcao =
  'flex min-h-11 w-full items-center gap-2 rounded-md px-2 text-sm text-gray-800 hover:bg-gray-50 sm:w-auto sm:border sm:px-3'

interface AppointmentTableProps {
  agendamentos: AgendamentoComCliente[]
  mediuns?: Medium[]
  /** Separa a lista por dia, com o título de cada dia ("Hoje · sex., 4 de dez.") */
  agruparPorDia?: boolean
  /** Botão de baixar a lista em planilha (só na tela Agendamentos) */
  mostrarExportar?: boolean
  /** Texto quando a lista está vazia */
  vazio?: string
  /** Lista completa que vai para a planilha (padrão: a própria lista) */
  exportar?: AgendamentoComCliente[]
  /** Hoje ('YYYY-MM-DD', fuso de Brasília), calculado no servidor para o texto não mudar no navegador */
  hoje?: string
}

function MediumSelect({
  agendamentoId,
  mediumId,
  mediuns,
}: {
  agendamentoId: string
  mediumId: string | null
  mediuns: Medium[]
}) {
  const { termos } = useIdentidade()
  const router = useRouter()
  const [, startTransition] = useTransition()

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    startTransition(async () => {
      await atribuirMedium(agendamentoId, e.target.value)
      router.refresh()
    })
  }

  return (
    <select
      value={mediumId ?? ''}
      onChange={handleChange}
      aria-label={`${maiuscula(termos.profissional)} do atendimento`}
      className="h-11 md:h-8 w-full sm:w-auto sm:max-w-[180px] text-sm md:text-xs rounded-md border border-gray-300 px-2 bg-white text-gray-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <option value="">— sem {termos.profissional}</option>
      {mediuns.filter((m) => m.ativo).map((m) => (
        <option key={m.id} value={m.id}>{m.nome}</option>
      ))}
    </select>
  )
}

// Planilhas tratam células que começam com = + - @ como fórmula; o apóstrofo força texto.
export function celulaCsv(valor: unknown): string {
  let texto = String(valor ?? '')
  if (/^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`
  return `"${texto.replace(/"/g, '""')}"`
}

function ExportarCSVButton({ agendamentos, mediuns = [] }: AppointmentTableProps) {
  const { termos } = useIdentidade()
  const handleExport = () => {
    const headers = ['Data', 'Horário', maiuscula(termos.cliente), 'Telefone', maiuscula(termos.profissional), 'Status']
    const rows = agendamentos.map((ag) => {
      const medium = mediuns.find((m) => m.id === ag.medium_id)?.nome ?? '—'
      return [
        ag.data_agendada,
        `${ag.hora_inicio.slice(0, 5)}–${ag.hora_fim.slice(0, 5)}`,
        ag.clientes.nome,
        fmtPhone(ag.clientes.telefone),
        medium,
        ag.status,
      ]
    })
    const csv = [headers, ...rows]
      .map((row) => row.map(celulaCsv).join(','))
      .join('\n')

    const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `agendamentos-${new Date().toISOString().slice(0, 7)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <Button variant="outline" size="sm" onClick={handleExport} className="flex items-center gap-1.5">
      <Download className="h-3.5 w-3.5" />
      Exportar CSV
    </Button>
  )
}

function SubmitEditarButton() {
  const pending = useFormPending()
  return (
    <Button type="submit" size="sm" disabled={pending} className="bg-brand hover:bg-brand-hover">
      {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
      Salvar
    </Button>
  )
}

function CardAgendamento({
  ag,
  mediuns,
  onStatusChange,
  atualizando,
  hoje,
  ocultarData,
}: {
  ag: AgendamentoComCliente
  mediuns: Medium[]
  onStatusChange: (id: string, status: AppointmentStatus, motivo?: string) => void
  atualizando: string | null
  hoje: string
  /** Na lista separada por dia, o título do grupo já mostra a data */
  ocultarData: boolean
}) {
  const router = useRouter()
  const { termos } = useIdentidade()
  const [confirmandoCancelamento, setConfirmandoCancelamento] = useState(false)
  const [motivoCancelamento, setMotivoCancelamento] = useState('')
  const [confirmandoExcluir, setConfirmandoExcluir] = useState(false)
  const [editando, setEditando] = useState(false)
  const [maisAcoes, setMaisAcoes] = useState(false)
  const [erroExcluir, setErroExcluir] = useState<string | null>(null)

  const editarComId = editarAgendamento.bind(null, ag.id)
  // Fecha o formulário e atualiza a lista na própria ação, quando salvar dá certo
  const [estadoEditar, actionEditar] = useActionState(
    async (estado: EstadoFormAgendamento, formData: FormData): Promise<EstadoFormAgendamento> => {
      const resultado = await editarComId(estado, formData)
      if (resultado?.ok) {
        setEditando(false)
        router.refresh()
      }
      return resultado
    },
    null
  )

  const handleExcluir = async () => {
    const resultado = await excluirAgendamento(ag.id)
    if (resultado.erro) {
      setErroExcluir(resultado.erro)
      setConfirmandoExcluir(false)
    } else {
      router.refresh()
    }
  }

  return (
    <AdminCard className={ag.status === 'pendente' ? 'bg-white border-amber-300' : 'bg-white'}>
      <AdminCardBody>
        {/* No celular as ações ficam embaixo das informações, para não espremer o nome */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          {/* Informações */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-semibold text-gray-900">{ag.clientes.nome}</span>
              <StatusBadge status={ag.status} />
              {ag.online && (
                <span className="inline-flex items-center rounded-full border border-brand-muted bg-brand-light px-2 py-0.5 text-xs font-medium text-brand-dark">
                  Online
                </span>
              )}
            </div>
            <div className="mt-1.5 text-sm text-gray-600 flex flex-wrap gap-x-4 gap-y-1.5 items-center">
              {!ocultarData && <span>{dataCurta(ag.data_agendada, hoje)}</span>}
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5 flex-shrink-0" />
                {ag.hora_inicio.slice(0, 5)} — {ag.hora_fim.slice(0, 5)}
              </span>
              <span className="whitespace-nowrap">{fmtPhone(ag.clientes.telefone)}</span>
              {mediuns.length > 0 && (
                <span className="basis-full sm:basis-auto">
                  <MediumSelect
                    agendamentoId={ag.id}
                    mediumId={ag.medium_id}
                    mediuns={mediuns}
                  />
                </span>
              )}
            </div>
          </div>

          {/* Ação principal da situação; as outras ficam em "Mais ações" */}
          <div className="flex flex-wrap items-center gap-2 sm:flex-shrink-0 sm:justify-end">
            {atualizando === ag.id ? (
              <Loader2 className="h-4 w-4 animate-spin text-gray-400" aria-label="Atualizando" />
            ) : (
              <>
                {ag.status === 'pendente' && (
                  <Button
                    size="sm"
                    className="flex-1 sm:flex-none bg-brand hover:bg-brand-hover text-white"
                    onClick={() => onStatusChange(ag.id, 'confirmado')}
                  >
                    <Check className="h-4 w-4 mr-1" aria-hidden="true" />
                    Confirmar
                  </Button>
                )}
                {/* "Realizado" só a partir do dia do atendimento */}
                {ag.status === 'confirmado' && ag.data_agendada <= hoje && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1 sm:flex-none border-brand text-brand hover:bg-brand-light"
                    onClick={() => onStatusChange(ag.id, 'realizado')}
                  >
                    Marcar como realizado
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  aria-expanded={maisAcoes}
                  aria-controls={`acoes-${ag.id}`}
                  onClick={() => {
                    setMaisAcoes((v) => !v)
                    setConfirmandoCancelamento(false)
                    setConfirmandoExcluir(false)
                  }}
                  className="text-gray-700"
                >
                  {maisAcoes ? 'Menos ações' : 'Mais ações'}
                  <ChevronDown
                    className={`h-4 w-4 ml-1 transition-transform ${maisAcoes ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </Button>
              </>
            )}
          </div>
        </div>

        {maisAcoes && atualizando !== ag.id && (
          <div
            id={`acoes-${ag.id}`}
            className="mt-3 border-t pt-2"
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setMaisAcoes(false)
                setConfirmandoCancelamento(false)
                setConfirmandoExcluir(false)
              }
            }}
          >
            {confirmandoCancelamento ? (
              <div className="space-y-2">
                <p className="text-sm text-gray-700">
                  Quem marcou recebe um e-mail avisando do cancelamento.
                </p>
                <Input
                  aria-label={`Motivo do cancelamento (opcional, vai no e-mail ao ${termos.cliente})`}
                  placeholder="Motivo (opcional, vai no e-mail)"
                  value={motivoCancelamento}
                  autoFocus
                  maxLength={300}
                  onChange={(e) => setMotivoCancelamento(e.target.value)}
                  className="w-full sm:w-80 text-sm"
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    className="bg-red-700 hover:bg-red-800 text-white"
                    onClick={() => {
                      onStatusChange(ag.id, 'cancelado', motivoCancelamento)
                      setConfirmandoCancelamento(false)
                      setMotivoCancelamento('')
                      setMaisAcoes(false)
                    }}
                  >
                    Cancelar e avisar
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setConfirmandoCancelamento(false)}>
                    Voltar
                  </Button>
                </div>
              </div>
            ) : confirmandoExcluir ? (
              <div className="space-y-2">
                <p className="text-sm text-gray-700">
                  Apagar este registro do histórico? Ninguém recebe aviso, e não dá para desfazer.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" className="bg-red-700 hover:bg-red-800 text-white" onClick={handleExcluir}>
                    Apagar
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => setConfirmandoExcluir(false)}>
                    Voltar
                  </Button>
                </div>
              </div>
            ) : (
              <ul className="flex flex-col sm:flex-row sm:flex-wrap sm:gap-2">
                <li>
                  <a
                    href={`https://wa.me/${ag.clientes.telefone.replace(/\D/g, '')}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={itemAcao}
                  >
                    <MessageCircle className="h-4 w-4 text-green-700" aria-hidden="true" />
                    Abrir o WhatsApp
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    className={itemAcao}
                    onClick={() => {
                      setEditando(true)
                      setMaisAcoes(false)
                    }}
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    Editar data ou horário
                  </button>
                </li>
                {ag.status === 'confirmado' && (
                  <li>
                    <button
                      type="button"
                      className={itemAcao}
                      onClick={() => {
                        onStatusChange(ag.id, 'nao_compareceu')
                        setMaisAcoes(false)
                      }}
                    >
                      <UserX className="h-4 w-4" aria-hidden="true" />
                      Não compareceu
                    </button>
                  </li>
                )}
                {(ag.status === 'pendente' || ag.status === 'confirmado') && (
                  <li>
                    <button
                      type="button"
                      className={`${itemAcao} text-red-700`}
                      onClick={() => setConfirmandoCancelamento(true)}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                      Cancelar e avisar
                    </button>
                  </li>
                )}
                <li>
                  <button
                    type="button"
                    className={`${itemAcao} text-red-700`}
                    onClick={() => setConfirmandoExcluir(true)}
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    Apagar do histórico
                  </button>
                </li>
              </ul>
            )}
          </div>
        )}

        {erroExcluir && (
          <p className="mt-2 text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
            {erroExcluir}
          </p>
        )}
      </AdminCardBody>

      {/* Formulário de edição inline */}
      {editando && (
        <AdminCardSub>
          <p className="text-xs font-medium text-gray-600 uppercase mb-3">Editar agendamento</p>
          <FormSemReset action={actionEditar} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor={`data-${ag.id}`} className="text-xs">Data</Label>
                <CampoData id={`data-${ag.id}`} name="data_agendada" defaultValue={ag.data_agendada} required className="h-8 [&_input]:py-1 [&_input]:text-sm" />
                {estadoEditar?.campo === 'data_agendada' && (
                  <p className="text-xs text-red-500">{estadoEditar.erro}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor={`hi-${ag.id}`} className="text-xs">Hora início</Label>
                <CampoHora id={`hi-${ag.id}`} name="hora_inicio" defaultValue={ag.hora_inicio} required className="h-8 py-1 text-sm" />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`hf-${ag.id}`} className="text-xs">Hora fim</Label>
                <CampoHora id={`hf-${ag.id}`} name="hora_fim" defaultValue={ag.hora_fim} required className="h-8 py-1 text-sm" />
                {estadoEditar?.campo === 'hora_fim' && (
                  <p className="text-xs text-red-500">{estadoEditar.erro}</p>
                )}
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`notas-${ag.id}`} className="text-xs">Notas internas</Label>
              <textarea
                id={`notas-${ag.id}`}
                name="notas"
                rows={2}
                defaultValue={ag.notas ?? ''}
                placeholder="Observações sobre o atendimento..."
                className="w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-brand-muted resize-none"
              />
            </div>
            {estadoEditar?.erro && !estadoEditar.campo && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
                {estadoEditar.erro}
              </p>
            )}
            <div className="flex gap-2">
              <SubmitEditarButton />
              <Button type="button" variant="outline" size="sm" onClick={() => setEditando(false)}>
                Cancelar
              </Button>
            </div>
          </FormSemReset>
        </AdminCardSub>
      )}
    </AdminCard>
  )
}

export function AppointmentTable({
  agendamentos,
  mediuns = [],
  agruparPorDia = false,
  mostrarExportar = false,
  vazio = 'Nenhum agendamento encontrado.',
  exportar,
  hoje = hojeBr(),
}: AppointmentTableProps) {
  const router = useRouter()
  const [atualizando, setAtualizando] = useState<string | null>(null)
  const [erroStatus, setErroStatus] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const handleStatus = (id: string, novoStatus: AppointmentStatus, motivo?: string) => {
    setAtualizando(id)
    setErroStatus(null)
    startTransition(async () => {
      const resultado = await atualizarStatusAgendamento(id, novoStatus, motivo)
      if (resultado?.erro) setErroStatus(resultado.erro)
      setAtualizando(null)
      router.refresh()
    })
  }

  if (agendamentos.length === 0) {
    return (
      <div className="rounded-xl border-2 border-dashed border-gray-200 py-12 text-center">
        <CalendarX className="mx-auto h-8 w-8 text-gray-400" aria-hidden="true" />
        <p className="mt-2 text-gray-600">{vazio}</p>
      </div>
    )
  }

  // Dias na ordem em que vieram da consulta
  const grupos: { dia: string; itens: AgendamentoComCliente[] }[] = []
  for (const ag of agendamentos) {
    const ultimo = grupos[grupos.length - 1]
    if (agruparPorDia && ultimo?.dia === ag.data_agendada) ultimo.itens.push(ag)
    else if (agruparPorDia || grupos.length === 0) grupos.push({ dia: ag.data_agendada, itens: [ag] })
    else ultimo.itens.push(ag)
  }

  const cartao = (ag: AgendamentoComCliente) => (
    <CardAgendamento
      key={ag.id}
      ag={ag}
      mediuns={mediuns}
      onStatusChange={handleStatus}
      atualizando={atualizando}
      hoje={hoje}
      ocultarData={agruparPorDia}
    />
  )

  return (
    <div className="space-y-3">
      {mostrarExportar && (
        <div className="flex justify-end">
          <ExportarCSVButton agendamentos={exportar ?? agendamentos} mediuns={mediuns} />
        </div>
      )}

      {erroStatus && (
        <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
          {erroStatus}
        </p>
      )}

      {agruparPorDia ? (
        grupos.map((g) => (
          <section key={g.dia} aria-labelledby={`dia-${g.dia}`} className="space-y-2">
            <h3 id={`dia-${g.dia}`} className="pt-2 text-xs font-semibold uppercase tracking-wide text-brand-dark">
              {tituloDoDia(g.dia, hoje)}
            </h3>
            {g.itens.map(cartao)}
          </section>
        ))
      ) : (
        <div className="space-y-2">{agendamentos.map(cartao)}</div>
      )}
    </div>
  )
}
