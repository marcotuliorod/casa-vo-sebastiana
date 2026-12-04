// Lista de agendamentos com filtros. Sem filtro, abre nos próximos (de hoje em diante),
// com os pedidos que esperam confirmação no topo e o resto separado por dia.
import { AppointmentTable } from '@/components/admin/AppointmentTable'
import { hojeBr } from '@/lib/utils/date'
import { FiltrosAgendamentos } from './FiltrosAgendamentos'
import { listarAgendamentos, type PeriodoAgendamentos } from '@/lib/queries/appointments'
import { listarMediuns } from '@/lib/queries/mediuns'
import type { AppointmentStatus } from '@/types/database'

export const metadata = {
  title: 'Agendamentos',
}

interface Props {
  searchParams: Promise<{
    data?: string
    periodo?: PeriodoAgendamentos | 'todos'
    status?: AppointmentStatus
    busca?: string
    medium_id?: string
    tipo?: 'evento' | 'horario'
  }>
}

/** Período da consulta: o escolhido, ou "proximos" quando nada foi escolhido. */
function periodoDaLista(params: { data?: string; periodo?: string }): PeriodoAgendamentos | undefined {
  if (params.data || params.periodo === 'todos') return undefined
  return (params.periodo as PeriodoAgendamentos | undefined) ?? 'proximos'
}

export default async function AgendamentosPage({ searchParams }: Props) {
  const params = await searchParams
  const periodo = periodoDaLista(params)
  const hoje = hojeBr()
  const [agendamentos, mediuns] = await Promise.all([
    listarAgendamentos({
      data: params.data,
      periodo,
      status: params.status,
      busca: params.busca,
      medium_id: params.medium_id,
      tipo: params.tipo,
    }),
    listarMediuns(),
  ])

  // Na lista dos próximos sem filtro de situação, os pendentes sobem para o topo
  const separarPendentes = periodo === 'proximos' && !params.status
  const pendentes = separarPendentes ? agendamentos.filter((a) => a.status === 'pendente') : []
  const demais = separarPendentes ? agendamentos.filter((a) => a.status !== 'pendente') : agendamentos

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Agendamentos</h1>
        <p className="text-sm text-gray-600 mt-1">
          {agendamentos.length} agendamento{agendamentos.length !== 1 ? 's' : ''} encontrado{agendamentos.length !== 1 ? 's' : ''}
        </p>
      </div>

      <FiltrosAgendamentos mediuns={mediuns} />

      {pendentes.length > 0 && (
        <section aria-labelledby="aguardando" className="space-y-2">
          <h2 id="aguardando" className="text-sm font-semibold uppercase tracking-wide text-amber-800">
            Aguardando você · {pendentes.length}
          </h2>
          <AppointmentTable agendamentos={pendentes} mediuns={mediuns} hoje={hoje} />
        </section>
      )}

      <AppointmentTable
        agendamentos={demais}
        mediuns={mediuns}
        agruparPorDia={periodo !== undefined || !!params.data}
        mostrarExportar
        exportar={agendamentos}
        hoje={hoje}
        vazio={pendentes.length > 0 ? 'Nenhum outro agendamento nesse período.' : 'Nenhum agendamento encontrado.'}
      />
    </div>
  )
}
