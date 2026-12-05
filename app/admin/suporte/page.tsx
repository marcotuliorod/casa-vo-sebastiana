export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { redirect } from 'next/navigation'
import { formatInTimeZone } from 'date-fns-tz'
import { getUsuarioDoPainel } from '@/lib/auth/admin'
import { AdminCard, AdminCardBody } from '@/components/admin/AdminCard'
import { FormChamado } from '@/components/suporte/FormChamado'
import { SeloEstadoChamado } from '@/components/suporte/EstadoChamado'
import { chamadosDoEmail, todosOsChamados } from '@/lib/suporte/consultas'
import { numeroDoChamado, PRAZO_RESPOSTA, SETOR_SUPORTE } from '@/lib/suporte/chamados'
import { FUSO_HORARIO_BR } from '@/lib/utils/date'
import { EMAIL_CALMARCA } from '@/lib/termos/versao'

export const metadata = { title: 'Relatar problema' }

export default async function SuportePainelPage() {
  const usuario = await getUsuarioDoPainel()
  if (!usuario?.email) redirect('/auth/login')
  const lista = usuario.plataforma ? await todosOsChamados() : await chamadosDoEmail(usuario.email)

  const formulario = (
    <AdminCard className="bg-white">
      <AdminCardBody>
        <FormChamado origem="painel" emailDaSessao={usuario.email} />
      </AdminCardBody>
    </AdminCard>
  )

  const listaDeChamados = (
    <section className="space-y-3" aria-labelledby="titulo-chamados">
      <h2 id="titulo-chamados" className="font-semibold text-gray-900">
        {usuario.plataforma ? 'Todos os chamados' : 'Seus chamados'}
      </h2>
      {lista.length === 0 ? (
        <p className="rounded-lg border border-dashed bg-white p-6 text-center text-sm text-gray-600">
          Nenhum chamado por enquanto.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border bg-white">
          {lista.map((c) => (
            <li key={c.numero}>
              <Link
                href={`/admin/suporte/${c.numero}`}
                className="flex min-h-11 flex-col gap-1 px-4 py-3 hover:bg-gray-50 sm:flex-row sm:items-center sm:gap-4"
              >
                <span className="flex items-center gap-2 sm:w-40 sm:shrink-0">
                  <span className="font-medium text-gray-900 tabular-nums">{numeroDoChamado(c.numero)}</span>
                  <SeloEstadoChamado estado={c.estado} />
                </span>
                <span className="min-w-0 flex-1 truncate text-sm text-gray-700">{c.descricao}</span>
                <span className="truncate text-xs text-gray-600 sm:w-52 sm:shrink-0 sm:text-right">
                  {usuario.plataforma ? `${c.negocio ?? 'Calmarca'} · ${c.origem === 'painel' ? 'painel' : 'página'} · ` : ''}
                  {formatInTimeZone(c.criadoEm, FUSO_HORARIO_BR, 'dd/MM HH:mm')}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )

  if (usuario.plataforma) {
    return (
      <div className="space-y-6 max-w-3xl">
        <div>
          <h1 className="text-2xl font-serif font-bold text-gray-900">Chamados de suporte</h1>
          <p className="text-sm text-gray-600 mt-1">
            Chamados recebidos de donos de negócio (pelo painel) e de clientes e visitantes (pelas páginas públicas).
            O prazo de resposta prometido é de {PRAZO_RESPOSTA}.
          </p>
        </div>
        {listaDeChamados}
        <details className="group rounded-lg border bg-white">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 text-sm font-medium text-gray-900">
            Abrir um chamado de teste
          </summary>
          <div className="border-t p-4">
            <FormChamado origem="painel" emailDaSessao={usuario.email} />
          </div>
        </details>
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Relatar problema</h1>
        <p className="text-sm text-gray-600 mt-1">
          Algo não funcionou como deveria? Conte para o {SETOR_SUPORTE}. Cada chamado recebe um número, e a
          resposta chega por e-mail em {PRAZO_RESPOSTA}. Se preferir, escreva para{' '}
          <a href={`mailto:${EMAIL_CALMARCA}`} className="underline underline-offset-2">
            {EMAIL_CALMARCA}
          </a>
          .
        </p>
      </div>
      {formulario}
      {listaDeChamados}
    </div>
  )
}
