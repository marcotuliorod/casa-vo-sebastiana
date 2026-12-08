// Quando outra pessoa assume um atendimento online já confirmado, a sala pode mudar
// (cada profissional pode ter o próprio link). Aí o cliente recebe de novo a
// confirmação, com a sala nova, para ninguém esperar na sala errada.

import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { agendamentos } from '@/lib/db/schema'
import { doNegocio } from '@/lib/negocio/contexto'
import { urlDoNegocio } from '@/lib/negocio/atual'
import { getInfoCasa } from '@/lib/queries/casa'
import { enviarEmailComFila } from '@/lib/email/envio'
import { listaDeEmails } from '@/lib/email/cliente'
import { emailAgendamentoConfirmado } from '@/lib/email/templates'
import { salaDoAgendamento } from './sala-servidor'

/** Link da sala que o cliente recebeu (ou receberia) agora. */
export async function salaAtual(agendamentoId: string): Promise<string | null> {
  const ag = await db.query.agendamentos.findFirst({
    where: and(doNegocio(agendamentos), eq(agendamentos.id, agendamentoId)),
    columns: { online: true, mediumId: true },
  })
  if (!ag?.online) return null
  return (await salaDoAgendamento(ag, await getInfoCasa())).linkSala
}

/** Reenvia a confirmação ao cliente se a sala de um atendimento online confirmado mudou. */
export async function avisarSeSalaMudou(agendamentoId: string, linkAntes: string | null): Promise<void> {
  try {
    const ag = await db.query.agendamentos.findFirst({
      where: and(doNegocio(agendamentos), eq(agendamentos.id, agendamentoId)),
      with: { cliente: true },
    })
    if (!ag?.online || ag.status !== 'confirmado') return
    const casa = await getInfoCasa()
    const sala = await salaDoAgendamento(ag, casa)
    if (!sala.linkSala || sala.linkSala === linkAntes) return
    await enviarEmailComFila({
      agendamentoId: ag.id,
      para: listaDeEmails(ag.cliente.email),
      email: emailAgendamentoConfirmado({
        nomeCliente: ag.cliente.nome,
        dataAgendada: ag.dataAgendada,
        horaInicio: ag.horaInicio.slice(0, 5),
        horaFim: ag.horaFim.slice(0, 5),
        tokenPublico: ag.tokenPublico,
        baseUrl: await urlDoNegocio(),
        casa,
        ...sala,
      }),
      evento: 'confirmacao_casa',
      tipo: 'confirmacao_casa',
    })
  } catch (erro) {
    console.error('[E-mail] Falha ao avisar a sala nova:', erro)
  }
}
