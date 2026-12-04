// Avisos de agendamento pelo WhatsApp, além dos e-mails (que continuam iguais).
//
// Só sai mensagem quando as três coisas valem:
// 1. o servidor tem a conta da API oficial (WHATSAPP_TOKEN e WHATSAPP_NUMERO_ID);
// 2. o negócio ligou os avisos no painel (configuracoes_casa.whatsapp_avisos);
// 3. para o cliente: a pessoa marcou no formulário que quer receber por WhatsApp
//    (clientes.whatsapp_autorizado_em); para o dono: há um celular em whatsapp_dono.
//
// Nunca lança: uma falha aqui só vai para o log e não desfaz a ação que disparou o aviso.

import { and, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { agendamentos } from '@/lib/db/schema'
import { doNegocio } from '@/lib/negocio/contexto'
import { urlDoNegocio } from '@/lib/negocio/atual'
import { getInfoCasa } from '@/lib/queries/casa'
import { enviarWhatsApp, whatsappConfigurado } from './cliente'
import { mensagemCliente, mensagemDono, type AvisoCliente, type AvisoDono, type DadosAviso } from './modelos'

/** O formulário público deve oferecer a opção de receber os avisos pelo WhatsApp? */
export async function whatsappNoFormulario(): Promise<boolean> {
  if (!whatsappConfigurado()) return false
  return (await getInfoCasa()).whatsappAvisos
}

async function dadosDoAgendamento(agendamentoId: string) {
  const ag = await db.query.agendamentos.findFirst({
    where: and(doNegocio(agendamentos), eq(agendamentos.id, agendamentoId)),
    with: { cliente: true },
  })
  if (!ag) return null
  const dados: DadosAviso = {
    nomeNegocio: (await getInfoCasa()).identidade.nome,
    nomeCliente: ag.cliente.nome,
    telefoneCliente: ag.cliente.telefone,
    dataAgendada: ag.dataAgendada,
    horaInicio: ag.horaInicio.slice(0, 5),
    link: `${await urlDoNegocio()}/agendamento/${ag.tokenPublico}`,
  }
  return { dados, autorizado: Boolean(ag.cliente.whatsappAutorizadoEm) }
}

/** Aviso ao cliente, se ele pediu para receber por WhatsApp. */
export async function avisarClienteWhatsApp(tipo: AvisoCliente, agendamentoId: string): Promise<void> {
  try {
    if (!whatsappConfigurado() || !(await getInfoCasa()).whatsappAvisos) return
    const ag = await dadosDoAgendamento(agendamentoId)
    if (!ag?.autorizado) return
    const resultado = await enviarWhatsApp(ag.dados.telefoneCliente, mensagemCliente(tipo, ag.dados))
    if (!resultado.sucesso) console.error(`[WhatsApp] Aviso "${tipo}" ao cliente não enviado:`, resultado.erro)
  } catch (erro) {
    console.error(`[WhatsApp] Falha no aviso "${tipo}" ao cliente:`, erro instanceof Error ? erro.message : erro)
  }
}

/** Aviso ao celular do negócio (novo pedido, remarcação ou cancelamento). */
export async function avisarDonoWhatsApp(tipo: AvisoDono, agendamentoId: string): Promise<void> {
  try {
    if (!whatsappConfigurado()) return
    const info = await getInfoCasa()
    if (!info.whatsappAvisos || !info.whatsappDono) return
    const ag = await dadosDoAgendamento(agendamentoId)
    if (!ag) return
    const resultado = await enviarWhatsApp(info.whatsappDono, mensagemDono(tipo, ag.dados))
    if (!resultado.sucesso) console.error(`[WhatsApp] Aviso "${tipo}" ao negócio não enviado:`, resultado.erro)
  } catch (erro) {
    console.error(`[WhatsApp] Falha no aviso "${tipo}" ao negócio:`, erro instanceof Error ? erro.message : erro)
  }
}
