export const dynamic = 'force-dynamic'

import { notFound } from 'next/navigation'
import { asc } from 'drizzle-orm'
import { db } from '@/lib/db'
import { membrosNegocio } from '@/lib/db/schema'
import { getUsuarioPlataforma } from '@/lib/auth/admin'
import { comoOperacaoGeral, negocioPadraoId } from '@/lib/negocio/contexto'
import { todosOsNegocios } from '@/lib/negocio/membros'
import { todasAsAssinaturas } from '@/lib/cobranca/assinatura'
import { PLANOS, type Plano } from '@/lib/cobranca/planos'
import { negocioDoPainel } from '@/lib/negocio/painel'
import { abrirNoPainel, alternarNegocioAtivo, removerDono } from '@/lib/actions/negocios'
import { AdminCard, AdminCardBody, AdminCardSub } from '@/components/admin/AdminCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { FormAdicionarDono, FormNovoNegocio } from './FormsNegocio'

export const metadata = {
  title: 'Negócios',
}

export default async function NegociosPage() {
  if (!(await getUsuarioPlataforma())) notFound()

  const [lista, membros, aberto, assinaturas] = await Promise.all([
    todosOsNegocios(),
    comoOperacaoGeral(() =>
      db
        .select({ negocioId: membrosNegocio.negocioId, email: membrosNegocio.email })
        .from(membrosNegocio)
        .orderBy(asc(membrosNegocio.criadoEm)),
    ),
    negocioDoPainel(),
    todasAsAssinaturas(),
  ])
  const base = (process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000').replace(/\/+$/, '')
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

      <ul className="space-y-4">
        {lista.map((n) => {
          const donos = membros.filter((m) => m.negocioId === n.id)
          const assinatura = assinaturas.find((a) => a.negocioId === n.id)
          const ehPadrao = n.id === padrao
          const endereco = ehPadrao ? base : `${base}/${n.slug}`
          return (
            <li key={n.id}>
              <AdminCard>
                <AdminCardBody className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-semibold text-gray-900">{n.nome}</h2>
                    {n.id === aberto ? <Badge variant="secondary">Aberto no painel</Badge> : null}
                    {ehPadrao ? <Badge variant="outline">Endereço principal</Badge> : null}
                    {!n.ativo ? <Badge variant="destructive">Desligado</Badge> : null}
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
    </div>
  )
}
