export const dynamic = 'force-dynamic'

// Indicadores de crescimento da Calmarca: só a plataforma (ADMIN_EMAILS) vê.
// Cálculos em lib/metricas/calculo.ts; dados em lib/metricas/dados.ts.
import { notFound } from 'next/navigation'
import { AlertTriangle, CheckCircle2, CircleDashed, MinusCircle } from 'lucide-react'
import { getUsuarioPlataforma } from '@/lib/auth/admin'
import { dadosDasMetricas } from '@/lib/metricas/dados'
import { calcularMetricas, type Formato, type Indicador, type Situacao } from '@/lib/metricas/calculo'
import { reais } from '@/lib/cobranca/planos'
import { AdminCard, AdminCardBody } from '@/components/admin/AdminCard'
import { cn } from '@/lib/utils/cn'

export const metadata = {
  title: 'Indicadores',
}

function formatar(valor: number | null, formato: Formato): string {
  if (valor === null) return '—'
  switch (formato) {
    case 'pct':
      return `${valor}%`
    case 'reais':
      return reais(valor)
    case 'dias':
      return `${valor.toLocaleString('pt-BR')} ${valor === 1 ? 'dia' : 'dias'}`
    case 'decimal':
      return valor.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
    default:
      return valor.toLocaleString('pt-BR')
  }
}

const SITUACOES: Record<Situacao, { rotulo: string; icone: typeof CheckCircle2; classe: string }> = {
  na_meta: { rotulo: 'Na meta', icone: CheckCircle2, classe: 'bg-emerald-50 text-emerald-800 border-emerald-200' },
  abaixo: { rotulo: 'Abaixo da meta', icone: MinusCircle, classe: 'bg-amber-50 text-amber-900 border-amber-200' },
  alerta: { rotulo: 'Alerta', icone: AlertTriangle, classe: 'bg-red-50 text-red-800 border-red-200' },
  sem_dados: { rotulo: 'Sem dados ainda', icone: CircleDashed, classe: 'bg-gray-50 text-gray-600 border-gray-200' },
}

function CartaoIndicador({ indicador }: { indicador: Indicador }) {
  const situacao = SITUACOES[indicador.situacao]
  const Icone = situacao.icone
  return (
    <AdminCard>
      <AdminCardBody className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-gray-900">{indicador.titulo}</h3>
          <span
            className={cn(
              'inline-flex flex-shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium',
              situacao.classe,
            )}
          >
            <Icone className="h-3.5 w-3.5" aria-hidden="true" />
            {situacao.rotulo}
          </span>
        </div>
        <p className="text-3xl font-semibold tabular-nums text-gray-900">
          {formatar(indicador.valor, indicador.formato)}
        </p>
        <p className="text-sm text-gray-600">{indicador.explicacao}.</p>
        <p className="text-xs text-gray-600">
          Meta: {indicador.metaTexto} · Alerta: {indicador.alertaTexto}
        </p>
      </AdminCardBody>
    </AdminCard>
  )
}

function dataCurta(dia: string): string {
  const [, mes, d] = dia.split('-')
  return `${d}/${mes}`
}

export default async function IndicadoresPage() {
  if (!(await getUsuarioPlataforma())) notFound()

  const resumo = calcularMetricas(await dadosDasMetricas(), new Date())
  const variacao = resumo.agendamentos7d - resumo.agendamentos7dAnteriores
  const maiorSemana = Math.max(1, ...resumo.semanas.map((s) => s.total))

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Indicadores</h1>
        <p className="text-sm text-gray-600 mt-1">
          Fase atual: <strong className="text-gray-700">{resumo.fase.nome}</strong> ({resumo.fase.periodo}). Os números
          não incluem a Casa nem o Espaço Respiro, que é só uma demonstração. Agendamentos cancelados depois também contam,
          porque a marcação pelo link aconteceu.
        </p>
      </div>

      {/* Indicador principal */}
      <AdminCard>
        <AdminCardBody className="space-y-4">
          <div>
            <h2 className="font-semibold text-gray-900">Agendamentos feitos pelos clientes</h2>
            <p className="text-sm text-gray-600">O indicador principal: marcações feitas pelo link dos negócios.</p>
          </div>
          <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
            <p>
              <span className="text-4xl font-semibold tabular-nums text-gray-900">{resumo.agendamentos7d}</span>{' '}
              <span className="text-sm text-gray-600">nos últimos 7 dias</span>
            </p>
            <p className="text-sm text-gray-600">
              {variacao === 0
                ? 'Igual aos 7 dias anteriores'
                : `${variacao > 0 ? '+' : '−'}${Math.abs(variacao)} em relação aos 7 dias anteriores (${resumo.agendamentos7dAnteriores})`}
            </p>
          </div>

          <figure>
            <figcaption className="text-xs font-medium text-gray-600 mb-2">
              Por semana, de segunda a domingo. A barra tracejada é a semana atual, ainda em curso.
            </figcaption>
            <ol className="flex h-40 items-end gap-2" aria-label="Agendamentos por semana">
              {resumo.semanas.map((s, i) => {
                const atual = i === resumo.semanas.length - 1
                return (
                  <li
                    key={s.inicio}
                    className="flex h-full flex-1 flex-col items-center justify-end gap-1"
                    title={`Semana de ${dataCurta(s.inicio)}: ${s.total} agendamento${s.total === 1 ? '' : 's'}`}
                  >
                    <span className="sr-only">
                      Semana de {dataCurta(s.inicio)}: {s.total} agendamento{s.total === 1 ? '' : 's'}
                      {atual ? ' (semana atual, ainda em curso)' : ''}
                    </span>
                    <span className="text-xs tabular-nums text-gray-700" aria-hidden="true">
                      {s.total}
                    </span>
                    <span
                      className={cn(
                        'w-full max-w-10 rounded-t',
                        atual ? 'border-2 border-b-0 border-dashed border-brand bg-brand/25' : 'bg-brand',
                      )}
                      style={{ height: `${Math.max(2, (s.total / maiorSemana) * 100)}%` }}
                      aria-hidden="true"
                    />
                    <span className="text-xs tabular-nums text-gray-600" aria-hidden="true">
                      {dataCurta(s.inicio)}
                    </span>
                  </li>
                )
              })}
            </ol>
          </figure>
        </AdminCardBody>
      </AdminCard>

      {/* Números gerais */}
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { rotulo: 'Negócios cadastrados', valor: String(resumo.negociosCadastrados) },
          { rotulo: 'Em uso', valor: String(resumo.negociosEmUso) },
          { rotulo: 'Assinaturas pagas', valor: String(resumo.pagantes) },
          { rotulo: 'Receita mensal', valor: reais(resumo.receitaMensalCentavos) },
          { rotulo: 'Ativos (7 dias)', valor: String(resumo.negociosAtivos7d) },
          { rotulo: 'Lista de espera', valor: String(resumo.listaEsperaTotal) },
          { rotulo: 'Novos na lista (7 dias)', valor: String(resumo.listaEspera7d) },
          { rotulo: 'Agendamentos (7 dias)', valor: String(resumo.agendamentos7d) },
        ].map((n) => (
          <div key={n.rotulo} className="flex flex-col justify-between gap-1 rounded-lg border p-3">
            <dt className="text-xs text-gray-600">{n.rotulo}</dt>
            <dd className="text-xl font-semibold tabular-nums text-gray-900">{n.valor}</dd>
          </div>
        ))}
      </dl>

      <section className="space-y-3">
        <h2 className="font-semibold text-gray-900">Metas da fase</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {resumo.indicadores.map((i) => (
            <CartaoIndicador key={i.id} indicador={i} />
          ))}
        </div>
      </section>

      <p className="text-xs text-gray-600">
        Visitas, cliques e as etapas em que as pessoas desistem de marcar ficam no PostHog. A captação (abordagens, respostas e
        conversas) fica no painel do projeto.
      </p>
    </div>
  )
}
