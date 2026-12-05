// Leituras dos chamados para as telas do painel (sempre como operação geral: a
// tabela é da plataforma, fora da barreira por negócio).

import { and, count, desc, eq, gte, ne, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { chamados, errosSistema, negocios } from '@/lib/db/schema'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'

const colunasLista = {
  numero: chamados.numero,
  origem: chamados.origem,
  estado: chamados.estado,
  descricao: chamados.descricao,
  email: chamados.email,
  criadoEm: chamados.criadoEm,
  negocio: negocios.nome,
}

export type ChamadoDaLista = {
  numero: number
  origem: string
  estado: string
  descricao: string
  email: string | null
  criadoEm: Date
  negocio: string | null
}

/** Plataforma: todos os chamados, os não resolvidos primeiro. */
export function todosOsChamados(): Promise<ChamadoDaLista[]> {
  return comoOperacaoGeral(() =>
    db
      .select(colunasLista)
      .from(chamados)
      .leftJoin(negocios, eq(negocios.id, chamados.negocioId))
      .orderBy(sql`${chamados.estado} = 'resolvido'`, desc(chamados.criadoEm))
      .limit(200)
  )
}

/** Dono de negócio: os chamados que ele abriu pelo painel (pelo e-mail da sessão). */
export function chamadosDoEmail(email: string): Promise<ChamadoDaLista[]> {
  return comoOperacaoGeral(() =>
    db
      .select(colunasLista)
      .from(chamados)
      .leftJoin(negocios, eq(negocios.id, chamados.negocioId))
      .where(and(eq(chamados.email, email.toLowerCase()), eq(chamados.origem, 'painel')))
      .orderBy(desc(chamados.criadoEm))
      .limit(50)
  )
}

export async function chamadoPorNumero(numero: number) {
  const [linha] = await comoOperacaoGeral(() =>
    db
      .select({ chamado: chamados, negocio: negocios.nome })
      .from(chamados)
      .leftJoin(negocios, eq(negocios.id, chamados.negocioId))
      .where(eq(chamados.numero, numero))
      .limit(1)
  )
  return linha ?? null
}

/** Números para a tela Saúde do sistema e o resumo semanal. */
export async function resumoDeSaude(dias = 7) {
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000)
  return comoOperacaoGeral(async () => {
    const [[abertos], [novos], [errosSemana], [errosPendentes]] = await Promise.all([
      db.select({ n: count() }).from(chamados).where(ne(chamados.estado, 'resolvido')),
      db.select({ n: count() }).from(chamados).where(gte(chamados.criadoEm, desde)),
      db.select({ n: count() }).from(errosSistema).where(gte(errosSistema.ultimoEm, desde)),
      db
        .select({ n: count() })
        .from(errosSistema)
        .where(and(gte(errosSistema.ultimoEm, desde), sql`${errosSistema.resolvidoEm} is null`)),
    ])
    return {
      chamadosAbertos: abertos.n,
      chamadosNovos: novos.n,
      errosNaSemana: errosSemana.n,
      errosPendentes: errosPendentes.n,
    }
  })
}

export function errosRecentes(dias = 30) {
  const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000)
  return comoOperacaoGeral(() =>
    db
      .select()
      .from(errosSistema)
      .where(gte(errosSistema.ultimoEm, desde))
      .orderBy(sql`${errosSistema.resolvidoEm} is not null`, desc(errosSistema.ultimoEm))
      .limit(100)
  )
}
