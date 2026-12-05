// Visão geral: página inicial do painel. No celular, o que pede ação vem primeiro:
// pedidos a confirmar, o link para mandar aos clientes e os atendimentos de hoje.
import { formatInTimeZone } from 'date-fns-tz'
import { startOfMonth, endOfMonth, addMonths, format } from 'date-fns'
import { StatCard } from '@/components/admin/StatCard'
import { AppointmentTable } from '@/components/admin/AppointmentTable'
import { CalendarioMes } from './_components/CalendarioMes'
import { SeuLink } from './_components/SeuLink'
import { PrimeirosPassos } from './_components/PrimeirosPassos'
import { getPrimeirosPassos } from '@/lib/queries/primeiros-passos'
import { contarPedidosAbertos } from '@/lib/queries/pedidos-dados'
import { getInfoCasa } from '@/lib/queries/casa'
import { getEstatisticas, listarAgendamentos } from '@/lib/queries/appointments'
import { listarMediuns } from '@/lib/queries/mediuns'
import { getContagensPorDia } from '@/lib/queries/calendario'
import { urlDoNegocio } from '@/lib/negocio/atual'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { referencias } from '@/lib/negocio/identidade'
import { formatarDataExtensoTitulo } from '@/lib/utils/date'
import { Calendar, AlertCircle, AlertTriangle, Clock, TrendingUp } from 'lucide-react'
import Link from 'next/link'

export const metadata = {
  // A página de entrada do painel não herda o modelo "· Painel" do próprio layout
  title: { absolute: 'Visão geral · Painel' },
}

/** Quantos pedidos pendentes aparecem na Visão geral; o resto fica na tela Agendamentos. */
const PENDENTES_NA_VISAO = 5

export default async function AdminVisaoGeral() {
  const hoje = new Date()
  const hojeStr = formatInTimeZone(hoje, 'America/Sao_Paulo', 'yyyy-MM-dd')
  const mesAtualStr = formatInTimeZone(hoje, 'America/Sao_Paulo', 'yyyy-MM')
  const dataInicio = format(startOfMonth(hoje), 'yyyy-MM-dd')
  const dataFim = format(endOfMonth(addMonths(hoje, 1)), 'yyyy-MM-dd')

  const [stats, agendamentosHoje, pendentes, mediuns, contagens, url, identidade, passos, pedidosDados] = await Promise.all([
    getEstatisticas(),
    listarAgendamentos({ data: hojeStr }),
    listarAgendamentos({ periodo: 'proximos', status: 'pendente' }),
    listarMediuns(),
    getContagensPorDia(dataInicio, dataFim),
    urlDoNegocio(),
    getIdentidade(),
    getInfoCasa().then(getPrimeirosPassos),
    contarPedidosAbertos(),
  ])
  const hojeSemPendentes = agendamentosHoje.filter((a) => a.status !== 'pendente')

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Visão geral</h1>
        <p className="text-sm text-gray-600 mt-1">{formatarDataExtensoTitulo(hojeStr)}</p>
      </div>

      <PrimeirosPassos passos={passos} />

      {pedidosDados > 0 && (
        <Link
          href="/admin/pedidos-dados"
          className="flex items-start gap-3 rounded-lg border border-amber-200 border-l-4 border-l-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-800 hover:bg-amber-100 transition-colors"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {pedidosDados === 1
              ? 'Há 1 pedido sobre dados pessoais esperando resposta.'
              : `Há ${pedidosDados} pedidos sobre dados pessoais esperando resposta.`}{' '}
            <span className="font-medium underline underline-offset-2">Ver pedidos</span>
          </span>
        </Link>
      )}

      {pendentes.length > 0 && (
        <section aria-labelledby="aguardando" className="space-y-2">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="aguardando" className="text-sm font-semibold uppercase tracking-wide text-amber-800">
              Aguardando você · {pendentes.length}
            </h2>
            {pendentes.length > PENDENTES_NA_VISAO && (
              <Link href="/admin/agendamentos?status=pendente" className="text-sm text-brand underline-offset-2 hover:underline">
                Ver todos
              </Link>
            )}
          </div>
          <AppointmentTable agendamentos={pendentes.slice(0, PENDENTES_NA_VISAO)} mediuns={mediuns} hoje={hojeStr} />
        </section>
      )}

      <SeuLink url={url} onde={referencias(identidade).naNome} />

      {/* Agendamentos de hoje (os pendentes já aparecem acima) */}
      <section aria-labelledby="hoje" className="space-y-2">
        <h2 id="hoje" className="text-lg font-semibold text-gray-800">
          Hoje
        </h2>
        <AppointmentTable
          agendamentos={hojeSemPendentes}
          mediuns={mediuns}
          hoje={hojeStr}
          vazio="Nenhum agendamento confirmado para hoje."
        />
      </section>

      {/* Cards de estatísticas, clicáveis: filtram os agendamentos */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          titulo="Hoje"
          valor={stats.hoje}
          descricao="agendamentos"
          icone={Clock}
          cor="purple"
          href="/admin/agendamentos?periodo=hoje"
        />
        <StatCard
          titulo="Próximos 7 dias"
          valor={stats.semana}
          descricao="agendamentos"
          icone={Calendar}
          cor="amber"
          href="/admin/agendamentos?periodo=7dias"
        />
        <StatCard
          titulo="Este mês"
          valor={stats.mes}
          descricao="agendamentos"
          icone={TrendingUp}
          cor="green"
          href="/admin/agendamentos?periodo=mes"
        />
        <StatCard
          titulo="Pendentes"
          valor={stats.pendentes}
          descricao="aguardando confirmação"
          icone={AlertCircle}
          cor="amber"
          href="/admin/agendamentos?status=pendente"
        />
      </div>

      {/* Calendário mensal */}
      <CalendarioMes contagens={contagens} mesInicial={mesAtualStr} hoje={hojeStr} />
    </div>
  )
}
