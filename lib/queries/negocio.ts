// Dados do negócio aberto no painel, como estão gravados (campos vazios ficam
// vazios), para a tela de identidade em /admin/negocio.

import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { negocios } from '@/lib/db/schema'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'
import { negocioAtual } from '@/lib/negocio/atual'

export async function getDadosDoNegocio() {
  const negocioId = await negocioAtual()
  const [linha] = await comoOperacaoGeral(() =>
    db
      .select({
        nome: negocios.nome,
        apelido: negocios.apelido,
        genero: negocios.genero,
        descricao: negocios.descricao,
        segmento: negocios.segmento,
        tituloSite: negocios.tituloSite,
        servicoSensivel: negocios.servicoSensivel,
        despedida: negocios.despedida,
        despedidaProfissional: negocios.despedidaProfissional,
        logo: negocios.logoHorizontal,
        corPrincipal: negocios.corPrincipal,
        icone: negocios.icone,
        imagemCompartilhar: negocios.imagemCompartilhar,
        termoProfissional: negocios.termoProfissional,
        termoProfissionais: negocios.termoProfissionais,
        termoCliente: negocios.termoCliente,
        termoClientes: negocios.termoClientes,
      })
      .from(negocios)
      .where(eq(negocios.id, negocioId))
      .limit(1)
  )
  return linha ?? null
}

export type DadosDoNegocio = NonNullable<Awaited<ReturnType<typeof getDadosDoNegocio>>>
