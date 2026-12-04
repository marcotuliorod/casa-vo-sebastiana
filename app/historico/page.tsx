// Histórico de agendamentos do consulente ("Meus Agendamentos").
// Só abre com o link enviado ao e-mail do consulente: o token do link fica num
// cookie httpOnly (app/historico/acesso/route.ts) e é validado aqui.
import { maiuscula } from '@/lib/negocio/identidade'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { RodapePublico } from '@/components/shared/RodapePublico'
import { cookies } from 'next/headers'
import { Logo } from '@/components/shared/Logo'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { HistoricoEmailForm } from './HistoricoEmailForm'
import { getHistoricoPorEmail } from '@/lib/queries/appointments'
import { getMediunsNomesMap } from '@/lib/queries/mediuns'
import { sairDoHistorico } from '@/lib/actions/historico'
import { COOKIE_HISTORICO, verificarTokenHistorico } from '@/lib/historico/token'
import { formatarDataExtensoTitulo } from '@/lib/utils/date'
import { Calendar, Clock, Search, Sparkles } from 'lucide-react'
import { negocioAtual } from '@/lib/negocio/atual'

export const metadata = {
  title: 'Meus agendamentos',
  robots: { index: false, follow: false },
}

interface Props {
  searchParams: Promise<{ link?: string }>
}

export default async function HistoricoPage({ searchParams }: Props) {
  // Endereço de negócio que não existe: página não encontrada
  await negocioAtual()
  const { link } = await searchParams
  const jar = await cookies()
  const acesso = verificarTokenHistorico(jar.get(COOKIE_HISTORICO)?.value)

  const agendamentos = acesso ? await getHistoricoPorEmail(acesso.email) : null

  // US-23: batch fetch nomes de médiuns para os cards
  const mediumIds = agendamentos
    ? Array.from(new Set(agendamentos.map((ag) => ag.medium_id).filter(Boolean) as string[]))
    : []
  const mediumNomes = await getMediunsNomesMap(mediumIds)
  const { termos } = await getIdentidade()

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-light via-background to-background">
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="text-center mb-8">
          <Logo size="sm" href="/" />
          <h1 className="mt-4 text-xl font-serif font-semibold text-brand-dark">
            Meus Agendamentos
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            {acesso
              ? <>Agendamentos de <span className="break-all">{acesso.email}</span></>
              : 'Informe o e-mail usado no agendamento e enviaremos um link de acesso'}
          </p>
        </div>

        {!acesso && link === 'invalido' && (
          <p className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800" role="alert">
            Este link expirou ou não é válido. Peça um novo abaixo.
          </p>
        )}

        {acesso ? (
          <form action={sairDoHistorico} className="mb-6 text-right">
            <button type="submit" className="text-xs text-gray-500 hover:text-brand hover:underline">
              Sair
            </button>
          </form>
        ) : (
          <HistoricoEmailForm />
        )}

        {/* Resultados */}
        {agendamentos === null ? null : agendamentos.length === 0 ? (
          <div className="rounded-xl border-2 border-dashed border-gray-200 py-12 text-center">
            <Search className="mx-auto mb-2 h-7 w-7 text-gray-300" aria-hidden="true" />
            <p className="text-gray-500 text-sm">
              Nenhum agendamento encontrado para este e-mail.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            <p className="text-xs text-gray-500 text-right">
              {agendamentos.length} agendamento{agendamentos.length !== 1 ? 's' : ''} encontrado{agendamentos.length !== 1 ? 's' : ''}
            </p>
            {agendamentos.map((ag) => (
              <Link
                key={ag.id}
                href={`/agendamento/${ag.token_publico}?from=historico`}
                className="block bg-white rounded-xl border p-4 hover:border-brand-muted transition-colors"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex items-center gap-2 text-sm text-gray-700">
                      <Calendar className="h-3.5 w-3.5 text-brand-muted flex-shrink-0" />
                      <span className="font-medium">
                        {formatarDataExtensoTitulo(ag.data_agendada)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                      <Clock className="h-3.5 w-3.5 text-brand-muted flex-shrink-0" />
                      <span>{ag.hora_inicio.slice(0, 5)} — {ag.hora_fim.slice(0, 5)}</span>
                    </div>
                    {ag.medium_id && (
                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Sparkles className="h-3 w-3 text-brand-dark flex-shrink-0" />
                        <span>Com: {mediumNomes[ag.medium_id] ?? maiuscula(termos.profissional)}</span>
                      </div>
                    )}
                  </div>
                  <StatusBadge status={ag.status} />
                </div>
              </Link>
            ))}
          </div>
        )}

        <div className="mt-8 text-center">
          <Link href="/agendar" className="inline-block py-2 text-sm text-brand-dark underline underline-offset-2">
            Fazer novo agendamento →
          </Link>
        </div>
        <RodapePublico />
      </div>
    </div>
  )
}
