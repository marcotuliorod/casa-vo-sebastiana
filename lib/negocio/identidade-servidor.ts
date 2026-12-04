// Leitura da identidade do negócio atual (ver lib/negocio/identidade.ts).

import { cache } from 'react'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { negocios } from '@/lib/db/schema'
import { comoOperacaoGeral, negocioDoTrechoId, negocioPadraoId } from './contexto'
import { normalizarCor } from './cores'
import { idDoNegocioPorSlug, negocioAtual, requisicaoDaCalmarca, slugDaRequisicao } from './atual'
import { IDENTIDADE_NEUTRA, TERMOS_PADRAO, type Genero, type Identidade } from './identidade'

/**
 * Sem ícone próprio, o ícone sai do logo enviado pelo painel (/api/icone/<id>), com a
 * mesma versão do logo no endereço para o navegador buscar o novo depois de uma troca.
 * WebP não serve: o gerador de imagens não sabe desenhá-lo.
 */
function iconeDoLogo(negocioId: string, tipo: string | null, logo: string | null): string | null {
  if (tipo !== 'image/png' && tipo !== 'image/jpeg') return null
  return `/api/icone/${negocioId}${logo?.match(/\?v=\d+/)?.[0] ?? ''}`
}

/** Identidade do negócio pelo id. Se o banco falhar, segue com o mínimo (o site não cai). */
export const identidadeDoNegocio = cache(async (negocioId: string): Promise<Identidade> => {
  try {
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
          logoHorizontal: negocios.logoHorizontal,
          logoVertical: negocios.logoVertical,
          corPrincipal: negocios.corPrincipal,
          icone: negocios.icone,
          logoTipo: negocios.logoTipo,
          imagemCompartilhar: negocios.imagemCompartilhar,
          imagemCompartilharAlt: negocios.imagemCompartilharAlt,
          termoProfissional: negocios.termoProfissional,
          termoProfissionais: negocios.termoProfissionais,
          termoCliente: negocios.termoCliente,
          termoClientes: negocios.termoClientes,
        })
        .from(negocios)
        .where(eq(negocios.id, negocioId))
        .limit(1)
    )
    if (linha) {
      return {
        nome: linha.nome,
        apelido: linha.apelido,
        genero: (['f', 'm', 'n'].includes(linha.genero) ? linha.genero : 'n') as Genero,
        descricao: linha.descricao,
        segmento: linha.segmento,
        tituloSite: linha.tituloSite,
        servicoSensivel: linha.servicoSensivel,
        despedida: linha.despedida,
        despedidaProfissional: linha.despedidaProfissional,
        logoHorizontal: linha.logoHorizontal,
        logoVertical: linha.logoVertical,
        corPrincipal: normalizarCor(linha.corPrincipal),
        icone: linha.icone ?? iconeDoLogo(negocioId, linha.logoTipo, linha.logoVertical),
        imagemCompartilhar: linha.imagemCompartilhar,
        imagemCompartilharAlt: linha.imagemCompartilharAlt,
        termos: {
          profissional: linha.termoProfissional?.trim() || TERMOS_PADRAO.profissional,
          profissionais: linha.termoProfissionais?.trim() || TERMOS_PADRAO.profissionais,
          cliente: linha.termoCliente?.trim() || TERMOS_PADRAO.cliente,
          clientes: linha.termoClientes?.trim() || TERMOS_PADRAO.clientes,
        },
      }
    }
  } catch (erro) {
    console.error('[Negócio] Falha ao ler a identidade:', erro instanceof Error ? erro.message : erro)
  }
  return IDENTIDADE_NEUTRA
})

/** Identidade do negócio atual (endereço desconhecido: página não encontrada). */
export async function getIdentidade(): Promise<Identidade> {
  return identidadeDoNegocio(await negocioAtual())
}

/**
 * Endereço e identidade para o layout geral, que envolve também a página "não
 * encontrada": nunca interrompe a página. Endereço de negócio desconhecido e
 * páginas da própria Calmarca ficam com identidade neutra e links sem o slug.
 */
export async function negocioParaOLayout(): Promise<{
  prefixo: string
  identidade: Identidade
  /** null para endereço de negócio desconhecido */
  negocioId: string | null
}> {
  const doTrecho = negocioDoTrechoId()
  if (doTrecho) return { prefixo: '', identidade: await identidadeDoNegocio(doTrecho), negocioId: doTrecho }
  const slug = await slugDaRequisicao()
  if (!slug) {
    // Painel, login, termos e o endereço da Calmarca: marca da Calmarca, nunca a do negócio padrão
    if (await requisicaoDaCalmarca()) return { prefixo: '', identidade: IDENTIDADE_NEUTRA, negocioId: null }
    const padrao = negocioPadraoId()
    return { prefixo: '', identidade: await identidadeDoNegocio(padrao), negocioId: padrao }
  }
  const id = await idDoNegocioPorSlug(slug)
  return id
    ? { prefixo: `/${slug}`, identidade: await identidadeDoNegocio(id), negocioId: id }
    : { prefixo: '', identidade: IDENTIDADE_NEUTRA, negocioId: null }
}
