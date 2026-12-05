// Pedidos dos clientes sobre os próprios dados (LGPD, art. 18), feitos pelo
// "Meus agendamentos". O negócio é quem decide e responde; aqui ele vê o prazo e
// marca o pedido como atendido depois de responder.
export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { listarPedidosDados } from '@/lib/queries/pedidos-dados'
import { NOME_TIPO, PRAZO_RESPOSTA_DIAS, pedidoAtrasado, prazoDoPedido } from '@/lib/pedidos-dados/regras'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { maiuscula } from '@/lib/negocio/identidade'
import { BotaoAtendido } from './BotaoAtendido'

export const metadata = {
  title: 'Pedidos sobre dados',
}

function dataCurta(data: Date): string {
  return data.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'America/Sao_Paulo' })
}

export default async function PedidosDadosPage() {
  const [pedidos, { termos }] = await Promise.all([listarPedidosDados(), getIdentidade()])
  const abertos = pedidos.filter((p) => p.situacao === 'aberto')
  const atendidos = pedidos.filter((p) => p.situacao === 'atendido')
  const agora = new Date()

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Pedidos sobre dados</h1>
        <p className="text-sm text-gray-600 mt-1 max-w-2xl">
          Pedidos dos {termos.clientes} para corrigir ou apagar os próprios dados, feitos pela página Meus agendamentos.
          Pela lei (LGPD), a resposta deve sair em até {PRAZO_RESPOSTA_DIAS} dias. Responda por e-mail, faça a mudança
          na página{' '}
          <Link href="/admin/clientes" className="text-brand-dark underline underline-offset-2">
            {maiuscula(termos.clientes)}
          </Link>{' '}
          e depois marque o pedido como atendido.
        </p>
      </div>

      <section aria-labelledby="em-aberto" className="space-y-3">
        <h2 id="em-aberto" className="text-base font-semibold text-gray-800">
          Em aberto ({abertos.length})
        </h2>
        {abertos.length === 0 ? (
          <p className="rounded-xl border-2 border-dashed border-gray-200 py-8 text-center text-sm text-gray-500">
            Nenhum pedido em aberto.
          </p>
        ) : (
          <ul className="space-y-3">
            {abertos.map((p) => {
              const atrasado = pedidoAtrasado(p, agora)
              return (
                <li key={p.id} className="rounded-xl border bg-white p-4 space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-gray-900">{NOME_TIPO[p.tipo]}</p>
                      <p className="text-sm text-gray-600 break-all">
                        <a href={`mailto:${p.email}`} className="underline underline-offset-2">
                          {p.email}
                        </a>
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                        atrasado ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-800'
                      }`}
                    >
                      {atrasado ? 'Prazo vencido em ' : 'Responder até '}
                      {dataCurta(prazoDoPedido(p.criadoEm))}
                    </span>
                  </div>
                  {p.mensagem && (
                    <p className="whitespace-pre-line break-words rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">
                      {p.mensagem}
                    </p>
                  )}
                  {p.tipo === 'exclusao' && (
                    <p className="max-w-prose rounded-lg border border-amber-100 bg-amber-50/60 px-3 py-2 text-sm text-gray-700">
                      Para apagar, cancele os agendamentos futuros e exclua o cadastro na página{' '}
                      {maiuscula(termos.clientes)}. Os dados
                      podem ser mantidos só quando a lei exigir; nesse caso, explique o motivo na resposta.
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-gray-500">Pedido em {dataCurta(p.criadoEm)}</p>
                    <BotaoAtendido id={p.id} />
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      {atendidos.length > 0 && (
        <section aria-labelledby="atendidos" className="space-y-3">
          <h2 id="atendidos" className="text-base font-semibold text-gray-800">
            Atendidos ({atendidos.length})
          </h2>
          <ul className="divide-y rounded-xl border bg-white">
            {atendidos.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                <span className="text-gray-800">
                  {NOME_TIPO[p.tipo]} · <span className="break-all">{p.email}</span>
                </span>
                <span className="text-xs text-gray-500">
                  Pedido em {dataCurta(p.criadoEm)}, atendido em {dataCurta(p.atendidoEm ?? p.criadoEm)}
                </span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-gray-500">
            O registro dos pedidos fica guardado como prova do atendimento, mesmo depois que os dados são apagados.
          </p>
        </section>
      )}
    </div>
  )
}
