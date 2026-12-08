'use server'

// Remarcação pelo próprio cliente, pelo link do agendamento (sem login).
// O agendamento continua o mesmo (mesmo link, mesma situação): muda só a data e o horário.

import { agendaSuspensa, MENSAGEM_AGENDA_SUSPENSA } from '@/lib/negocio/suspensao-servidor'
import { redirect } from 'next/navigation'
import { z } from 'zod'
import { and, eq, inArray } from 'drizzle-orm'
import { db } from '@/lib/db'
import { agendamentos } from '@/lib/db/schema'
import { codigoPg } from '@/lib/db/errors'
import { getSlotsDisponiveis } from '@/lib/queries/availability'
import { salaDoAgendamento } from '@/lib/agendamento/sala-servidor'
import { getInfoCasa } from '@/lib/queries/casa'
import { emailAgendamentoAlterado, emailRemarcacaoAdmin } from '@/lib/email/templates'
import { enviarEmailComFila } from '@/lib/email/envio'
import { avisarClienteWhatsApp, avisarDonoWhatsApp } from '@/lib/whatsapp/avisos'
import { listaDeEmails } from '@/lib/email/cliente'
import { emailsDeAviso } from '@/lib/negocio/avisos'
import { doNegocio } from '@/lib/negocio/contexto'
import { caminhoDoNegocio, urlDoNegocio } from '@/lib/negocio/atual'
import { LIMITES, MENSAGEM_LIMITE, consumirLimite, ipDaRequisicao } from '@/lib/rate-limit'
import { erroDeDataAgendamento } from '@/lib/utils/date'
import { motivoSemRemarcacao } from '@/lib/agendamento/remarcacao'

const schemaRemarcar = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida'),
  hora_inicio: z.string().regex(/^\d{2}:\d{2}$/, 'Hora inválida'),
  hora_fim: z.string().regex(/^\d{2}:\d{2}$/, 'Hora inválida'),
})

export async function remarcarAgendamento(
  token: string,
  novo: { data: string; hora_inicio: string; hora_fim: string }
): Promise<{ erro?: string }> {
  if (await agendaSuspensa()) return { erro: MENSAGEM_AGENDA_SUSPENSA }
  const validacao = schemaRemarcar.safeParse(novo)
  if (!validacao.success) return { erro: validacao.error.issues[0].message }
  const { data, hora_inicio, hora_fim } = validacao.data

  const agendamento = await db.query.agendamentos.findFirst({
    where: and(doNegocio(agendamentos), eq(agendamentos.tokenPublico, token)),
    with: { cliente: true, medium: { columns: { email: true } } },
  })
  if (!agendamento) return { erro: 'Agendamento não encontrado.' }

  const motivo = motivoSemRemarcacao(agendamento)
  if (motivo) return { erro: motivo }

  const horaAnterior = agendamento.horaInicio.slice(0, 5)
  if (agendamento.dataAgendada === data && horaAnterior === hora_inicio) {
    return { erro: 'Este já é o horário do seu agendamento.' }
  }

  const erroData = erroDeDataAgendamento(data, hora_inicio)
  if (erroData) return { erro: erroData }

  // Cada remarcação manda e-mail ao cliente e ao negócio: freia quem insiste
  if (
    !consumirLimite(`remarcar:${await ipDaRequisicao()}`, LIMITES.agendarPorIp) ||
    !consumirLimite(`remarcar-agendamento:${agendamento.id}`, LIMITES.remarcarPorAgendamento)
  ) {
    return { erro: MENSAGEM_LIMITE }
  }

  // Agenda por profissional: continua com quem ia atender, na agenda dele
  const profissional = agendamento.porProfissional ? agendamento.mediumId : null
  if (agendamento.porProfissional && !profissional) {
    return { erro: 'Não é possível remarcar este agendamento pelo site. Entre em contato para remarcar.' }
  }

  const { slots } = await getSlotsDisponiveis(data, profissional)
  if (!slots.some((s) => s.hora_inicio === hora_inicio && s.hora_fim === hora_fim)) {
    return { erro: 'Este horário não está mais disponível. Por favor, escolha outro.' }
  }

  try {
    const atualizados = await db
      .update(agendamentos)
      .set({
        dataAgendada: data,
        horaInicio: hora_inicio,
        horaFim: hora_fim,
        // Nova data: o lembrete da véspera precisa sair de novo
        lembreteEnviado: false,
      })
      .where(
        and(
          doNegocio(agendamentos),
          eq(agendamentos.id, agendamento.id),
          // Se o negócio cancelou no meio do caminho, não ressuscita o agendamento
          inArray(agendamentos.status, ['pendente', 'confirmado'])
        )
      )
      .returning({ id: agendamentos.id })
    if (!atualizados.length) return { erro: 'Este agendamento não pode mais ser remarcado.' }
  } catch (erro) {
    // Constraint de sobreposição: alguém ocupou o horário agora há pouco
    if (codigoPg(erro) === '23P01') {
      return { erro: 'Este horário acabou de ser preenchido. Por favor, escolha outro.' }
    }
    return { erro: 'Erro ao remarcar. Tente novamente.' }
  }

  const casa = await getInfoCasa()
  const horaFim = hora_fim

  // Falha de envio vira item da fila; nunca desfaz a remarcação
  await enviarEmailComFila({
    agendamentoId: agendamento.id,
    para: listaDeEmails(agendamento.cliente.email),
    email: emailAgendamentoAlterado({
      nomeCliente: agendamento.cliente.nome,
      dataAgendada: data,
      horaInicio: hora_inicio,
      horaFim,
      dataAnterior: agendamento.dataAgendada,
      horaAnterior,
      tokenPublico: agendamento.tokenPublico,
      baseUrl: await urlDoNegocio(),
      casa,
      porCliente: true,
      ...(await salaDoAgendamento(agendamento, casa)),
      confirmado: agendamento.status === 'confirmado',
    }),
    evento: 'alteracao',
    tipo: 'alteracao',
  })

  // Aviso ao negócio e, na agenda por profissional, a quem vai atender
  // (sem log: logs_email é o histórico do cliente)
  const avisar = await emailsDeAviso()
  if (agendamento.porProfissional && agendamento.medium?.email) avisar.push(agendamento.medium.email)
  await enviarEmailComFila({
    agendamentoId: agendamento.id,
    para: [...new Set(avisar)],
    email: emailRemarcacaoAdmin({
      nomeCliente: agendamento.cliente.nome,
      telefoneCliente: agendamento.cliente.telefone,
      emailCliente: agendamento.cliente.email,
      dataAgendada: data,
      horaInicio: hora_inicio,
      horaFim,
      dataAnterior: agendamento.dataAgendada,
      horaAnterior,
      casa,
      online: agendamento.online,
    }),
    evento: null,
    tipo: 'admin',
  })

  // WhatsApp (só se o negócio ligou e a pessoa pediu)
  await avisarClienteWhatsApp('remarcado', agendamento.id)
  await avisarDonoWhatsApp('remarcado', agendamento.id)

  redirect(await caminhoDoNegocio(`/agendamento/${agendamento.tokenPublico}?remarcado=1`))
}
