// Cron job (de hora em hora): lembretes de horário (a partir das 09:00 BRT),
// lembretes de eventos, reenvio da fila email_queue, desligamento dos negócios
// cuja assinatura cancelada chegou ao fim e exclusão dos desligados há 90 dias.
// Disparado pelo container `cron` do Docker Compose (ver docker/cron/)

import { salaDoAgendamento } from '@/lib/agendamento/sala-servidor'
import { NextRequest, NextResponse } from 'next/server'
import { and, eq, gte, isNotNull, lt, lte, ne } from 'drizzle-orm'
import { db } from '@/lib/db'
import { agendamentos, emailQueue, logsEmail } from '@/lib/db/schema'
import { getAgendamentosParaLembrete } from '@/lib/queries/appointments'
import { emailConfigurado, enviarEmail, listaDeEmails, type EmailMontado } from '@/lib/email/cliente'
import { emailLembrete24h, emailLembreteEvento } from '@/lib/email/templates'
import { avisarClienteWhatsApp } from '@/lib/whatsapp/avisos'
import { amanha } from '@/lib/utils/date'
import { getInfoCasa } from '@/lib/queries/casa'
import { apagarClienteComHistorico, idsCadastrosVencidos } from '@/lib/db/clientes'
import { listarIdsNegociosAtivos } from '@/lib/queries/negocios'
import { encerrarAssinaturasVencidas } from '@/lib/cobranca/assinatura'
import { apagarNegociosEncerrados } from '@/lib/negocio/exclusao'
import { limparSuporteAntigo } from '@/lib/suporte/retencao'
import { comNegocio, comoOperacaoGeral, doNegocio, negocioDaConsulta } from '@/lib/negocio/contexto'
import { urlDoNegocio } from '@/lib/negocio/atual'
import { timingSafeEqual } from 'node:crypto'
import { formatInTimeZone, fromZonedTime } from 'date-fns-tz'
import { addHours } from 'date-fns'
import {
  RETENCAO_REGISTROS_EMAIL_DIAS,
  eventoLogDoTipo,
  horaDeLembretesHorario,
  motivoDescarte,
  proximoRetry,
} from '@/lib/email/fila'

/** Envia um lembrete, grava o log e marca o agendamento. Retorna true se enviou. */
async function enviarLembrete(agendamentoId: string, para: string, email: EmailMontado): Promise<boolean> {
  let resultado
  try {
    resultado = await enviarEmail([para], email)
  } catch (err) {
    console.error('[Cron lembretes] Falha ao enviar lembrete:', err instanceof Error ? err.message : err)
    return false
  }

  await db.insert(logsEmail).values({
    negocioId: negocioDaConsulta(),
    agendamentoId,
    evento: 'lembrete_24h',
    paraEmail: para,
    assunto: email.assunto,
    idMensagemProvedor: resultado.idMensagem ?? null,
    status: resultado.sucesso ? 'enviado' : 'falhou',
    mensagemErro: resultado.erro ?? null,
  })

  if (!resultado.sucesso) {
    console.error('[Cron lembretes] Resend recusou lembrete:', resultado.erro)
    return false
  }

  // Idempotência: não reenviar no próximo ciclo
  await db
    .update(agendamentos)
    .set({ lembreteEnviado: true })
    .where(and(doNegocio(agendamentos), eq(agendamentos.id, agendamentoId)))
  return true
}

/** Compara o cabeçalho com o esperado em tempo constante (não vaza o segredo pelo tempo de resposta). */
function segredoConfere(recebido: string | null, esperado: string): boolean {
  const a = Buffer.from(recebido ?? '')
  const b = Buffer.from(esperado)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function GET(request: NextRequest) {
  // Verificar autorização do cron
  const authHeader = request.headers.get('authorization')
  const cronSecret = process.env.CRON_SECRET

  if (!cronSecret) {
    console.error('[Cron lembretes] CRON_SECRET não configurado')
    return NextResponse.json({ erro: 'Configuração inválida' }, { status: 500 })
  }

  if (cronSecret.length < 32) {
    console.error('[Cron lembretes] CRON_SECRET muito curto (mínimo 32 caracteres)')
    return NextResponse.json({ erro: 'Configuração inválida' }, { status: 500 })
  }

  if (!segredoConfere(authHeader, `Bearer ${cronSecret}`)) {
    return NextResponse.json({ erro: 'Não autorizado' }, { status: 401 })
  }

  const dataAmanha = amanha()
  const agoraCron = new Date()

  // Sem RESEND_API_KEY/EMAIL_FROM nada é enviado e nada é marcado:
  // lembretes e fila ficam para o próximo ciclo (o descarte da fila continua valendo).
  const emailDisponivel = emailConfigurado()
  if (!emailDisponivel) {
    console.error('[Cron lembretes] E-mail não configurado (RESEND_API_KEY/EMAIL_FROM) — envios adiados')
  }

  // O cron roda de hora em hora. Lembretes de horário só a partir das 09:00 BRT;
  // eventos e fila de retry rodam sempre.
  const rodarLembretesHorario = horaDeLembretesHorario(agoraCron)

  // Fim da conta: assinatura cancelada cujo período pago acabou desliga o negócio
  // (o dono ainda baixa os dados por 30 dias). Antes dos lembretes, para não avisar
  // clientes de um negócio que acabou de sair do ar.
  let negociosDesligados = 0
  try {
    negociosDesligados = await encerrarAssinaturasVencidas()
  } catch (erro) {
    console.error('[Cron lembretes] Falha ao encerrar assinaturas vencidas:', erro instanceof Error ? erro.message : erro)
  }

  // Exclusão definitiva (termos de uso): negócio desligado há mais de 90 dias é apagado com todos os dados
  let negociosApagados = 0
  try {
    negociosApagados = await apagarNegociosEncerrados()
    if (negociosApagados > 0) console.warn(`[Cron lembretes] ${negociosApagados} negócio(s) apagado(s) após 90 dias`)
  } catch (erro) {
    console.error('[Cron lembretes] Falha ao apagar negócios encerrados:', erro instanceof Error ? erro.message : erro)
  }

  // Cada negócio é processado com os próprios dados e as próprias informações
  // (endereço, contato) nos e-mails. A limpeza de registros antigos é geral.
  const total = contagemVazia()
  try {
    for (const negocioId of await listarIdsNegociosAtivos()) {
      const parcial = await comNegocio(negocioId, () =>
        processarNegocio({ dataAmanha, emailDisponivel, rodarLembretesHorario })
      )
      somar(total, parcial)
    }
  } catch (erro) {
    console.error('[Cron lembretes] Erro na query:', erro)
    return NextResponse.json({ erro: erro instanceof Error ? erro.message : 'Erro desconhecido' }, { status: 500 })
  }

  // Retenção (LGPD): apaga registros de e-mail antigos, que guardam destinatários e textos
  const agora = new Date()
  let registrosApagados = 0
  try {
    const limite = new Date(agora.getTime() - RETENCAO_REGISTROS_EMAIL_DIAS * 24 * 60 * 60 * 1000)
    // Vale para todos os negócios de uma vez: roda sem a barreira de negócio do banco
    registrosApagados = await comoOperacaoGeral(async () => {
      const logs = await db.delete(logsEmail).where(lt(logsEmail.criadoEm, limite)).returning({ id: logsEmail.id })
      const fila = await db
        .delete(emailQueue)
        .where(and(lt(emailQueue.criadoEm, limite), ne(emailQueue.status, 'pendente')))
        .returning({ id: emailQueue.id })
      return logs.length + fila.length
    })
  } catch (erro) {
    console.error('[Cron lembretes] Falha na limpeza de registros antigos:', erro instanceof Error ? erro.message : erro)
  }
  // Chamados de suporte, imagens da tela e erros antigos (lib/suporte/retencao.ts)
  try {
    registrosApagados += await limparSuporteAntigo(agora)
  } catch (erro) {
    console.error('[Cron lembretes] Falha na limpeza dos chamados e erros antigos:', erro instanceof Error ? erro.message : erro)
  }

  return NextResponse.json({
    horario: {
      processados: total.processados,
      falhas: total.falhas,
      total: total.totalHorario,
      data_alvo: dataAmanha,
      executado: rodarLembretesHorario,
    },
    retencao: { registros_apagados: registrosApagados, cadastros_apagados: total.cadastrosApagados },
    eventos: { processados: total.eventosProcessados, falhas: total.eventosFalhas, total: total.totalEventos },
    sem_email: total.semEmail,
    retry: {
      processados: total.retryProcessados,
      falhas: total.retryFalhas,
      descartados: total.retryDescartados,
      total: total.totalFila,
    },
    email_disponivel: emailDisponivel,
    negocios_desligados: negociosDesligados,
    negocios_apagados: negociosApagados,
  })
}

interface Contagem {
  processados: number
  falhas: number
  totalHorario: number
  eventosProcessados: number
  eventosFalhas: number
  totalEventos: number
  semEmail: number
  retryProcessados: number
  retryFalhas: number
  retryDescartados: number
  totalFila: number
  cadastrosApagados: number
}

function contagemVazia(): Contagem {
  return {
    processados: 0,
    falhas: 0,
    totalHorario: 0,
    eventosProcessados: 0,
    eventosFalhas: 0,
    totalEventos: 0,
    semEmail: 0,
    retryProcessados: 0,
    retryFalhas: 0,
    retryDescartados: 0,
    totalFila: 0,
    cadastrosApagados: 0,
  }
}

function somar(total: Contagem, parcial: Contagem) {
  for (const chave of Object.keys(total) as (keyof Contagem)[]) total[chave] += parcial[chave]
}

/** Lembretes, fila de reenvio e limpeza de cadastros do negócio atual (comNegocio). */
async function processarNegocio({
  dataAmanha,
  emailDisponivel,
  rodarLembretesHorario,
}: {
  dataAmanha: string
  emailDisponivel: boolean
  rodarLembretesHorario: boolean
}): Promise<Contagem> {
  // Links dos e-mails no endereço do próprio negócio
  const baseUrl = await urlDoNegocio()
  const infoCasa = await getInfoCasa()

  // Buscar agendamentos confirmados de amanhã sem lembrete enviado (erro aqui vira 500)
  const agendamentosLembrete = rodarLembretesHorario ? await getAgendamentosParaLembrete(dataAmanha) : []

  let processados = 0
  let falhas = 0
  let semEmail = 0

  if (emailDisponivel) for (const ag of agendamentosLembrete) {
    // Consulentes antigos (da época do WhatsApp) podem não ter e-mail
    if (!ag.clientes.email) {
      semEmail++
      continue
    }

    const email = emailLembrete24h({
      nomeCliente: ag.clientes.nome,
      dataAgendada: ag.data_agendada,
      horaInicio: ag.hora_inicio.slice(0, 5),
      horaFim: ag.hora_fim.slice(0, 5),
      tokenPublico: ag.token_publico,
      baseUrl,
      casa: infoCasa,
      ...(await salaDoAgendamento(ag, infoCasa)),
    })

    if (await enviarLembrete(ag.id, ag.clientes.email, email)) {
      processados++
      // Junto com o e-mail que deu certo: o lembrete_enviado marcado evita repetir na próxima hora
      await avisarClienteWhatsApp('lembrete', ag.id)
    } else falhas++
  }

  // ─── Lembretes de Eventos (lembrete_horas por evento) ────────────────────────

  let eventosProcessados = 0
  let eventosFalhas = 0

  // Busca agendamentos de eventos confirmados sem lembrete, ordenando por data/hora
  const agEventos = await db.query.agendamentos.findMany({
    where: and(
      doNegocio(agendamentos),
      isNotNull(agendamentos.eventoId),
      eq(agendamentos.status, 'confirmado'),
      eq(agendamentos.lembreteEnviado, false),
      gte(agendamentos.dataAgendada, formatInTimeZone(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'))
    ),
    with: {
      cliente: true,
      evento: { columns: { titulo: true, horaInicio: true, lembreteHoras: true } },
    },
  })

  if (agEventos.length && emailDisponivel) {
    const agora = new Date()

    for (const ag of agEventos) {
      const evento = ag.evento
      if (!evento) continue
      if (!ag.cliente.email) {
        semEmail++
        continue
      }

      // Calcula quando deve enviar: data_agendada + hora_inicio - lembrete_horas.
      // A data e a hora estão no horário de Brasília; o container roda em UTC.
      const dataHoraEvento = fromZonedTime(`${ag.dataAgendada}T${ag.horaInicio}`, 'America/Sao_Paulo')
      const momentoLembrete = addHours(dataHoraEvento, -evento.lembreteHoras)

      // Só envia se já passou do momento do lembrete (e ainda não passou o evento)
      if (agora < momentoLembrete || agora > dataHoraEvento) continue

      const email = emailLembreteEvento({
        nomeCliente: ag.cliente.nome,
        tituloEvento: evento.titulo,
        dataEvento: ag.dataAgendada,
        horaInicio: ag.horaInicio.slice(0, 5),
        horaFim: ag.horaFim.slice(0, 5),
        tokenPublico: ag.tokenPublico,
        baseUrl,
        casa: infoCasa,
      })

      if (await enviarLembrete(ag.id, ag.cliente.email, email)) eventosProcessados++
      else eventosFalhas++
    }
  }

  // US-16: Processar fila de retry de e-mails com falha
  let retryProcessados = 0
  let retryFalhas = 0
  let retryDescartados = 0

  const agora = new Date()
  const fila = await db
    .select({
      item: emailQueue,
      agStatus: agendamentos.status,
      agData: agendamentos.dataAgendada,
    })
    .from(emailQueue)
    .leftJoin(agendamentos, eq(emailQueue.agendamentoId, agendamentos.id))
    .where(
      and(
        doNegocio(emailQueue),
        eq(emailQueue.status, 'pendente'),
        lte(emailQueue.proximoRetry, agora),
        lt(emailQueue.tentativas, emailQueue.maxTentativas)
      )
    )

  for (const { item, agStatus, agData } of fila) {
    // Descarta e-mails que perderam o sentido (antigos, de agendamento cancelado
    // ou já passado) — mesmo sem e-mail configurado, para não acumular envios atrasados.
    const motivo = motivoDescarte(
      {
        tipo: item.tipo,
        criadoEm: item.criadoEm,
        agendamento: agStatus && agData ? { status: agStatus, dataAgendada: agData } : null,
      },
      agora
    )
    if (motivo) {
      await db
        .update(emailQueue)
        .set({ status: 'falhou' })
        .where(and(doNegocio(emailQueue), eq(emailQueue.id, item.id)))
      console.warn(`[Cron lembretes] Fila: item ${item.id} descartado — ${motivo}`)
      retryDescartados++
      continue
    }

    if (!emailDisponivel) continue

    const para = listaDeEmails(item.destinatarios)
    let resultado
    try {
      resultado = await enviarEmail(para, {
        assunto: item.assunto,
        texto: item.texto,
        html: item.html,
        remetenteNome: infoCasa.identidade.nome,
        // A fila não guarda remetente nem "responder para": valem os do negócio. Nos
        // avisos ao negócio e aos médiuns, o contato do negócio seria ele mesmo: fica o padrão.
        doNegocioPadrao: infoCasa.negocioPadrao === true,
        responderPara: item.tipo === 'admin' || item.tipo === 'medium' ? null : infoCasa.emailContato,
      })
    } catch (err) {
      resultado = { sucesso: false, erro: err instanceof Error ? err.message : String(err) }
    }

    const novasTentativas = item.tentativas + 1
    const novoStatus = resultado.sucesso
      ? 'enviado'
      : novasTentativas >= item.maxTentativas
        ? 'falhou'
        : 'pendente'

    await db
      .update(emailQueue)
      .set({ tentativas: novasTentativas, status: novoStatus, proximoRetry: proximoRetry(novasTentativas, agora) })
      .where(and(doNegocio(emailQueue), eq(emailQueue.id, item.id)))

    const eventoLog = eventoLogDoTipo(item.tipo)
    if (item.agendamentoId && eventoLog) {
      await db.insert(logsEmail).values({
        negocioId: negocioDaConsulta(),
        agendamentoId: item.agendamentoId,
        evento: eventoLog,
        paraEmail: item.destinatarios,
        assunto: item.assunto,
        idMensagemProvedor: 'idMensagem' in resultado ? (resultado.idMensagem ?? null) : null,
        status: resultado.sucesso ? 'enviado' : 'falhou',
        mensagemErro: resultado.erro ?? null,
      })
    }

    if (resultado.sucesso) retryProcessados++
    else retryFalhas++
  }

  // Retenção (LGPD): apaga cadastros sem atendimento há mais de RETENCAO_CADASTRO_ANOS anos
  let cadastrosApagados = 0
  try {
    for (const id of await idsCadastrosVencidos(db, agora)) {
      await db.transaction((tx) => apagarClienteComHistorico(tx, id))
      cadastrosApagados++
    }
  } catch (erro) {
    console.error('[Cron lembretes] Falha na limpeza de cadastros antigos:', erro instanceof Error ? erro.message : erro)
  }

  return {
    processados,
    falhas,
    totalHorario: agendamentosLembrete.length,
    eventosProcessados,
    eventosFalhas,
    totalEventos: agEventos.length,
    semEmail,
    retryProcessados,
    retryFalhas,
    retryDescartados,
    totalFila: fila.length,
    cadastrosApagados,
  }
}
