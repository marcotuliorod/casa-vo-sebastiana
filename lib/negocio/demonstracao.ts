// Negócio de demonstração "Espaço Respiro": o mesmo espaço fictício das peças de
// venda da Calmarca, com dados plausíveis para mostrar o sistema a quem está
// conhecendo (página de agendamento, painel com agenda cheia, evento com vagas).
//
// Criado pela plataforma em /admin/negocios (lib/actions/negocios.ts). Nenhum dado
// aqui gera e-mail: os clientes fictícios não têm e-mail e os agendamentos já
// nascem com o lembrete marcado como enviado.

import { addDays, format, getDay } from 'date-fns'
import { toZonedTime } from 'date-fns-tz'
import { db } from '@/lib/db'
import {
  agendamentos,
  clientes,
  configuracoesCasa,
  eventos,
  gradeHorarios,
  mediuns,
  membrosNegocio,
  negocios,
} from '@/lib/db/schema'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'
import { FUSO_HORARIO_BR } from '@/lib/utils/date'
import { normalizarTelefone } from '@/lib/utils/phone'
import { EMAIL_CALMARCA } from '@/lib/termos/versao'

export const SLUG_DEMONSTRACAO = 'espaco-respiro'

/**
 * Agenda da própria Calmarca para marcar as conversas de apresentação com
 * terapeutas interessadas (calmarca.com/conversa). É uso interno: fica fora dos
 * indicadores, como a demonstração.
 */
export const SLUG_CONVERSA = 'conversa'

/** Negócios da própria Calmarca, que não entram nos indicadores de crescimento. */
export const SLUGS_INTERNOS: readonly string[] = [SLUG_DEMONSTRACAO, SLUG_CONVERSA]

/** Atendimentos de 1 hora, de segunda a sexta. */
const HORARIOS = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00', '18:00']
const DIAS_UTEIS = [1, 2, 3, 4, 5]

const TERAPEUTAS = [
  { nome: 'Ana Lima', especialidade: 'Reiki e meditação' },
  { nome: 'Carla Mendes', especialidade: 'Massoterapia' },
  { nome: 'Rafael Costa', especialidade: 'Acupuntura' },
]

const CLIENTES = [
  'Mariana Souza',
  'Juliana Alves',
  'Pedro Henrique Rocha',
  'Beatriz Carvalho',
  'Lucas Martins',
  'Fernanda Ribeiro',
  'Camila Duarte',
  'Gustavo Pereira',
  'Patrícia Gomes',
  'Renata Freitas',
]

/**
 * Agenda fictícia, em dias úteis contados a partir de hoje (0 = hoje ou o próximo
 * dia útil; negativos = já passou). Cliente e terapeuta pelo índice das listas acima.
 */
const AGENDA: { dia: number; hora: string; cliente: number; terapeuta: number; status: 'confirmado' | 'pendente' | 'realizado' }[] = [
  { dia: -3, hora: '10:00', cliente: 4, terapeuta: 0, status: 'realizado' },
  { dia: -2, hora: '15:00', cliente: 5, terapeuta: 1, status: 'realizado' },
  { dia: -1, hora: '09:00', cliente: 6, terapeuta: 2, status: 'realizado' },
  { dia: 0, hora: '10:00', cliente: 0, terapeuta: 0, status: 'confirmado' },
  { dia: 0, hora: '14:00', cliente: 1, terapeuta: 1, status: 'confirmado' },
  { dia: 0, hora: '17:00', cliente: 2, terapeuta: 2, status: 'confirmado' },
  { dia: 1, hora: '09:00', cliente: 3, terapeuta: 0, status: 'confirmado' },
  { dia: 1, hora: '11:00', cliente: 7, terapeuta: 1, status: 'pendente' },
  { dia: 2, hora: '15:00', cliente: 8, terapeuta: 2, status: 'confirmado' },
  { dia: 3, hora: '10:00', cliente: 9, terapeuta: 0, status: 'pendente' },
  { dia: 3, hora: '16:00', cliente: 4, terapeuta: 1, status: 'confirmado' },
  { dia: 5, hora: '14:00', cliente: 5, terapeuta: 2, status: 'confirmado' },
  { dia: 6, hora: '09:00', cliente: 6, terapeuta: 0, status: 'confirmado' },
  { dia: 8, hora: '18:00', cliente: 0, terapeuta: 1, status: 'confirmado' },
  { dia: 10, hora: '11:00', cliente: 1, terapeuta: 2, status: 'confirmado' },
]

function proximaHora(hora: string): string {
  const h = Number(hora.slice(0, 2)) + 1
  return `${String(h).padStart(2, '0')}:${hora.slice(3)}`
}

/** Data (aaaa-mm-dd) do n-ésimo dia útil a partir de `hoje` (n pode ser negativo). */
export function diaUtil(hoje: Date, n: number): string {
  let data = hoje
  while (!DIAS_UTEIS.includes(getDay(data))) data = addDays(data, 1)
  const passo = n < 0 ? -1 : 1
  for (let i = 0; i < Math.abs(n); i++) {
    do data = addDays(data, passo)
    while (!DIAS_UTEIS.includes(getDay(data)))
  }
  return format(data, 'yyyy-MM-dd')
}

/** Próximo sábado a partir de `hoje` (o próprio dia, se já for sábado). */
export function proximoSabado(hoje: Date): string {
  return format(addDays(hoje, (6 - getDay(hoje) + 7) % 7), 'yyyy-MM-dd')
}

export type ResultadoDemonstracao = { criado: true; id: string } | { criado: false; motivo: 'ja_existe' }

/** Cria o Espaço Respiro com dados fictícios e dá acesso a `emailDono`. */
export async function criarDemonstracao(emailDono: string, agora: Date = new Date()): Promise<ResultadoDemonstracao> {
  const hoje = toZonedTime(agora, FUSO_HORARIO_BR)

  // Uma transação só: se algo falhar no meio, não sobra um Espaço Respiro pela metade.
  // Todas as gravações levam o negocio_id explícito.
  const id = await comoOperacaoGeral(() =>
    db.transaction(async (tx) => {
      const [novo] = await tx
        .insert(negocios)
        .values({
          nome: 'Espaço Respiro',
          slug: SLUG_DEMONSTRACAO,
          genero: 'm',
          descricao: 'Espaço de demonstração da Calmarca, com terapeutas e horários fictícios. Fique à vontade para pedir um horário e ver como funciona; nenhum atendimento acontece de verdade.',
          segmento: 'Terapias integrativas',
          termoProfissional: 'terapeuta',
          termoProfissionais: 'terapeutas',
          termoCliente: 'cliente',
          termoClientes: 'clientes',
          despedida: 'Até breve!',
        })
        .onConflictDoNothing({ target: negocios.slug })
        .returning({ id: negocios.id })
      if (!novo) return null
      const id = novo.id
      await tx.insert(membrosNegocio).values({ negocioId: id, email: emailDono })
      await tx.insert(configuracoesCasa).values({
        negocioId: id,
        endereco: 'Rua Exemplo, 100, sala 3 · Santo Agostinho, Belo Horizonte',
        telefoneContato: '(31) 90000-0000',
        // Privacidade completa (sem o aviso de pendência no painel): quem escrever fala com a Calmarca
        emailContato: EMAIL_CALMARCA,
        responsavelDados: 'Calmarca (negócio de demonstração)',
        orientacoes: 'Chegue 5 minutos antes. Use roupas confortáveis.',
        politicaCancelamento: 'Se não puder vir, remarque ou cancele pelo link do agendamento até 12 horas antes.',
      })

      await tx.insert(gradeHorarios).values(
        DIAS_UTEIS.flatMap((diaSemana) =>
          HORARIOS.map((hora) => ({ negocioId: id, diaSemana, horaInicio: hora, horaFim: proximaHora(hora) }))
        )
      )

      const terapeutas = await tx
        .insert(mediuns)
        .values(TERAPEUTAS.map((t) => ({ negocioId: id, ...t })))
        .returning({ id: mediuns.id })

      // Telefones fictícios (prefixo 90000, que não é distribuído) e sem e-mail: nada é enviado
      const listaClientes = await tx
        .insert(clientes)
        .values(
          CLIENTES.map((nome, i) => ({
            negocioId: id,
            nome,
            telefone: normalizarTelefone(`(31) 90000-${String(i + 1).padStart(4, '0')}`),
          }))
        )
        .returning({ id: clientes.id })

      await tx.insert(agendamentos).values(
        AGENDA.map((a) => ({
          negocioId: id,
          clienteId: listaClientes[a.cliente].id,
          mediumId: terapeutas[a.terapeuta].id,
          dataAgendada: diaUtil(hoje, a.dia),
          horaInicio: a.hora,
          horaFim: proximaHora(a.hora),
          status: a.status,
          lembreteEnviado: true,
        }))
      )

      const [evento] = await tx
        .insert(eventos)
        .values({
          negocioId: id,
          titulo: 'Roda de meditação',
          descricao: 'Meditação guiada em grupo, para iniciantes. Venha com roupa confortável.',
          dataInicio: proximoSabado(hoje),
          horaInicio: '09:00',
          horaFim: '10:30',
          capacidade: 12,
          recorrencia: 'semanal',
          dataFimRecorrencia: format(addDays(hoje, 60), 'yyyy-MM-dd'),
        })
        .returning({ id: eventos.id })

      await tx.insert(agendamentos).values(
        [2, 3, 8].map((cliente) => ({
          negocioId: id,
          clienteId: listaClientes[cliente].id,
          eventoId: evento.id,
          dataAgendada: proximoSabado(hoje),
          horaInicio: '09:00',
          horaFim: '10:30',
          status: 'confirmado' as const,
          lembreteEnviado: true,
        }))
      )
      return id
    })
  )

  return id ? { criado: true, id } : { criado: false, motivo: 'ja_existe' }
}
