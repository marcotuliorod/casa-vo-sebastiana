export const dynamic = 'force-dynamic'

import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { formatInTimeZone } from 'date-fns-tz'
import { ArrowLeft } from 'lucide-react'
import { getUsuarioDoPainel } from '@/lib/auth/admin'
import { AdminCard, AdminCardBody, AdminCardSub } from '@/components/admin/AdminCard'
import { SeloEstadoChamado } from '@/components/suporte/EstadoChamado'
import { chamadoPorNumero } from '@/lib/suporte/consultas'
import { numeroDoChamado } from '@/lib/suporte/chamados'
import { FUSO_HORARIO_BR } from '@/lib/utils/date'
import { FormAtualizarChamado } from './FormAtualizarChamado'

export const metadata = { title: 'Chamado' }

interface Props {
  params: Promise<{ numero: string }>
}

function quando(data: Date): string {
  return formatInTimeZone(data, FUSO_HORARIO_BR, "dd/MM/yyyy 'às' HH:mm")
}

export default async function ChamadoPage({ params }: Props) {
  const usuario = await getUsuarioDoPainel()
  if (!usuario?.email) redirect('/auth/login')
  const numero = Number((await params).numero)
  if (!Number.isInteger(numero) || numero <= 0) notFound()
  const linha = await chamadoPorNumero(numero, { comImagem: usuario.plataforma })
  // Dono de negócio só vê os chamados que ele mesmo abriu pelo painel
  if (
    !linha ||
    (!usuario.plataforma && (linha.chamado.origem !== 'painel' || linha.chamado.email !== usuario.email.toLowerCase()))
  ) {
    notFound()
  }
  const c = linha.chamado

  const detalhes: [string, string][] = [
    ['Aberto em', quando(c.criadoEm)],
    ['Atualizado em', quando(c.atualizadoEm)],
    ...(usuario.plataforma
      ? ([
          ['Origem', c.origem === 'painel' ? 'Painel (dono do negócio)' : 'Página pública (cliente ou visitante)'],
          ['Negócio', linha.negocio ?? 'Calmarca'],
          ['Nome', c.nome ?? 'não informado'],
          ['E-mail', c.email ?? 'não informado'],
          ['Página', c.pagina ?? 'não informada'],
          ['Navegador', c.navegador ?? 'não informado'],
        ] as [string, string][])
      : []),
  ]

  return (
    <div className="space-y-6 max-w-3xl">
      <Link href="/admin/suporte" className="inline-flex min-h-11 items-center gap-1 text-sm text-gray-600 hover:text-gray-900">
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Voltar aos chamados
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-serif font-bold text-gray-900 lining-nums tabular-nums">Chamado {numeroDoChamado(c.numero)}</h1>
        <SeloEstadoChamado estado={c.estado} />
      </div>

      <AdminCard className="bg-white">
        <AdminCardBody className="space-y-4">
          <p className="whitespace-pre-line text-gray-900">{c.descricao}</p>
          <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[auto_1fr]">
            {detalhes.map(([r, v]) => (
              <div key={r} className="contents">
                <dt className="text-gray-600">{r}</dt>
                <dd className="break-words text-gray-900">{v}</dd>
              </div>
            ))}
          </dl>
          {usuario.plataforma && c.printImagem && c.printTipo ? (
            <figure className="space-y-1">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`data:${c.printTipo};base64,${c.printImagem}`}
                alt="Imagem da tela enviada com o chamado"
                className="max-h-[480px] w-auto rounded border"
              />
              <figcaption className="text-xs text-gray-600">Apagada 30 dias depois de o chamado ser resolvido.</figcaption>
            </figure>
          ) : null}
        </AdminCardBody>
        {c.resposta ? (
          <AdminCardSub className="bg-brand-light/60">
            <p className="text-sm font-medium text-gray-900">Resposta do Suporte Calmarca</p>
            <p className="mt-1 whitespace-pre-line text-sm text-gray-700">{c.resposta}</p>
          </AdminCardSub>
        ) : null}
      </AdminCard>

      {usuario.plataforma ? (
        <AdminCard className="bg-white">
          <AdminCardBody className="space-y-3">
            <h2 className="font-semibold text-gray-900">Atualizar</h2>
            <FormAtualizarChamado numero={c.numero} estado={c.estado} resposta={c.resposta} temEmail={Boolean(c.email)} />
          </AdminCardBody>
        </AdminCard>
      ) : null}
    </div>
  )
}
