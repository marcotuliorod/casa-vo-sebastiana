// Página de detalhe do agendamento — acessível pelo token público, sem login
import { notFound } from 'next/navigation'
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { RodapePublico } from '@/components/shared/RodapePublico'
import { Logo } from '@/components/shared/Logo'
import { StatusBadge } from '@/components/admin/StatusBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { getAgendamentoPorToken } from '@/lib/queries/appointments'
import { getMediumNome } from '@/lib/queries/mediuns'
import { getInfoCasa } from '@/lib/queries/casa'
import { InfoCasaBloco } from '@/components/shared/InfoCasaBloco'
import { formatarDataExtensoTitulo } from '@/lib/utils/date'
import { formatarTelefone } from '@/lib/utils/phone'
import { Clock, Phone, CheckCircle2, CalendarPlus, Download, Video } from 'lucide-react'
import { linkGoogleAgenda } from '@/lib/agendamento/calendario'
import { compromissoDoAgendamento } from '@/lib/agendamento/compromisso'
import { salaDoAgendamento } from '@/lib/agendamento/sala-servidor'
import { caminhoDoNegocio } from '@/lib/negocio/atual'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { referencias } from '@/lib/negocio/identidade'
import { motivoSemRemarcacao } from '@/lib/agendamento/remarcacao'
import { EtapaAgenda } from '@/components/analise/EtapaAgenda'

interface Props {
  params: Promise<{ token: string }>
  searchParams: Promise<{ from?: string; remarcado?: string; novo?: string }>
}

export default async function AgendamentoPage({ params, searchParams }: Props) {
  const { token } = await params
  const { from, remarcado, novo } = await searchParams
  const [agendamento, identidade] = await Promise.all([getAgendamentoPorToken(token), getIdentidade()])

  if (!agendamento) notFound()

  const mediumNome = agendamento.medium_id
    ? await getMediumNome(agendamento.medium_id)
    : null

  const podeCancel =
    agendamento.status === 'pendente' || agendamento.status === 'confirmado'
  const podeRemarcar = !motivoSemRemarcacao({
    status: agendamento.status,
    dataAgendada: agendamento.data_agendada,
    horaInicio: agendamento.hora_inicio,
    eventoId: agendamento.evento_id,
  })
  const infoCasa = await getInfoCasa()
  const sala = await salaDoAgendamento(agendamento, infoCasa)
  const mostrarRemarcado = Boolean(remarcado) && podeCancel
  const compromisso =
    agendamento.status === 'confirmado' ? await compromissoDoAgendamento(agendamento, infoCasa) : null
  const linkIcs = await caminhoDoNegocio(`/agendamento/${token}/agenda`)

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-light via-background to-background">
      <div className="mx-auto max-w-md px-4 py-10">
        {novo ? <EtapaAgenda etapa="concluido" tipo={novo === 'evento' ? 'evento' : 'horario'} /> : null}
        <div className="text-center mb-8">
          <Logo size="sm" href="/" />
        </div>

        {mostrarRemarcado && (
          <div role="status" className="mb-6 rounded-xl bg-brand-green/20 border border-brand-green p-4 text-center">
            <p className="font-semibold text-gray-800">Agendamento remarcado!</p>
            <p className="text-sm text-gray-600">
              Enviamos a nova data e o novo horário para o seu e-mail.
              {agendamento.status === 'pendente' ? ` Agora é só aguardar a confirmação ${referencias(identidade).daCurto}.` : ''}
            </p>
          </div>
        )}

        {/* Banner: aguardando confirmação (logo depois de remarcar, o aviso acima já diz isso) */}
        {agendamento.status === 'pendente' && !mostrarRemarcado && (
          <div className="mb-6 rounded-xl bg-brand-suave border border-brand-muted/40 p-4 text-center">
            <p className="flex items-center justify-center gap-1.5 font-semibold text-brand-dark">
              <Clock className="h-4 w-4" aria-hidden="true" />
              Agendamento recebido!
            </p>
            <p className="text-sm text-brand mt-1">
              Aguardando confirmação {referencias(identidade).daCurto}. Enviamos os detalhes para o seu e-mail.
            </p>
          </div>
        )}

        {/* Card de sucesso para agendamentos confirmados */}
        {agendamento.status === 'confirmado' && (
          <div className="mb-6 rounded-xl bg-brand-green/20 border border-brand-green p-4 text-center">
            <CheckCircle2 className="h-8 w-8 text-brand-success mx-auto mb-2" aria-hidden="true" />
            <p className="font-semibold text-gray-800">Agendamento confirmado!</p>
            <p className="text-sm text-gray-600">
              Você receberá um lembrete por e-mail na véspera.
            </p>
          </div>
        )}

        <Card>
          <CardContent className="p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h1 className="text-sm font-semibold text-brand-dark">Seu agendamento</h1>
              <StatusBadge status={agendamento.status} />
            </div>

            {/* Data e horário em destaque: é o que a pessoa vem conferir */}
            <div>
              <p className="font-serif text-2xl text-brand-dark text-balance">
                {formatarDataExtensoTitulo(agendamento.data_agendada).replace(/ de \d{4}$/, '')}
              </p>
              <p className="mt-1 text-lg font-semibold text-gray-900">
                {agendamento.hora_inicio.slice(0, 5)} às {agendamento.hora_fim.slice(0, 5)}
              </p>
              <p className="mt-1 text-sm text-gray-600">
                {mediumNome ? `com ${mediumNome} · ` : ''}para {agendamento.clientes.nome}
              </p>
            </div>

            {sala.online && (
              <div className="space-y-2 text-sm text-gray-700">
                <div className="flex items-start gap-2">
                  <Video className="h-4 w-4 mt-0.5 text-brand flex-shrink-0" aria-hidden="true" />
                  <p>
                    <span className="font-medium text-gray-900">Atendimento online, por vídeo.</span>{' '}
                    {agendamento.status === 'pendente'
                      ? 'O link da sala chega por e-mail junto com a confirmação.'
                      : agendamento.status === 'confirmado' && !sala.linkSala
                        ? 'O link da sala será enviado antes do horário.'
                        : null}
                  </p>
                </div>
                {agendamento.status === 'confirmado' && sala.linkSala && (
                    <Button asChild className="h-11 w-full sm:w-auto bg-brand hover:bg-brand-hover">
                      <a href={sala.linkSala} target="_blank" rel="noopener noreferrer">
                        <Video className="h-4 w-4 mr-1.5" aria-hidden="true" />
                        Entrar na sessão
                      </a>
                    </Button>
                  )}
              </div>
            )}

            <p className="flex items-center gap-2 text-sm text-gray-600">
              <Phone className="h-4 w-4 text-brand flex-shrink-0" aria-hidden="true" />
              <span>
                <span className="sr-only">Telefone: </span>
                {formatarTelefone(agendamento.clientes.telefone)}
              </span>
            </p>

            {agendamento.notas && (
              <div className="rounded-lg bg-brand-suave/40 p-3 text-sm text-gray-700">
                <p className="font-medium text-gray-800 mb-1">Observações:</p>
                <p>{agendamento.notas}</p>
              </div>
            )}

            {agendamento.status === 'cancelado' && agendamento.motivo_cancelamento && (
              <div className="rounded-lg bg-brand-error/10 p-3 text-sm text-brand-error">
                <p className="font-medium mb-1">Motivo do cancelamento:</p>
                <p>{agendamento.motivo_cancelamento}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Adicionar à agenda do celular: só depois de confirmado */}
        {compromisso && (
          <section aria-labelledby="minha-agenda" className="mt-4">
            <h2 id="minha-agenda" className="mb-2 text-sm font-semibold text-gray-800">
              Adicionar à minha agenda
            </h2>
            <div className="grid grid-cols-2 gap-2">
              <Button
                asChild
                variant={sala.online ? 'outline' : 'default'}
                className={
                  sala.online
                    ? 'w-full h-12 border-brand text-brand hover:bg-brand-light'
                    : 'w-full h-12 bg-brand hover:bg-brand-hover'
                }
              >
                <a href={linkGoogleAgenda(compromisso)} target="_blank" rel="noopener noreferrer">
                  <CalendarPlus className="h-4 w-4 mr-1.5" aria-hidden="true" />
                  Google Agenda
                </a>
              </Button>
              <Button asChild variant="outline" className="w-full h-12 border-brand text-brand hover:bg-brand-light">
                <a href={linkIcs} download="agendamento.ics">
                  <Download className="h-4 w-4 mr-1.5" aria-hidden="true" />
                  iPhone e outras
                </a>
              </Button>
            </div>
          </section>
        )}

        {podeCancel && <InfoCasaBloco info={infoCasa} comOrientacoes semLocal={sala.online} className="mt-4" />}

        {/* Ações */}
        <div className="mt-4 space-y-3">
          {(podeRemarcar || podeCancel) && (
            <div className="grid grid-cols-1 gap-2">
              {podeRemarcar && (
                <Button asChild variant="outline" className={`w-full h-12 `}>
                  <Link href={`/agendamento/${token}/remarcar`}>Remarcar</Link>
                </Button>
              )}
              {podeCancel && (
                <Button
                  asChild
                  variant="outline"
                  className={`w-full h-12 text-brand-error border-brand-error/40 hover:bg-brand-error/10 `}
                >
                  <Link href={`/agendamento/${token}/cancelar`}>Cancelar agendamento</Link>
                </Button>
              )}
            </div>
          )}

          {agendamento.status === 'confirmado' && (
            <Button asChild variant="outline" className="w-full">
              <Link href="/agendar">Fazer outro agendamento</Link>
            </Button>
          )}

          {agendamento.status === 'realizado' && (
            <Button asChild className="w-full bg-brand hover:bg-brand-hover">
              <Link href="/agendar">Agendar de novo</Link>
            </Button>
          )}

          {agendamento.status === 'cancelado' && (
            <Button asChild className="w-full bg-brand hover:bg-brand-hover">
              <Link href="/agendar">Fazer novo agendamento</Link>
            </Button>
          )}
        </div>

        {/* Link de volta ao histórico quando navegou por lá */}
        {from === 'historico' && (
          <div className="mt-4 text-center">
            <Link href="/historico" className="text-xs text-brand hover:underline">
              ← Meu histórico de agendamentos
            </Link>
          </div>
        )}

        {/* Link de volta à home sempre visível */}
        <div className="mt-3 text-center">
          <Link href="/" className="text-xs text-gray-500 hover:text-brand hover:underline transition-colors">
            ← Página inicial
          </Link>
        </div>

        <RodapePublico className="mt-2" />
      </div>
    </div>
  )
}
