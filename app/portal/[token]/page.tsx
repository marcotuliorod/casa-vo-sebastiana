// Área pessoal do médium — acesso via link privado por token
import { notFound } from 'next/navigation'
import { getMediumPorToken, getAgendamentosDoMedium, getAgendamentosDisponiveisMedium } from '@/lib/queries/mediuns'
import { listarRecados } from '@/lib/queries/recados'
import { MediumActions } from './MediumActions'
import { MuralRecados } from './MuralRecados'
import { formatarDataExtensoTitulo } from '@/lib/utils/date'
import { formatarTelefone } from '@/lib/utils/phone'
import type { AgendamentoComCliente } from '@/types/database'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { getInfoCasa } from '@/lib/queries/casa'
import { urlDoNegocio } from '@/lib/negocio/atual'
import { linkDaAgenda } from '@/lib/agendamento/link-agenda'
import { LinkDaAgenda } from '@/components/agenda/LinkDaAgenda'

interface Props {
  params: Promise<{ token: string }>
}

// Primeiro nome, para os atendimentos ainda sem médium
function primeiroNome(nome: string): string {
  return nome.trim().split(/\s+/)[0] ?? ''
}

// `completo`: só o médium que assumiu o atendimento vê nome completo, telefone
// e observações (como diz a política de privacidade). Nos disponíveis para
// assumir aparecem só data, horário e primeiro nome.
function CardAgendamento({
  ag,
  acao,
  completo,
  linkSala = null,
}: {
  ag: AgendamentoComCliente
  acao: React.ReactNode
  completo: boolean
  /** Sala de quem assumiu, para os atendimentos online */
  linkSala?: string | null
}) {
  return (
    <div className="bg-white rounded-xl border p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
      <div className="space-y-1">
        <p className="font-semibold text-gray-900">
          {formatarDataExtensoTitulo(ag.data_agendada)}
        </p>
        <p className="text-sm text-brand font-medium">
          {ag.hora_inicio.slice(0, 5)} — {ag.hora_fim.slice(0, 5)}
        </p>
        <p className="text-sm text-gray-600">
          {completo ? ag.clientes.nome : primeiroNome(ag.clientes.nome)}
        </p>
        {ag.online && (
          <p className="text-sm text-gray-700">
            <span className="inline-flex items-center rounded-full border border-brand-muted bg-brand-light px-2 py-0.5 text-xs font-medium text-brand-dark">
              Online
            </span>
            {completo && linkSala ? (
              <a
                href={linkSala}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-2 font-medium text-brand underline-offset-2 hover:underline"
              >
                Entrar na sala ↗
              </a>
            ) : null}
          </p>
        )}
        {completo && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <p className="text-sm text-gray-600 whitespace-nowrap">{formatarTelefone(ag.clientes.telefone)}</p>
            <a
              href={`https://wa.me/${ag.clientes.telefone.replace(/\D/g, '')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm font-medium text-brand underline-offset-2 hover:underline"
            >
              WhatsApp ↗
            </a>
          </div>
        )}
        {completo && ag.notas && (
          <p className="text-xs text-gray-600 italic">{ag.notas}</p>
        )}
      </div>
      <div className="sm:flex-shrink-0">{acao}</div>
    </div>
  )
}

export default async function MediumPage({ params }: Props) {
  const { token } = await params
  const medium = await getMediumPorToken(token)

  if (!medium) notFound()

  const [meus, disponiveis, recados, identidade, info, endereco] = await Promise.all([
    getAgendamentosDoMedium(medium.id),
    getAgendamentosDisponiveisMedium(),
    listarRecados(),
    getIdentidade(),
    getInfoCasa(),
    urlDoNegocio(),
  ])
  const minhaSala = medium.link_sala || info.linkSala

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b">
        <div className="max-w-2xl mx-auto px-4 py-5">
          <p className="text-xs text-brand font-medium uppercase tracking-wide mb-1">
            {identidade.nome}
          </p>
          <h1 className="text-xl font-serif font-bold text-gray-900">
            Olá, {medium.nome}
          </h1>
          {medium.especialidade && (
            <p className="text-sm text-gray-500 mt-0.5">{medium.especialidade}</p>
          )}
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-8">
        {/* Mural de recados */}
        <MuralRecados recados={recados} />

        {/* Meus atendimentos */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-gray-800">
              Meus atendimentos
            </h2>
            <span className="text-xs text-gray-600 bg-gray-100 rounded-full px-2 py-0.5">
              {meus.length} próximo{meus.length !== 1 ? 's' : ''}
            </span>
          </div>

          {meus.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-gray-200 py-10 text-center">
              <p className="text-gray-600 text-sm">Nenhum atendimento assumido ainda.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {meus.map((ag) => (
                <CardAgendamento
                  key={ag.id}
                  ag={ag}
                  completo
                  linkSala={minhaSala}
                  acao={
                    <MediumActions
                      agendamentoId={ag.id}
                      mediumToken={token}
                      tipo="liberar"
                    />
                  }
                />
              ))}
            </div>
          )}
        </section>

        {/* Link de assinatura: os atendimentos assumidos aparecem na agenda do celular */}
        <section aria-labelledby="titulo-agenda">
          <h2 id="titulo-agenda" className="text-base font-semibold text-gray-800 mb-1">
            Meus atendimentos no Google Agenda ou no celular
          </h2>
          <p className="text-sm text-gray-600 mb-3">
            Assine este link uma vez e os atendimentos que você assumir passam a aparecer sozinhos na agenda que você já
            usa.
          </p>
          <div className="bg-white rounded-xl border p-4">
            <LinkDaAgenda link={linkDaAgenda(endereco, medium.token_agenda)} rotulo="Link da minha agenda" />
          </div>
        </section>

        {/* Disponíveis para assumir */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-semibold text-gray-800">
              Disponíveis para assumir
            </h2>
            <span className="text-xs text-gray-600 bg-gray-100 rounded-full px-2 py-0.5">
              {disponiveis.length} disponível{disponiveis.length !== 1 ? 'is' : ''}
            </span>
          </div>

          {disponiveis.length === 0 ? (
            <div className="rounded-xl border-2 border-dashed border-gray-200 py-10 text-center">
              <p className="text-gray-600 text-sm">Nenhum atendimento disponível no momento.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {disponiveis.map((ag) => (
                <CardAgendamento
                  key={ag.id}
                  ag={ag}
                  completo={false}
                  acao={
                    <MediumActions
                      agendamentoId={ag.id}
                      mediumToken={token}
                      tipo="assumir"
                    />
                  }
                />
              ))}
            </div>
          )}
        </section>
      </main>

      <footer className="max-w-2xl mx-auto px-4 py-6 text-center text-xs text-gray-600">
        Guarde este link com cuidado — ele é seu acesso pessoal.
      </footer>
    </div>
  )
}
