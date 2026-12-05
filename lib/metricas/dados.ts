// Busca os dados dos indicadores (lib/metricas/calculo.ts) de todos os negócios,
// sem o negócio padrão (a Casa) e sem os negócios internos da Calmarca
// (a demonstração Espaço Respiro e a agenda de conversas).
import { and, eq, inArray, ne, notInArray } from 'drizzle-orm'
import { db } from '@/lib/db'
import { agendamentos, assinaturas, gradeHorarios, listaEspera, negocios } from '@/lib/db/schema'
import { comoOperacaoGeral, negocioPadraoId } from '@/lib/negocio/contexto'
import { SLUGS_INTERNOS } from '@/lib/negocio/demonstracao'
import type { DadosMetricas } from './calculo'

export async function dadosDasMetricas(): Promise<DadosMetricas> {
  return comoOperacaoGeral(async () => {
    const lista = await db
      .select({ id: negocios.id, nome: negocios.nome, criadoEm: negocios.criadoEm, ativo: negocios.ativo })
      .from(negocios)
      .where(and(ne(negocios.id, negocioPadraoId()), notInArray(negocios.slug, [...SLUGS_INTERNOS])))
    const ids = lista.map((n) => n.id)
    if (ids.length === 0) {
      const espera = await db.select({ criadoEm: listaEspera.criadoEm }).from(listaEspera)
      return { negocios: [], agendamentos: [], assinaturas: [], listaEspera: espera, negociosComHorario: [] }
    }
    // Conta também os agendamentos cancelados depois: a marcação pelo link aconteceu
    const [ags, assin, espera, horarios] = await Promise.all([
      db
        .select({ negocioId: agendamentos.negocioId, criadoEm: agendamentos.criadoEm })
        .from(agendamentos)
        .where(inArray(agendamentos.negocioId, ids)),
      db
        .select({
          negocioId: assinaturas.negocioId,
          plano: assinaturas.plano,
          valorCentavos: assinaturas.valorCentavos,
          situacao: assinaturas.situacao,
        })
        .from(assinaturas)
        .where(inArray(assinaturas.negocioId, ids)),
      db.select({ criadoEm: listaEspera.criadoEm }).from(listaEspera),
      db
        .selectDistinct({ negocioId: gradeHorarios.negocioId })
        .from(gradeHorarios)
        .where(and(inArray(gradeHorarios.negocioId, ids), eq(gradeHorarios.ativo, true))),
    ])
    return {
      negocios: lista,
      agendamentos: ags,
      assinaturas: assin,
      listaEspera: espera,
      negociosComHorario: horarios.map((h) => h.negocioId),
    }
  })
}
