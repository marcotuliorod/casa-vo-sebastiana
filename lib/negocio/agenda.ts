// Agenda por profissional (plano Espaço): quando ligada no negócio, cada
// profissional tem a própria grade de horários e o cliente escolhe com quem
// quer ser atendido. Desligada (padrão, e o caso da Casa), a agenda é uma só.

import { cache } from 'react'
import { and, asc, eq, exists } from 'drizzle-orm'
import { db } from '@/lib/db'
import { gradeHorarios, mediuns, negocios } from '@/lib/db/schema'
import { comoOperacaoGeral, doNegocio } from './contexto'
import { negocioAtual } from './atual'

/** A agenda do negócio atual é separada por profissional? */
export const agendaPorProfissional = cache(async (): Promise<boolean> => {
  const negocioId = await negocioAtual()
  const [linha] = await comoOperacaoGeral(() =>
    db
      .select({ porProfissional: negocios.agendaPorProfissional })
      .from(negocios)
      .where(eq(negocios.id, negocioId))
      .limit(1)
  )
  return linha?.porProfissional ?? false
})

export interface ProfissionalDaAgenda {
  id: string
  nome: string
  especialidade: string | null
}

/** Profissionais ativos que têm pelo menos um horário aberto na grade (os que o cliente pode escolher). */
export async function profissionaisComAgenda(): Promise<ProfissionalDaAgenda[]> {
  return db
    .select({ id: mediuns.id, nome: mediuns.nome, especialidade: mediuns.especialidade })
    .from(mediuns)
    .where(
      and(
        doNegocio(mediuns),
        eq(mediuns.ativo, true),
        exists(
          db
            .select({ um: gradeHorarios.id })
            .from(gradeHorarios)
            .where(and(eq(gradeHorarios.mediumId, mediuns.id), eq(gradeHorarios.ativo, true)))
        )
      )
    )
    .orderBy(asc(mediuns.nome))
}

/** Profissional ativo do negócio atual, pelo id (null se não existir ou estiver inativo). */
export async function profissionalAtivo(
  id: string | null | undefined
): Promise<(ProfissionalDaAgenda & { email: string | null; linkSala: string | null }) | null> {
  if (!id || !/^[0-9a-f-]{36}$/i.test(id)) return null
  const [linha] = await db
    .select({
      id: mediuns.id,
      nome: mediuns.nome,
      especialidade: mediuns.especialidade,
      email: mediuns.email,
      linkSala: mediuns.linkSala,
    })
    .from(mediuns)
    .where(and(doNegocio(mediuns), eq(mediuns.id, id), eq(mediuns.ativo, true)))
    .limit(1)
  return linha ?? null
}
