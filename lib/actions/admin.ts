'use server'

// Server Actions para o painel administrativo

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { and, count, eq, gt, inArray, isNull, lt, notInArray, or, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { agendamentos, clientes, datasBloqueadas, eventos, gradeHorarios, mediuns, negocios } from '@/lib/db/schema'
import { mensagemErro, codigoPg } from '@/lib/db/errors'
import { verificarAdmin } from '@/lib/auth/admin'
import {
  emailAgendamentoAlterado,
  emailAgendamentoConfirmado,
  emailAtribuicaoMedium,
  emailCancelamento,
} from '@/lib/email/templates'
import { enviarEmailComFila } from '@/lib/email/envio'
import { avisarClienteWhatsApp } from '@/lib/whatsapp/avisos'
import { listaDeEmails } from '@/lib/email/cliente'
import { getInfoCasa } from '@/lib/queries/casa'
import { apagarClienteComHistorico } from '@/lib/db/clientes'
import type { AppointmentStatus } from '@/types/database'
import { comoOperacaoGeral, doNegocio, negocioDaConsulta } from '@/lib/negocio/contexto'
import { negocioAtual, urlDoNegocio } from '@/lib/negocio/atual'
import { mudarProfissionaisAtivas } from '@/lib/negocio/limites'
import { erroDasFaixas, FORMATO_HORA, horariosDasFaixas, NOMES_DIAS, type Faixa } from '@/lib/agendamento/faixas'
import { linkSalaValido } from '@/lib/agendamento/sala'
import { salaDoAgendamento } from '@/lib/agendamento/sala-servidor'
import { avisarSeSalaMudou, salaAtual } from '@/lib/agendamento/aviso-sala'
import { linkGoogleAgenda } from '@/lib/agendamento/calendario'
import { compromissoDaEquipe } from '@/lib/agendamento/compromisso-equipe'


/** Dados do agendamento usados nos e-mails ao consulente. */
async function buscarParaEmail(id: string) {
  return db.query.agendamentos.findFirst({
    where: and(doNegocio(agendamentos), eq(agendamentos.id, id)),
    with: { cliente: true, evento: { columns: { titulo: true } } },
  })
}

/**
 * Profissional informado numa ação da agenda: precisa ser do negócio atual.
 * Vazio = agenda do negócio todo. Devolve o id conferido, null (negócio) ou um erro.
 */
async function profissionalDaAcao(id: string | null | undefined): Promise<{ id: string | null } | { erro: string }> {
  if (!id) return { id: null }
  if (!/^[0-9a-f-]{36}$/i.test(id)) return { erro: 'Profissional inválido.' }
  const medium = await db.query.mediuns.findFirst({
    where: and(doNegocio(mediuns), eq(mediuns.id, id)),
    columns: { id: true },
  })
  return medium ? { id: medium.id } : { erro: 'Profissional não encontrado.' }
}

// Atualizar status de um agendamento.
// Confirmar avisa o consulente ("confirmado"); cancelar avisa com o motivo, se houver.
// Falha de envio vira item da fila (email_queue), nunca impede a mudança de status.
export async function atualizarStatusAgendamento(
  id: string,
  novoStatus: AppointmentStatus,
  motivo?: string
): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const motivoLimpo = motivo?.trim().slice(0, 300) || null

  let antes
  try {
    antes = await buscarParaEmail(id)
    if (!antes) return { erro: 'Agendamento não encontrado.' }
    await db
      .update(agendamentos)
      .set({
        status: novoStatus,
        ...(novoStatus === 'cancelado' ? { motivoCancelamento: motivoLimpo } : {}),
      })
      .where(and(doNegocio(agendamentos), eq(agendamentos.id, id)))
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  const baseUrl = await urlDoNegocio()
  const info = {
    nomeCliente: antes.cliente.nome,
    dataAgendada: antes.dataAgendada,
    horaInicio: antes.horaInicio.slice(0, 5),
    horaFim: antes.horaFim.slice(0, 5),
    tokenPublico: antes.tokenPublico,
    baseUrl,
    casa: await getInfoCasa(),
  }

  try {
    if (novoStatus === 'confirmado' && antes.status === 'pendente') {
      await enviarEmailComFila({
        agendamentoId: antes.id,
        para: listaDeEmails(antes.cliente.email),
        email: emailAgendamentoConfirmado({
          ...info,
          ...(await salaDoAgendamento(antes, info.casa)),
          tituloEvento: antes.evento?.titulo,
        }),
        evento: 'confirmacao_casa',
        tipo: 'confirmacao_casa',
      })
      await avisarClienteWhatsApp('confirmado', antes.id)
    }
    if (novoStatus === 'cancelado' && antes.status !== 'cancelado') {
      await enviarEmailComFila({
        agendamentoId: antes.id,
        para: listaDeEmails(antes.cliente.email),
        email: emailCancelamento({ ...info, motivo: motivoLimpo }),
        evento: 'cancelamento',
        tipo: 'cancelamento',
      })
      await avisarClienteWhatsApp('cancelado', antes.id)
    }
  } catch (err) {
    console.error('[E-mail] Falha ao preparar e-mail de mudança de status:', mensagemErro(err))
  }

  revalidatePath('/admin/agendamentos')
  revalidatePath('/admin')
  return {}
}

// Schema para bloqueio de data/horário
const schemaBloqueio = z.object({
  data: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  hora_inicio: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal('')),
  hora_fim: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal('')),
  motivo: z.string().optional(),
  // Agenda por profissional: bloqueio só dele (vazio = negócio todo)
  profissional: z.string().optional(),
})

export async function bloquearData(
  _estado: { erro?: string } | null,
  formData: FormData
): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const dados = Object.fromEntries(formData.entries())
  const resultado = schemaBloqueio.safeParse(dados)

  if (!resultado.success) {
    return { erro: resultado.error.issues[0].message }
  }

  const { data, hora_inicio, hora_fim, motivo, profissional } = resultado.data
  const prof = await profissionalDaAcao(profissional)
  if ('erro' in prof) return { erro: prof.erro }

  try {
    await db.insert(datasBloqueadas).values({
      negocioId: negocioDaConsulta(),
      mediumId: prof.id,
      dataBloqueada: data,
      horaInicio: hora_inicio || null,
      horaFim: hora_fim || null,
      motivo: motivo || null,
    })
  } catch (erro) {
    if (codigoPg(erro) === '23505') {
      return { erro: 'Este horário já está bloqueado.' }
    }
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/disponibilidade')
  revalidatePath('/agendar') // GAP-03 / BUG-09: invalida calendário público ao bloquear data
  return {}
}

export async function desbloquearData(id: string): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  try {
    await db.delete(datasBloqueadas).where(and(doNegocio(datasBloqueadas), eq(datasBloqueadas.id, id)))
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/disponibilidade')
  revalidatePath('/agendar') // GAP-03: invalida calendário público ao desbloquear data
  return {}
}

// Atualizar grade de horários semanal
export async function atualizarGradeHorarios(
  diaSemana: number,
  horarios: Array<{ hora_inicio: string; hora_fim: string; ativo: boolean }>,
  profissionalId?: string | null
): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const prof = await profissionalDaAcao(profissionalId)
  if ('erro' in prof) return { erro: prof.erro }
  const daAgenda = prof.id ? eq(gradeHorarios.mediumId, prof.id) : isNull(gradeHorarios.mediumId)

  const horaRegex = /^\d{2}:\d{2}$/
  for (const h of horarios) {
    if (!horaRegex.test(h.hora_inicio) || !horaRegex.test(h.hora_fim)) {
      return { erro: 'Formato de hora inválido.' }
    }
  }

  if (horarios.length === 0) {
    // Remover todos os slots do dia
    try {
      await db.delete(gradeHorarios).where(and(doNegocio(gradeHorarios), daAgenda, eq(gradeHorarios.diaSemana, diaSemana)))
    } catch (erro) {
      return { erro: mensagemErro(erro) }
    }
  } else {
    // 1. Upsert dos slots novos/atualizados (sem risco de perda)
    try {
      await db
        .insert(gradeHorarios)
        .values(
          horarios.map((h) => ({
            negocioId: negocioDaConsulta(),
            mediumId: prof.id,
            diaSemana,
            horaInicio: h.hora_inicio,
            horaFim: h.hora_fim,
            ativo: h.ativo,
          }))
        )
        .onConflictDoUpdate({
          target: [gradeHorarios.negocioId, gradeHorarios.mediumId, gradeHorarios.diaSemana, gradeHorarios.horaInicio],
          set: { horaFim: sql`excluded.hora_fim`, ativo: sql`excluded.ativo` },
        })
    } catch (erro) {
      return { erro: mensagemErro(erro) }
    }

    // 2. Remover slots que não estão mais na lista (somente após upsert bem-sucedido)
    const horasNovas = horarios.map((h) => h.hora_inicio)
    try {
      await db
        .delete(gradeHorarios)
        .where(
          and(
            doNegocio(gradeHorarios),
            daAgenda,
            eq(gradeHorarios.diaSemana, diaSemana),
            notInArray(gradeHorarios.horaInicio, horasNovas)
          )
        )
    } catch (erro) {
      return { erro: mensagemErro(erro) }
    }
  }

  revalidatePath('/admin/disponibilidade')
  revalidatePath('/agendar') // BUG-09: atualiza calendário público após salvar grade
  return {}
}

// Toggle ativo/inativo de um horário da grade
export async function toggleHorarioGrade(id: string, ativo: boolean): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  try {
    await db.update(gradeHorarios).set({ ativo }).where(and(doNegocio(gradeHorarios), eq(gradeHorarios.id, id)))
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/disponibilidade')
  revalidatePath('/agendar') // BUG-05: invalida calendário público
  return {}
}

// Inserir novo slot na grade (ainda não existia no banco)
export async function ativarNovoSlot(
  diaSemana: number,
  horaInicio: string,
  horaFim: string,
  profissionalId?: string | null
): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const prof = await profissionalDaAcao(profissionalId)
  if ('erro' in prof) return { erro: prof.erro }

  try {
    await db
      .insert(gradeHorarios)
      .values({ negocioId: negocioDaConsulta(), mediumId: prof.id, diaSemana, horaInicio, horaFim, ativo: true })
      .onConflictDoUpdate({
        target: [gradeHorarios.negocioId, gradeHorarios.mediumId, gradeHorarios.diaSemana, gradeHorarios.horaInicio],
        set: { horaFim, ativo: true },
      })
  } catch (erro) {
    return { erro: mensagemErro(erro) } // BUG-06: propaga erro ao invés de falhar silenciosamente
  }

  revalidatePath('/admin/disponibilidade')
  revalidatePath('/agendar') // BUG-05: invalida calendário público
  return {}
}

// Salva a semana montada por faixas: troca todos os horários do negócio (ou do
// profissional) pelos gerados a partir das faixas. Um horário que o dono tinha
// desligado e continua existindo segue desligado.
const schemaFaixa = z.object({
  inicio: z.string().regex(FORMATO_HORA),
  fim: z.string().regex(FORMATO_HORA),
})
const schemaSemana = z.object({
  duracao: z.number().int().min(15).max(240),
  dias: z
    .array(z.object({ dia: z.number().int().min(0).max(6), faixas: z.array(schemaFaixa).max(6) }))
    .max(7),
})

export async function salvarHorariosPorFaixa(
  entrada: { duracao: number; dias: Array<{ dia: number; faixas: Faixa[] }> },
  profissionalId?: string | null
): Promise<{ erro?: string; total?: number }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const lido = schemaSemana.safeParse(entrada)
  if (!lido.success) return { erro: 'Horários inválidos. Confira os intervalos e tente de novo.' }
  const { duracao, dias } = lido.data
  if (new Set(dias.map((d) => d.dia)).size !== dias.length) {
    return { erro: 'Um dia apareceu repetido. Recarregue a página e tente de novo.' }
  }
  for (const d of dias) {
    const erro = erroDasFaixas(d.faixas, duracao)
    if (erro) return { erro: `${NOMES_DIAS[d.dia]}: ${erro}` }
  }

  const prof = await profissionalDaAcao(profissionalId)
  if ('erro' in prof) return { erro: prof.erro }
  const daGrade = prof.id ? eq(gradeHorarios.mediumId, prof.id) : isNull(gradeHorarios.mediumId)

  const linhas = dias.flatMap((d) =>
    horariosDasFaixas(d.faixas, duracao).map((h) => ({ dia: d.dia, inicio: h.inicio, fim: h.fim }))
  )

  try {
    await db.transaction(async (tx) => {
      const desligados = await tx
        .select({ dia: gradeHorarios.diaSemana, inicio: gradeHorarios.horaInicio })
        .from(gradeHorarios)
        .where(and(doNegocio(gradeHorarios), daGrade, eq(gradeHorarios.ativo, false)))
      const chaveDesligado = new Set(desligados.map((d) => `${d.dia}_${d.inicio.slice(0, 5)}`))

      await tx.delete(gradeHorarios).where(and(doNegocio(gradeHorarios), daGrade))
      if (linhas.length > 0) {
        await tx.insert(gradeHorarios).values(
          linhas.map((l) => ({
            negocioId: negocioDaConsulta(),
            mediumId: prof.id,
            diaSemana: l.dia,
            horaInicio: l.inicio,
            horaFim: l.fim,
            ativo: !chaveDesligado.has(`${l.dia}_${l.inicio}`),
          }))
        )
      }
    })
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/disponibilidade')
  revalidatePath('/agendar')
  return { total: linhas.length }
}

// ─── Médiuns ──────────────────────────────────────────────────────────────────

const schemaMedium = z.object({
  nome: z.string().min(2, 'Nome obrigatório'),
  especialidade: z.string().optional(),
  telefone: z.string().optional(),
  email: z.string().trim().toLowerCase().email('E-mail inválido').optional().or(z.literal('')),
  // Sala do atendimento online (Zoom, Meet...): endereço completo, começando com https://
  link_sala: z
    .string()
    .trim()
    .max(500, 'Link da sala muito longo')
    .refine((v) => v === '' || linkSalaValido(v), 'Link da sala: cole o endereço completo, começando com https://')
    .optional(),
})

export async function criarMedium(
  _estado: { erro?: string } | null,
  formData: FormData
): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const dados = Object.fromEntries(formData.entries())
  const resultado = schemaMedium.safeParse(dados)

  if (!resultado.success) {
    return { erro: resultado.error.issues[0].message }
  }

  const { nome, especialidade, telefone, email, link_sala } = resultado.data
  // Profissional acima das incluídas no plano Espaço: o dono confirma o acréscimo
  const confirmouExtra = formData.get('confirmar_extra') === 'sim'

  try {
    const limite = await mudarProfissionaisAtivas(
      1,
      async () => {
        await db.insert(mediuns).values({
          negocioId: negocioDaConsulta(),
          nome,
          especialidade: especialidade || null,
          telefone: telefone || null,
          email: email || null,
          linkSala: link_sala || null,
        })
      },
      confirmouExtra
    )
    if (limite.erro) return limite
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/profissionais')
  revalidatePath('/admin/assinatura')
  return {}
}

export async function toggleMediumAtivo(
  id: string,
  ativo: boolean,
  confirmouExtra = false
): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  try {
    // Só muda quem está no estado oposto, para a conta de ativas (e a mensalidade) bater
    const atual = await db.query.mediuns.findFirst({
      where: and(doNegocio(mediuns), eq(mediuns.id, id)),
      columns: { ativo: true },
    })
    if (!atual) return { erro: 'Profissional não encontrado.' }
    if (atual.ativo === ativo) return {}

    const limite = await mudarProfissionaisAtivas(
      ativo ? 1 : -1,
      async () => {
        await db.update(mediuns).set({ ativo }).where(and(doNegocio(mediuns), eq(mediuns.id, id)))
      },
      confirmouExtra
    )
    if (limite.erro) return limite
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/profissionais')
  revalidatePath('/admin/assinatura')
  return {}
}

export async function atribuirMedium(
  agendamentoId: string,
  mediumId: string
): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const salaAntes = await salaAtual(agendamentoId).catch(() => null)
  try {
    await db
      .update(agendamentos)
      .set({ mediumId: mediumId || null })
      .where(and(doNegocio(agendamentos), eq(agendamentos.id, agendamentoId)))
  } catch (erro) {
    // Agenda por profissional: a pessoa escolhida já tem atendimento nesse horário
    if (codigoPg(erro) === '23P01') {
      return { erro: 'Essa pessoa já tem outro atendimento nesse horário.' }
    }
    return { erro: mensagemErro(erro) }
  }

  // US-27: avisar o médium por e-mail ao ser atribuído (se tiver e-mail cadastrado).
  // Falha vira item da fila; não impede a atribuição.
  if (mediumId) {
    try {
      const [ag, medium] = await Promise.all([
        db.query.agendamentos.findFirst({
          where: and(doNegocio(agendamentos), eq(agendamentos.id, agendamentoId)),
          with: { cliente: true },
        }),
        db.query.mediuns.findFirst({ where: and(doNegocio(mediuns), eq(mediuns.id, mediumId)) }),
      ])

      if (ag && medium?.email) {
        const casa = await getInfoCasa()
        const sala = await salaDoAgendamento(ag, casa)
        await enviarEmailComFila({
          agendamentoId: ag.id,
          para: [medium.email],
          email: emailAtribuicaoMedium({
            nomeMedium: medium.nome,
            nomeCliente: ag.cliente.nome,
            dataAgendada: ag.dataAgendada,
            horaInicio: ag.horaInicio.slice(0, 5),
            horaFim: ag.horaFim.slice(0, 5),
            casa,
            ...sala,
            linkGoogleAgenda: linkGoogleAgenda(
              compromissoDaEquipe(
                {
                  tokenPublico: ag.tokenPublico,
                  dataAgendada: ag.dataAgendada,
                  horaInicio: ag.horaInicio,
                  horaFim: ag.horaFim,
                  // Link fixo: o compromisso não muda depois, então sai sem o "A confirmar"
                  status: 'confirmado',
                  online: ag.online,
                  notas: ag.notas,
                  nomeCliente: ag.cliente.nome,
                  telefoneCliente: ag.cliente.telefone,
                },
                { detalhada: casa.agendaDetalhada, linkSala: sala.linkSala, endereco: casa.endereco }
              )
            ),
          }),
          evento: null,
          tipo: 'medium',
        })
      }
    } catch (err) {
      console.error('[E-mail] Falha ao avisar médium:', err)
    }
  }

  await avisarSeSalaMudou(agendamentoId, salaAntes)

  revalidatePath('/admin/agendamentos')
  revalidatePath('/admin') // BUG-07: sincroniza Dashboard após atribuição de médium
  return {}
}

// ─── Eventos ──────────────────────────────────────────────────────────────────

// `ok: true` (objeto novo a cada envio) é o que faz o useActionState mudar de estado no sucesso;
// devolver `null` de novo não dispara nenhum efeito no formulário.
export type EstadoFormEvento = { erro?: string; campo?: string; ok?: boolean } | null

// Navegadores enviam quebras de linha de <textarea> como \r\n, o que contaria em dobro no limite.
function dadosDoFormEvento(formData: FormData) {
  const dados = Object.fromEntries(formData.entries())
  if (typeof dados.descricao === 'string') {
    dados.descricao = dados.descricao.replace(/\r\n?/g, '\n')
  }
  return dados
}

const schemaEvento = z.object({
  titulo: z.string().min(3, 'Título deve ter pelo menos 3 caracteres'),
  descricao: z.string().max(1000, 'A descrição deve ter no máximo 1000 caracteres.').optional().or(z.literal('')),
  data_inicio: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida'),
  hora_inicio: z.string().regex(/^\d{2}:\d{2}$/, 'Hora de início inválida'),
  hora_fim: z.string().regex(/^\d{2}:\d{2}$/, 'Hora de fim inválida'),
  capacidade: z.coerce
    .number({ error: 'Capacidade inválida' })
    .int()
    .min(1, 'Capacidade mínima: 1')
    .max(500, 'Capacidade máxima: 500'),
  recorrencia: z.enum(['nenhuma', 'semanal', 'quinzenal', 'mensal'], {
    error: 'Recorrência inválida',
  }),
  data_fim_recorrencia: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal('')),
  lembrete_horas: z.coerce
    .number({ error: 'Lembrete inválido' })
    .int()
    .min(1)
    .max(168)
    .default(24),
})

export async function criarEvento(
  _estado: EstadoFormEvento,
  formData: FormData
): Promise<EstadoFormEvento> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const dados = dadosDoFormEvento(formData)
  const resultado = schemaEvento.safeParse(dados)
  if (!resultado.success) {
    const primeiro = resultado.error.issues[0]
    return { erro: primeiro.message, campo: String(primeiro.path[0]) }
  }

  const {
    titulo, descricao, data_inicio, hora_inicio, hora_fim,
    capacidade, recorrencia, data_fim_recorrencia, lembrete_horas,
  } = resultado.data

  if (hora_fim <= hora_inicio) {
    return { erro: 'Hora de fim deve ser posterior à hora de início.', campo: 'hora_fim' }
  }

  try {
    await db.insert(eventos).values({
      negocioId: negocioDaConsulta(),
      titulo,
      descricao: descricao || null,
      dataInicio: data_inicio,
      horaInicio: hora_inicio,
      horaFim: hora_fim,
      capacidade,
      recorrencia,
      dataFimRecorrencia: data_fim_recorrencia || null,
      lembreteHoras: lembrete_horas,
    })
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/eventos')
  revalidatePath('/agendar/eventos')
  return { ok: true }
}

export async function editarEvento(
  id: string,
  _estado: EstadoFormEvento,
  formData: FormData
): Promise<EstadoFormEvento> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const dados = dadosDoFormEvento(formData)
  const resultado = schemaEvento.safeParse(dados)
  if (!resultado.success) {
    const primeiro = resultado.error.issues[0]
    return { erro: primeiro.message, campo: String(primeiro.path[0]) }
  }

  const {
    titulo, descricao, data_inicio, hora_inicio, hora_fim,
    capacidade, recorrencia, data_fim_recorrencia, lembrete_horas,
  } = resultado.data

  if (hora_fim <= hora_inicio) {
    return { erro: 'Hora de fim deve ser posterior à hora de início.', campo: 'hora_fim' }
  }

  try {
    await db
      .update(eventos)
      .set({
        titulo,
        descricao: descricao || null,
        dataInicio: data_inicio,
        horaInicio: hora_inicio,
        horaFim: hora_fim,
        capacidade,
        recorrencia,
        dataFimRecorrencia: data_fim_recorrencia || null,
        lembreteHoras: lembrete_horas,
      })
      .where(and(doNegocio(eventos), eq(eventos.id, id)))
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/eventos')
  revalidatePath('/agendar/eventos')
  return { ok: true }
}

export async function toggleEventoAtivo(
  id: string,
  ativo: boolean
): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  try {
    await db.update(eventos).set({ ativo }).where(and(doNegocio(eventos), eq(eventos.id, id)))
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/eventos')
  revalidatePath('/agendar/eventos')
  return {}
}

export async function excluirEvento(id: string): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  // Bloqueia exclusão se houver inscrições ativas
  const [{ value: totalAtivos }] = await db
    .select({ value: count() })
    .from(agendamentos)
    .where(and(doNegocio(agendamentos), eq(agendamentos.eventoId, id), inArray(agendamentos.status, ['pendente', 'confirmado'])))

  if (totalAtivos > 0) {
    return { erro: `Não é possível excluir: há ${totalAtivos} inscrição(ões) ativa(s) neste evento. Cancele-as primeiro.` }
  }

  try {
    // Remove agendamentos históricos (cancelados/realizados) antes de deletar o evento
    await db.delete(agendamentos).where(and(doNegocio(agendamentos), eq(agendamentos.eventoId, id)))
    await db.delete(eventos).where(and(doNegocio(eventos), eq(eventos.id, id)))
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/eventos')
  revalidatePath('/agendar/eventos')
  return {}
}

// ─── Agendamentos: editar e excluir ──────────────────────────

export type EstadoFormAgendamento = { erro?: string; campo?: string; ok?: boolean } | null

const schemaEditarAgendamento = z.object({
  data_agendada: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida'),
  hora_inicio: z.string().regex(/^\d{2}:\d{2}$/, 'Hora de início inválida'),
  hora_fim: z.string().regex(/^\d{2}:\d{2}$/, 'Hora de fim inválida'),
  notas: z.string().max(500).optional().or(z.literal('')),
})

export async function editarAgendamento(
  id: string,
  _estado: EstadoFormAgendamento,
  formData: FormData
): Promise<EstadoFormAgendamento> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const dados = Object.fromEntries(formData.entries())
  const resultado = schemaEditarAgendamento.safeParse(dados)
  if (!resultado.success) {
    const primeiro = resultado.error.issues[0]
    return { erro: primeiro.message, campo: String(primeiro.path[0]) }
  }

  const { data_agendada, hora_inicio, hora_fim, notas } = resultado.data

  if (hora_fim <= hora_inicio) {
    return { erro: 'Hora de fim deve ser posterior à hora de início.', campo: 'hora_fim' }
  }

  let antes
  try {
    antes = await buscarParaEmail(id)
    if (!antes) return { erro: 'Agendamento não encontrado.' }

    const mudouHorario =
      antes.dataAgendada !== data_agendada ||
      antes.horaInicio.slice(0, 5) !== hora_inicio ||
      antes.horaFim.slice(0, 5) !== hora_fim

    // Atendimentos (não eventos) não podem cair num dia ou horário bloqueado
    if (mudouHorario && !antes.eventoId) {
      const [bloqueio] = await db
        .select({ id: datasBloqueadas.id })
        .from(datasBloqueadas)
        .where(
          and(
            doNegocio(datasBloqueadas),
            eq(datasBloqueadas.dataBloqueada, data_agendada),
            or(
              isNull(datasBloqueadas.horaInicio),
              and(lt(datasBloqueadas.horaInicio, hora_fim), gt(datasBloqueadas.horaFim, hora_inicio))
            )
          )
        )
        .limit(1)
      if (bloqueio) {
        return { erro: 'Essa data ou horário está bloqueado na agenda.', campo: 'data_agendada' }
      }
    }

    await db
      .update(agendamentos)
      .set({
        dataAgendada: data_agendada,
        horaInicio: hora_inicio,
        horaFim: hora_fim,
        notas: notas || null,
        // Nova data: o lembrete da véspera precisa sair de novo
        ...(mudouHorario ? { lembreteEnviado: false } : {}),
      })
      .where(and(doNegocio(agendamentos), eq(agendamentos.id, id)))

    if (mudouHorario && (antes.status === 'pendente' || antes.status === 'confirmado')) {
      await enviarEmailComFila({
        agendamentoId: antes.id,
        para: listaDeEmails(antes.cliente.email),
        email: emailAgendamentoAlterado({
          nomeCliente: antes.cliente.nome,
          dataAgendada: data_agendada,
          horaInicio: hora_inicio,
          horaFim: hora_fim,
          dataAnterior: antes.dataAgendada,
          horaAnterior: antes.horaInicio.slice(0, 5),
          tokenPublico: antes.tokenPublico,
          baseUrl: await urlDoNegocio(),
          casa: await getInfoCasa(),
          ...(await salaDoAgendamento(antes, await getInfoCasa())),
          confirmado: antes.status === 'confirmado',
        }),
        evento: 'alteracao',
        tipo: 'alteracao',
      })
      await avisarClienteWhatsApp('remarcado', antes.id)
    }
  } catch (erro) {
    if (codigoPg(erro) === '23P01') {
      return { erro: 'Já existe outro agendamento nesse horário.', campo: 'hora_fim' }
    }
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/agendamentos')
  revalidatePath('/admin')
  return { ok: true }
}

export async function excluirAgendamento(id: string): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  try {
    await db.delete(agendamentos).where(and(doNegocio(agendamentos), eq(agendamentos.id, id)))
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/agendamentos')
  revalidatePath('/admin')
  return {}
}

// ─── Clientes/Consulentes: editar e excluir ──────────────────

export type EstadoFormCliente = { erro?: string; campo?: string; ok?: boolean } | null

const schemaCliente = z.object({
  nome: z.string().min(2, 'Nome obrigatório'),
  telefone: z.string().min(8, 'Telefone obrigatório'),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  notas: z.string().max(500).optional().or(z.literal('')),
})

export async function editarCliente(
  id: string,
  _estado: EstadoFormCliente,
  formData: FormData
): Promise<EstadoFormCliente> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const dados = Object.fromEntries(formData.entries())
  const resultado = schemaCliente.safeParse(dados)
  if (!resultado.success) {
    const primeiro = resultado.error.issues[0]
    return { erro: primeiro.message, campo: String(primeiro.path[0]) }
  }

  const { nome, telefone, email, notas } = resultado.data

  try {
    await db
      .update(clientes)
      .set({ nome, telefone, email: email || null, notas: notas || null })
      .where(and(doNegocio(clientes), eq(clientes.id, id)))
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/clientes')
  return { ok: true }
}

export async function excluirCliente(id: string): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const [{ value: totalAtivos }] = await db
    .select({ value: count() })
    .from(agendamentos)
    .where(and(doNegocio(agendamentos), eq(agendamentos.clienteId, id), inArray(agendamentos.status, ['pendente', 'confirmado'])))

  if (totalAtivos > 0) {
    return { erro: `Não é possível excluir: há ${totalAtivos} agendamento(s) ativo(s) para esta pessoa.` }
  }

  // Apaga o consulente com todo o histórico (pedido de exclusão de dados, LGPD).
  // Os itens da fila de e-mail guardam o texto das mensagens (nome, telefone,
  // e-mail), então saem primeiro; agendamentos.cliente_id é ON DELETE RESTRICT,
  // então o histórico sai antes do cadastro; logs_email cai junto (cascade).
  try {
    await db.transaction((tx) => apagarClienteComHistorico(tx, id))
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/clientes')
  revalidatePath('/admin/agendamentos')
  return {}
}

// ─── Médiuns: editar e excluir ───────────────────────────────

export type EstadoFormMedium = { erro?: string; ok?: boolean } | null

export async function editarMedium(
  id: string,
  _estado: EstadoFormMedium,
  formData: FormData
): Promise<EstadoFormMedium> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const dados = Object.fromEntries(formData.entries())
  const resultado = schemaMedium.safeParse(dados)
  if (!resultado.success) return { erro: resultado.error.issues[0].message }

  const { nome, especialidade, telefone, email, link_sala } = resultado.data

  try {
    await db
      .update(mediuns)
      .set({
        nome,
        especialidade: especialidade || null,
        telefone: telefone || null,
        email: email || null,
        linkSala: link_sala || null,
      })
      .where(and(doNegocio(mediuns), eq(mediuns.id, id)))
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/profissionais')
  return { ok: true }
}

export async function excluirMedium(id: string): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  try {
    const excluir = async () => {
      // Remove vínculo de agendamentos antes de excluir
      await db.update(agendamentos).set({ mediumId: null }).where(and(doNegocio(agendamentos), eq(agendamentos.mediumId, id)))
      await db.delete(mediuns).where(and(doNegocio(mediuns), eq(mediuns.id, id)))
    }
    const atual = await db.query.mediuns.findFirst({
      where: and(doNegocio(mediuns), eq(mediuns.id, id)),
      columns: { ativo: true },
    })
    // Excluir alguém ativo pode tirar uma profissional extra da mensalidade
    if (atual?.ativo) {
      const limite = await mudarProfissionaisAtivas(-1, excluir)
      if (limite.erro) return limite
    } else {
      await excluir()
    }
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/profissionais')
  revalidatePath('/admin/agendamentos')
  revalidatePath('/admin/assinatura')
  return {}
}

// ─── Link de assinatura da agenda ────────────────────────────

/**
 * Gera um novo código para o link de assinatura da agenda (do negócio inteiro, ou de
 * um profissional). O link antigo para de funcionar na hora: quem assinava precisa
 * assinar de novo com o novo link.
 */
export async function gerarNovoLinkAgenda(mediumId?: string | null): Promise<{ erro?: string }> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const novo = sql`encode(gen_random_bytes(24), 'hex')`
  try {
    if (mediumId) {
      const prof = await profissionalDaAcao(mediumId)
      if ('erro' in prof) return prof
      await db.update(mediuns).set({ tokenAgenda: novo }).where(and(doNegocio(mediuns), eq(mediuns.id, mediumId)))
    } else {
      const negocioId = await negocioAtual()
      await comoOperacaoGeral(() =>
        db.update(negocios).set({ tokenAgenda: novo }).where(eq(negocios.id, negocioId))
      )
    }
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/profissionais')
  revalidatePath('/admin/negocio')
  return {}
}
