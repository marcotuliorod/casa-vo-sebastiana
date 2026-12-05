// Primeiros passos do negócio na Visão geral: o que falta para começar a receber agendamentos.
import { and, count, eq, isNull } from 'drizzle-orm'
import { db } from '@/lib/db'
import { agendamentos, gradeHorarios, mediuns } from '@/lib/db/schema'
import { agendaPorProfissional } from '@/lib/negocio/agenda'
import { doNegocio } from '@/lib/negocio/contexto'
import type { InfoCasa } from '@/lib/queries/casa'

export interface Passo {
  id: 'horarios' | 'informacoes' | 'primeiro'
  titulo: string
  descricao: string
  href: string
  feito: boolean
}

export function passosDoNegocio(s: { horarios: number; agendamentos: number; info: Pick<InfoCasa, 'endereco' | 'emailContato' | 'telefoneContato'> }): Passo[] {
  return [
    {
      id: 'horarios',
      titulo: 'Diga quando você atende',
      descricao: 'Escolha os dias, os intervalos e a duração de cada atendimento.',
      href: '/admin/disponibilidade',
      feito: s.horarios > 0,
    },
    {
      id: 'informacoes',
      titulo: 'Complete as informações do negócio',
      descricao: 'Endereço e contato aparecem para quem agenda e nos e-mails.',
      href: '/admin/negocio',
      feito: !!s.info.endereco && !!(s.info.emailContato || s.info.telefoneContato),
    },
    {
      id: 'primeiro',
      titulo: 'Mande seu link e receba o primeiro agendamento',
      descricao: 'Copie o link abaixo ou envie pelo WhatsApp para seus clientes.',
      href: '#seu-link',
      feito: s.agendamentos > 0,
    },
  ]
}

export async function getPrimeirosPassos(info: InfoCasa): Promise<Passo[]> {
  // Conta só a grade que vale: a do negócio, ou a de profissionais ativos quando a agenda é por profissional
  const porProfissional = await agendaPorProfissional()
  const horariosQueValem = porProfissional
    ? db
        .select({ n: count() })
        .from(gradeHorarios)
        .innerJoin(mediuns, eq(mediuns.id, gradeHorarios.mediumId))
        .where(and(doNegocio(gradeHorarios), eq(gradeHorarios.ativo, true), eq(mediuns.ativo, true)))
    : db
        .select({ n: count() })
        .from(gradeHorarios)
        .where(and(doNegocio(gradeHorarios), eq(gradeHorarios.ativo, true), isNull(gradeHorarios.mediumId)))
  const [[horarios], [ags]] = await Promise.all([
    horariosQueValem,
    db.select({ n: count() }).from(agendamentos).where(doNegocio(agendamentos)),
  ])
  return passosDoNegocio({ horarios: horarios?.n ?? 0, agendamentos: ags?.n ?? 0, info })
}
