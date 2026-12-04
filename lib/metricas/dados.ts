// Busca os dados dos indicadores (lib/metricas/calculo.ts) de todos os negócios,
// sem o negócio padrão (a Casa) e sem a demonstração (Espaço Respiro).
import { and, ne } from 'drizzle-orm'
import { db } from '@/lib/db'
import { agendamentos, assinaturas, listaEspera, negocios } from '@/lib/db/schema'
import { comoOperacaoGeral, negocioPadraoId } from '@/lib/negocio/contexto'
import { SLUG_DEMONSTRACAO } from '@/lib/negocio/demonstracao'
import type { DadosMetricas } from './calculo'

export async function dadosDasMetricas(): Promise<DadosMetricas> {
  return comoOperacaoGeral(async () => {
    const lista = await db
      .select({ id: negocios.id, nome: negocios.nome, criadoEm: negocios.criadoEm, ativo: negocios.ativo })
      .from(negocios)
      .where(and(ne(negocios.id, negocioPadraoId()), ne(negocios.slug, SLUG_DEMONSTRACAO)))
    const ids = new Set(lista.map((n) => n.id))
    const [ags, assin, espera] = await Promise.all([
      db
        .select({ negocioId: agendamentos.negocioId, criadoEm: agendamentos.criadoEm })
        .from(agendamentos)
        .where(ne(agendamentos.negocioId, negocioPadraoId())),
      db
        .select({
          negocioId: assinaturas.negocioId,
          plano: assinaturas.plano,
          valorCentavos: assinaturas.valorCentavos,
          situacao: assinaturas.situacao,
        })
        .from(assinaturas),
      db.select({ criadoEm: listaEspera.criadoEm }).from(listaEspera),
    ])
    return {
      negocios: lista,
      agendamentos: ags.filter((a) => ids.has(a.negocioId)),
      assinaturas: assin.filter((a) => ids.has(a.negocioId)),
      listaEspera: espera,
    }
  })
}
