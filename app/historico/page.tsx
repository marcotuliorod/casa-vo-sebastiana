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
import { dadosDoClientePorEmail, pedidosDoEmail } from '@/lib/queries/pedidos-dados'
import { NOME_TIPO, prazoDoPedido } from '@/lib/pedidos-dados/regras'
import { referencias } from '@/lib/negocio/identidade'
import { PedidoDadosForm } from './PedidoDadosForm'
import { formatarTelefone } from '@/lib/utils/phone'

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
  const identidade = await getIdentidade()
  const { termos } = identidade
  const [cadastros, pedidos] = acesso
    ? await Promise.all([dadosDoClientePorEmail(acesso.email), pedidosDoEmail(acesso.email)])
    : [[], []]

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-light via-background to-background">
      <div className="mx-auto max-w-md px-4 py-10">
        <div className="text-center mb-8">
          <Logo size="sm" href="/" />
          <h1 className="mt-4 text-xl font-serif font-semibold text-brand-dark">
            Meus agendamentos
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

        {acesso && (cadastros.length > 0 || pedidos.length > 0) && (
          <section aria-labelledby="seus-dados" className="mt-10 space-y-3">
            <div>
              <h2 id="seus-dados" className="text-lg font-serif font-semibold text-brand-dark">
                Seus dados
              </h2>
              <p className="text-sm text-gray-500 mt-1">
                {cadastros.length > 0
                  ? <>O que {referencias(identidade).oNome} guarda sobre você. Se algo estiver errado, ou se quiser que
                    seus dados sejam apagados, faça o pedido abaixo.</>
                  : <>{maiuscula(referencias(identidade).oNome)} não guarda mais nenhum cadastro com este e-mail.</>}
              </p>
            </div>
            {cadastros.map((c, i) => (
              <dl
                key={i}
                className="rounded-xl border bg-white p-4 text-sm grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-x-4 gap-y-0.5 sm:gap-y-1.5"
              >
                <Campo rotulo="Nome">{c.nome}</Campo>
                <Campo rotulo="Telefone">{formatarTelefone(c.telefone)}</Campo>
                <Campo rotulo="E-mail">{c.email}</Campo>
                {c.notas && <Campo rotulo="Observações">{c.notas}</Campo>}
                <Campo rotulo="Cadastro">{dataCurta(c.criadoEm)}</Campo>
                <Campo rotulo="Autorização de uso dos dados">
                  {c.consentimentoEm ? `Dada em ${dataCurta(c.consentimentoEm)}` : 'Sem registro'}
                </Campo>
                <Campo rotulo="Avisos por WhatsApp">
                  {c.whatsappAutorizadoEm ? `Autorizados em ${dataCurta(c.whatsappAutorizadoEm)}` : 'Não'}
                </Campo>
              </dl>
            ))}

            {pedidos.length > 0 && (
              <ul className="space-y-2" aria-label="Seus pedidos">
                {pedidos.map((p) => (
                  <li key={p.id} className="rounded-xl bg-brand-light px-4 py-3 text-sm text-gray-700">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <strong className="font-medium text-gray-900">{NOME_TIPO[p.tipo]}</strong>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          p.situacao === 'atendido' ? 'bg-green-50 text-green-800' : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {p.situacao === 'atendido' ? 'Atendido' : 'Em análise'}
                      </span>
                    </div>
                    <p className="mt-1">
                      Pedido em {dataCurta(p.criadoEm)}.{' '}
                      {p.situacao === 'atendido'
                        ? `Atendido em ${dataCurta(p.atendidoEm ?? p.criadoEm)}.`
                        : `Resposta por e-mail até ${dataCurta(prazoDoPedido(p.criadoEm))}.`}
                    </p>
                  </li>
                ))}
              </ul>
            )}

            {cadastros.length > 0 && <PedidoDadosForm quemResponde={maiuscula(referencias(identidade).oNome)} />}
          </section>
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

function dataCurta(data: Date): string {
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' })
}

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="mt-2 first:mt-0 text-gray-500 sm:mt-0">{rotulo}</dt>
      <dd className="text-gray-800 [overflow-wrap:anywhere] whitespace-pre-line">{children}</dd>
    </>
  )
}
