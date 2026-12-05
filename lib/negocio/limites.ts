// Limites do plano do negócio aberto no painel (lib/cobranca/planos.ts): quantas
// profissionais ativas cabem, a mensalidade com as profissionais extras do Espaço e
// quantas pessoas podem entrar no painel. Negócio sem assinatura (cadastrado pela
// plataforma, como a Casa) não tem limite.

import { and, count, eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { assinaturas, mediuns, membrosNegocio } from '@/lib/db/schema'
import { assinaturaDoNegocio, type Assinatura } from '@/lib/cobranca/assinatura'
import { atualizarValorAssinatura, ErroAsaas } from '@/lib/cobranca/asaas'
import {
  limitesDoPlano,
  PLANOS,
  planoValido,
  PROFISSIONAL_EXTRA_CENTAVOS,
  reais,
  valorDaMensalidade,
  type Limites,
} from '@/lib/cobranca/planos'
import { EMAIL_CALMARCA } from '@/lib/termos/versao'
import { comoOperacaoGeral, doNegocio } from './contexto'
import { negocioAtual } from './atual'

export interface UsoDoPlano {
  plano: string
  nomePlano: string
  limites: Limites
  ativas: number
}

async function profissionaisAtivas(): Promise<number> {
  const [linha] = await db
    .select({ value: count() })
    .from(mediuns)
    .where(and(doNegocio(mediuns), eq(mediuns.ativo, true)))
  return Number(linha?.value ?? 0)
}

/** Plano e profissionais ativas do negócio aberto no painel; null = sem limite. */
export async function usoDoPlano(): Promise<UsoDoPlano | null> {
  const assinatura = await negocioAtual().then(assinaturaDoNegocio)
  if (!assinatura) return null
  return {
    plano: assinatura.plano,
    nomePlano: planoValido(assinatura.plano) ? PLANOS[assinatura.plano].nome : assinatura.plano,
    limites: limitesDoPlano(assinatura.plano),
    ativas: await profissionaisAtivas(),
  }
}

/**
 * Erro para a tela quando mais uma profissional ativa não cabe no plano, ou quando
 * ela é extra e o dono ainda não confirmou o acréscimo na mensalidade.
 */
export function erroMaisUmaProfissional(plano: string, ativasDepois: number, confirmouExtra: boolean): string | null {
  const limites = limitesDoPlano(plano)
  if (ativasDepois > limites.profissionaisMax) {
    if (!limites.agendaPorProfissional) {
      const nome = planoValido(plano) ? PLANOS[plano].nome : 'Solo'
      return `O plano ${nome} inclui 1 profissional ativa. Para ter mais, é preciso o plano Espaço.`
    }
    return `O plano Espaço vai até ${limites.profissionaisMax} profissionais ativas. Para ter mais, fale com a Calmarca pelo e-mail ${EMAIL_CALMARCA}.`
  }
  if (ativasDepois > limites.profissionaisIncluidas && !confirmouExtra) {
    return `Confirme o acréscimo de ${reais(PROFISSIONAL_EXTRA_CENTAVOS)} por mês na mensalidade para ter mais uma profissional ativa.`
  }
  return null
}

/** Ajusta a mensalidade no Asaas e no banco para esse número de profissionais ativas. */
async function ajustarMensalidade(assinatura: Assinatura, ativas: number): Promise<void> {
  if (!planoValido(assinatura.plano)) return
  if (assinatura.situacao === 'cancelada' || !assinatura.asaasAssinaturaId) return
  const valor = valorDaMensalidade(assinatura.plano, ativas)
  if (valor === assinatura.valorCentavos) return
  await atualizarValorAssinatura(assinatura.asaasAssinaturaId, valor)
  await comoOperacaoGeral(() =>
    db
      .update(assinaturas)
      .set({ valorCentavos: valor, atualizadoEm: new Date() })
      .where(eq(assinaturas.negocioId, assinatura.negocioId))
  )
}

const ERRO_MENSALIDADE = 'Não foi possível ajustar a mensalidade agora. Tente de novo em alguns minutos.'

/**
 * Executa uma mudança que altera o número de profissionais ativas (+1 ao cadastrar ou
 * reativar, -1 ao desativar ou excluir), conferindo o limite do plano e ajustando a
 * mensalidade antes. Se a mudança falhar, a mensalidade volta ao valor de antes e o
 * erro segue para quem chamou. Devolve { erro } quando o plano ou o Asaas impedem.
 */
export async function mudarProfissionaisAtivas(
  diferenca: 1 | -1,
  mudanca: () => Promise<void>,
  confirmouExtra = false
): Promise<{ erro?: string }> {
  const assinatura = await negocioAtual().then(assinaturaDoNegocio)
  if (!assinatura) {
    await mudanca()
    return {}
  }

  const ativas = await profissionaisAtivas()
  const depois = Math.max(0, ativas + diferenca)
  if (diferenca > 0) {
    const erro = erroMaisUmaProfissional(assinatura.plano, depois, confirmouExtra)
    if (erro) return { erro }
  }

  try {
    await ajustarMensalidade(assinatura, depois)
  } catch (erro) {
    console.error('[Limites] Falha ao ajustar a mensalidade:', erro instanceof Error ? erro.message : erro)
    return { erro: erro instanceof ErroAsaas ? `${ERRO_MENSALIDADE} (${erro.message})` : ERRO_MENSALIDADE }
  }

  try {
    await mudanca()
  } catch (erro) {
    // Desfaz o ajuste: no Asaas, a assinatura já está com o valor de `depois`
    const valorAjustado = planoValido(assinatura.plano) ? valorDaMensalidade(assinatura.plano, depois) : assinatura.valorCentavos
    await ajustarMensalidade({ ...assinatura, valorCentavos: valorAjustado }, ativas).catch((e) =>
      console.error('[Limites] Falha ao desfazer o ajuste da mensalidade:', e instanceof Error ? e.message : e)
    )
    throw erro
  }
  return {}
}

/**
 * Erro para a plataforma quando o negócio já tem todas as pessoas com acesso ao
 * painel que o plano permite. Sem assinatura, não há limite.
 */
export async function erroMaisUmAcesso(negocioId: string): Promise<string | null> {
  const assinatura = await assinaturaDoNegocio(negocioId)
  if (!assinatura) return null
  const { acessosPainel } = limitesDoPlano(assinatura.plano)
  const [linha] = await comoOperacaoGeral(() =>
    db.select({ value: count() }).from(membrosNegocio).where(eq(membrosNegocio.negocioId, negocioId))
  )
  if (Number(linha?.value ?? 0) < acessosPainel) return null
  const nome = planoValido(assinatura.plano) ? PLANOS[assinatura.plano].nome : assinatura.plano
  return `O plano ${nome} permite ${acessosPainel} ${acessosPainel === 1 ? 'pessoa' : 'pessoas'} com acesso ao painel, e esse negócio já chegou ao limite.`
}
