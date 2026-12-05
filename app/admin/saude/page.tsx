export const dynamic = 'force-dynamic'

import { notFound } from 'next/navigation'
import { formatInTimeZone } from 'date-fns-tz'
import { AlertTriangle, Bug, Inbox, LifeBuoy } from 'lucide-react'
import { getUsuarioPlataforma } from '@/lib/auth/admin'
import { AdminCard, AdminCardBody } from '@/components/admin/AdminCard'
import { StatCard } from '@/components/admin/StatCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { errosRecentes, resumoDeSaude } from '@/lib/suporte/consultas'
import { marcarErroResolvido } from '@/lib/actions/saude'
import { FUSO_HORARIO_BR } from '@/lib/utils/date'

export const metadata = { title: 'Saúde do sistema' }

const ORIGEM: Record<string, string> = {
  servidor: 'Servidor',
  navegador: 'Navegador',
  registro: 'Registro do servidor',
}

export default async function SaudePage() {
  if (!(await getUsuarioPlataforma())) notFound()
  const [resumo, erros] = await Promise.all([resumoDeSaude(7), errosRecentes(30)])

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Saúde do sistema</h1>
        <p className="text-sm text-gray-600 mt-1">
          Erros registrados nos últimos 30 dias e o número de chamados de suporte. Quando um erro aparece pela
          primeira vez, ou volta a acontecer depois de mais de um dia, chega um aviso por e-mail. Se o site sair do
          ar, o monitor do servidor e o vigia externo também avisam por e-mail.
        </p>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard titulo="Erros pendentes" descricao="últimos 30 dias" valor={resumo.errosPendentes} icone={AlertTriangle} cor={resumo.errosPendentes ? 'amber' : 'purple'} />
        <StatCard titulo="Erros" descricao="últimos 7 dias" valor={resumo.errosNaSemana} icone={Bug} />
        <StatCard titulo="Chamados" descricao="em aberto · ver lista" valor={resumo.chamadosAbertos} icone={LifeBuoy} href="/admin/suporte" />
        <StatCard titulo="Chamados novos" descricao="últimos 7 dias" valor={resumo.chamadosNovos} icone={Inbox} />
      </div>

      <section className="space-y-3" aria-labelledby="titulo-erros">
        <h2 id="titulo-erros" className="font-semibold text-gray-900">
          Erros
        </h2>
        {erros.length === 0 ? (
          <p className="text-sm text-gray-600">Nenhum erro nos últimos 30 dias.</p>
        ) : (
          <ul className="space-y-3">
            {erros.map((e) => (
              <li key={e.id}>
                <AdminCard className="bg-white">
                  <AdminCardBody className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {e.resolvidoEm ? <Badge variant="success">Resolvido</Badge> : <Badge variant="warning">Pendente</Badge>}
                      <Badge variant="outline">{ORIGEM[e.origem] ?? e.origem}</Badge>
                      <span className="text-xs text-gray-600">
                        {e.contagem} {e.contagem === 1 ? 'vez' : 'vezes'} · última em{' '}
                        {formatInTimeZone(e.ultimoEm, FUSO_HORARIO_BR, 'dd/MM HH:mm')} · primeira em{' '}
                        {formatInTimeZone(e.primeiroEm, FUSO_HORARIO_BR, 'dd/MM HH:mm')}
                      </span>
                    </div>
                    <p className="break-words text-sm font-medium text-gray-900">{e.mensagem}</p>
                    {e.pagina ? <p className="text-xs text-gray-600">Página: {e.pagina}</p> : null}
                    {e.detalhe ? (
                      <details className="text-xs text-gray-700">
                        <summary className="cursor-pointer py-1 text-gray-600">Detalhes técnicos</summary>
                        <pre className="mt-1 overflow-x-auto whitespace-pre-wrap rounded bg-gray-50 p-2">{e.detalhe}</pre>
                      </details>
                    ) : null}
                    {e.resolvidoEm ? null : (
                      <form action={marcarErroResolvido}>
                        <input type="hidden" name="id" value={e.id} />
                        <Button type="submit" variant="outline" size="sm">
                          Marcar como resolvido
                        </Button>
                      </form>
                    )}
                  </AdminCardBody>
                </AdminCard>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
