export const dynamic = 'force-dynamic'

import { dominiosConfigurados, urlDaCalmarca, urlDoNegocioPadrao } from '@/lib/negocio/dominios'
import { notFound } from 'next/navigation'
import { asc, desc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { listaEspera, membrosNegocio } from '@/lib/db/schema'
import { getUsuarioPlataforma } from '@/lib/auth/admin'
import { comoOperacaoGeral, negocioPadraoId } from '@/lib/negocio/contexto'
import { todosOsNegocios } from '@/lib/negocio/membros'
import { apagarEm, situacaoDoNegocio } from '@/lib/negocio/encerramento'
import { formatInTimeZone } from 'date-fns-tz'
import { formatarData, FUSO_HORARIO_BR } from '@/lib/utils/date'
import { todasAsAssinaturas } from '@/lib/cobranca/assinatura'
import { PLANOS, type Plano } from '@/lib/cobranca/planos'
import { negocioDoPainel } from '@/lib/negocio/painel'
import { abrirNoPainel, alternarNegocioAtivo, removerDono } from '@/lib/actions/negocios'
import { AdminCard, AdminCardBody, AdminCardSub } from '@/components/admin/AdminCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FormAdicionarDono, FormDemonstracao, FormNovoNegocio } from './FormsNegocio'
import { SLUG_DEMONSTRACAO } from '@/lib/negocio/demonstracao'

export const metadata = {
  title: 'Negócios',
}

export default async function NegociosPage() {
  if (!(await getUsuarioPlataforma())) notFound()

  const [lista, membros, aberto, assinaturas, espera] = await Promise.all([
    todosOsNegocios(),
    comoOperacaoGeral(() =>
      db
        .select({ negocioId: membrosNegocio.negocioId, email: membrosNegocio.email })
        .from(membrosNegocio)
        .orderBy(asc(membrosNegocio.criadoEm)),
    ),
    negocioDoPainel(),
    todasAsAssinaturas(),
    comoOperacaoGeral(() => db.select().from(listaEspera).orderBy(desc(listaEspera.criadoEm))),
  ])
  const base = urlDaCalmarca()
  const basePadrao = urlDoNegocioPadrao()
  // Com dois endereços, a página da Calmarca é a raiz de calmarca.com
  const paginaCalmarca = dominiosConfigurados() ? base : `${base}/calmarca`
  const padrao = negocioPadraoId()

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Negócios</h1>
        <p className="text-sm text-gray-500 mt-1">
          Cada negócio tem a própria página de agendamento e o próprio painel. Quem você cadastrar como responsável
          entra no painel com o link de acesso enviado por e-mail e só vê o negócio dele.
        </p>
      </div>

      <AdminCard>
        <AdminCardBody className="space-y-3">
          <h2 className="font-semibold text-gray-900">Cadastrar negócio</h2>
          <FormNovoNegocio baseUrl={base} />
        </AdminCardBody>
      </AdminCard>

      {!lista.some((n) => n.slug === SLUG_DEMONSTRACAO) ? (
        <AdminCard>
          <AdminCardBody className="space-y-3">
            <div>
              <h2 className="font-semibold text-gray-900">Negócio de demonstração</h2>
              <p className="text-sm text-gray-500 mt-1">
                Cria o Espaço Respiro, o exemplo usado nos materiais de divulgação, com terapeutas, horários, clientes e
                agendamentos fictícios. Você fica como responsável por ele. Nenhum e-mail é enviado a esses clientes.
              </p>
            </div>
            <FormDemonstracao />
          </AdminCardBody>
        </AdminCard>
      ) : null}

      <ul className="space-y-4">
        {lista.map((n) => {
          const donos = membros.filter((m) => m.negocioId === n.id)
          const assinatura = assinaturas.find((a) => a.negocioId === n.id)
          const ehPadrao = n.id === padrao
          const endereco = ehPadrao ? basePadrao : `${base}/${n.slug}`
          const situacao = situacaoDoNegocio(n)
          return (
            <li key={n.id}>
              <AdminCard>
                <AdminCardBody className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-gray-900">{n.nome}</h2>
                    {n.id === aberto ? <Badge variant="secondary">Aberto no painel</Badge> : null}
                    {ehPadrao ? <Badge variant="outline">Endereço principal</Badge> : null}
                    {situacao.tipo === 'exportacao' ? (
                      <Badge variant="destructive">
                        Desligado · dono baixa os dados até {formatInTimeZone(situacao.ate, FUSO_HORARIO_BR, 'dd/MM/yyyy')}
                      </Badge>
                    ) : situacao.tipo === 'encerrado' ? (
                      <Badge variant="destructive">
                        Desligado · sem acesso do dono
                        {n.desligadoEm
                          ? ` · dados apagados em ${formatInTimeZone(apagarEm(n.desligadoEm), FUSO_HORARIO_BR, 'dd/MM/yyyy')}`
                          : ''}
                      </Badge>
                    ) : null}
                    {assinatura ? (
                      <Badge
                        variant={
                          assinatura.situacao === 'ativa'
                            ? 'success'
                            : assinatura.situacao === 'cancelada'
                              ? 'secondary'
                              : 'warning'
                        }
                      >
                        {PLANOS[assinatura.plano as Plano]?.nome ?? assinatura.plano}: {assinatura.situacao}
                      </Badge>
                    ) : !ehPadrao ? (
                      <Badge variant="outline">Sem assinatura</Badge>
                    ) : null}
                    {n.cobranca.tipo === 'suspensa' ? (
                      <Badge variant="destructive">
                        Suspenso por atraso desde {formatarData(n.cobranca.suspensaDesde)}
                      </Badge>
                    ) : n.cobranca.tipo === 'atrasada' ? (
                      <Badge variant="warning">Suspende em {formatarData(n.cobranca.suspendeEm)}</Badge>
                    ) : null}
                  </div>
                  <p className="text-sm">
                    <a href={endereco} target="_blank" rel="noreferrer" className="text-brand underline break-all">
                      {endereco}
                    </a>
                  </p>
                  <div className="text-sm text-gray-600">
                    <p className="font-medium text-gray-700">Quem administra</p>
                    {donos.length === 0 ? (
                      <p className="text-gray-500">
                        {ehPadrao ? 'Só a plataforma (e quem recebe os avisos do servidor).' : 'Ninguém ainda.'}
                      </p>
                    ) : (
                      <ul className="mt-1 space-y-1">
                        {donos.map((d) => (
                          <li key={d.email} className="flex flex-wrap items-center gap-2">
                            <span className="break-all">{d.email}</span>
                            <form action={removerDono}>
                              <input type="hidden" name="negocio_id" value={n.id} />
                              <input type="hidden" name="email" value={d.email} />
                              <button type="submit" className="text-xs text-red-600 hover:underline">
                                tirar acesso
                              </button>
                            </form>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </AdminCardBody>
                <AdminCardSub className="space-y-3">
                  <FormAdicionarDono negocioId={n.id} />
                  <div className="flex flex-wrap gap-2">
                    {n.id !== aberto ? (
                      <form action={abrirNoPainel}>
                        <input type="hidden" name="negocio_id" value={n.id} />
                        <Button type="submit" variant="outline" size="sm">
                          Abrir no painel
                        </Button>
                      </form>
                    ) : null}
                    {!ehPadrao ? (
                      <form action={alternarNegocioAtivo}>
                        <input type="hidden" name="negocio_id" value={n.id} />
                        <Button type="submit" variant="outline" size="sm">
                          {n.ativo ? 'Desligar' : 'Religar'}
                        </Button>
                      </form>
                    ) : null}
                  </div>
                </AdminCardSub>
              </AdminCard>
            </li>
          )
        })}
      </ul>

      <AdminCard>
        <AdminCardBody className="space-y-3">
          <div>
            <h2 className="font-semibold text-gray-900">Lista de espera da Calmarca</h2>
            <p className="text-sm text-gray-500 mt-1">
              Quem se inscreveu na página{' '}
              <a href={paginaCalmarca} target="_blank" rel="noreferrer" className="text-brand underline">
                {paginaCalmarca.replace(/^https?:\/\//, '')}
              </a>
              . Para convidar, cadastre o negócio acima com o e-mail da pessoa. Mande novidades por e-mail só para quem
              tem o selo “aceita novidades”, sempre pelas campanhas do Resend (elas trazem o link para sair).
            </p>
          </div>
          {espera.length === 0 ? (
            <p className="text-sm text-gray-500">Ninguém ainda.</p>
          ) : (
            <ul className="divide-y text-sm">
              {espera.map((p) => (
                <li key={p.id} className="py-2.5 space-y-0.5">
                  <p className="font-medium text-gray-900">
                    {p.nome}{' '}
                    <span className="font-normal text-gray-500">
                      · {p.atividade}
                      {p.cidade ? ` · ${p.cidade}` : ''} · {p.formato === 'espaco' ? 'espaço' : 'sozinho(a)'}
                    </span>
                    {p.aceitaNovidades ? (
                      <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                        aceita novidades
                      </span>
                    ) : null}
                  </p>
                  <p className="text-gray-600 break-all">
                    <a href={`mailto:${p.email}`} className="text-brand underline">{p.email}</a>
                    {p.whatsapp ? (
                      <>
                        {' · '}
                        <a
                          href={`https://wa.me/${whatsappInternacional(p.whatsapp)}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-brand underline"
                        >
                          {p.whatsapp}
                        </a>
                      </>
                    ) : null}
                    <span className="text-gray-400">
                      {' · '}
                      {p.criadoEm.toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' })}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          )}
        </AdminCardBody>
      </AdminCard>
    </div>
  )
}

/** "(31) 99999-9999" vira "5531999999999" para o link do WhatsApp. */
function whatsappInternacional(numero: string): string {
  const digitos = numero.replace(/\D/g, '')
  return digitos.startsWith('55') && digitos.length > 11 ? digitos : `55${digitos}`
}
