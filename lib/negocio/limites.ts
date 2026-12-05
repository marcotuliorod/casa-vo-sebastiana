// Limites do plano do negócio aberto no painel (lib/cobranca/planos.ts): quantas
// pessoas que atendem podem estar ativas, a mensalidade com as vagas extras do Espaço
// e quantas pessoas podem entrar no painel. Negócio sem assinatura (cadastrado pela
// plataforma, como a Casa) não tem limite.

import { and, count, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { assinaturas, mediuns, membrosNegocio } from '@/lib/db/schema'
import { assinaturaDoNegocio, type Assinatura } from '@/lib/cobranca/assinatura'
import { atualizarValorAssinatura } from '@/lib/cobranca/asaas'
import {
  limitesDoPlano,
  PLANOS,
  planoValido,
  PROFISSIONAL_EXTRA_CENTAVOS,
  profissionaisExtras,
  reais,
  type Limites,
} from '@/lib/cobranca/planos'
import { EMAIL_CALMARCA } from '@/lib/termos/versao'
import { normalizarEmail } from './membros'
import { comoOperacaoGeral, doNegocio } from './contexto'
import { negocioAtual } from './atual'

export interface UsoDoPlano {
  plano: string
  nomePlano: string
  limites: Limites
  ativas: number
  /** Assinatura vigente: vaga extra muda a mensalidade (cancelada não cobra mais nada) */
  cobraExtra: boolean
}

function nomeDoPlano(plano: string): string {
  return planoValido(plano) ? PLANOS[plano].nome : plano
}

/** Pessoas que atendem ativas no negócio aberto no painel. */
export async function profissionaisAtivas(): Promise<number> {
  const [linha] = await db
    .select({ value: count() })
    .from(mediuns)
    .where(and(doNegocio(mediuns), eq(mediuns.ativo, true)))
  return Number(linha?.value ?? 0)
}

function cobraExtra(assinatura: Assinatura): boolean {
  return assinatura.situacao !== 'cancelada' && Boolean(assinatura.asaasAssinaturaId)
}

/** Plano e pessoas ativas do negócio aberto no painel; null = sem limite. */
export async function usoDoPlano(): Promise<UsoDoPlano | null> {
  const assinatura = await negocioAtual().then(assinaturaDoNegocio)
  if (!assinatura) return null
  return {
    plano: assinatura.plano,
    nomePlano: nomeDoPlano(assinatura.plano),
    limites: limitesDoPlano(assinatura.plano),
    ativas: await profissionaisAtivas(),
    cobraExtra: cobraExtra(assinatura),
  }
}

/**
 * Erro para a tela quando mais uma pessoa ativa não cabe no plano, ou quando ela ocupa
 * uma vaga extra e o dono ainda não confirmou o acréscimo na mensalidade.
 */
export function erroMaisUmaProfissional(plano: string, ativasDepois: number, confirmouExtra: boolean): string | null {
  const limites = limitesDoPlano(plano)
  if (ativasDepois > limites.profissionaisMax) {
    if (!limites.agendaPorProfissional) {
      return `O plano ${nomeDoPlano(plano)} tem 1 vaga de profissional. Para ter mais, é preciso o plano Espaço.`
    }
    return `O plano Espaço vai até ${limites.profissionaisMax} vagas de profissional. Para ter mais, fale com a Calmarca pelo e-mail ${EMAIL_CALMARCA}.`
  }
  if (ativasDepois > limites.profissionaisIncluidas && !confirmouExtra) {
    return `Confirme o acréscimo de ${reais(PROFISSIONAL_EXTRA_CENTAVOS)} por mês na mensalidade para usar uma vaga extra.`
  }
  return null
}

/**
 * Leva a mensalidade de `antes` para `depois` pessoas ativas, no Asaas e no banco. Só
 * muda pela diferença de vagas extras: um valor combinado à parte ou um preço antigo
 * da tabela continuam valendo. Se o banco falhar, o Asaas volta ao valor de antes.
 */
async function ajustarMensalidade(assinatura: Assinatura, antes: number, depois: number): Promise<void> {
  if (!cobraExtra(assinatura)) return
  const diferenca = profissionaisExtras(assinatura.plano, depois) - profissionaisExtras(assinatura.plano, antes)
  if (diferenca === 0) return
  const valor = assinatura.valorCentavos + diferenca * PROFISSIONAL_EXTRA_CENTAVOS
  const assinaturaId = assinatura.asaasAssinaturaId!
  await atualizarValorAssinatura(assinaturaId, valor)
  try {
    await comoOperacaoGeral(() =>
      db
        .update(assinaturas)
        .set({ valorCentavos: valor, atualizadoEm: new Date() })
        .where(eq(assinaturas.negocioId, assinatura.negocioId))
    )
  } catch (erro) {
    await atualizarValorAssinatura(assinaturaId, assinatura.valorCentavos).catch((e) => avisarParaAcertar(assinatura, e))
    throw erro
  }
  assinatura.valorCentavos = valor
}

/** O console.error com etiqueta vira registro de erro com aviso por e-mail à plataforma. */
function avisarParaAcertar(assinatura: Assinatura, erro: unknown) {
  console.error(
    `[Limites] Mensalidade do negócio ${assinatura.negocioId} pode estar diferente no Asaas e no banco; conferir à mão:`,
    erro instanceof Error ? erro.message : erro
  )
}

const ERRO_MENSALIDADE = 'Não foi possível ajustar a mensalidade agora. Tente de novo em alguns minutos.'

/**
 * Executa uma mudança no número de pessoas ativas (+1 ao cadastrar ou reativar, -1 ao
 * desativar ou excluir), conferindo o limite do plano e ajustando a mensalidade.
 *
 * - Ao aumentar, a mensalidade sobe antes; se a mudança falhar, ela volta ao valor de
 *   antes e o erro segue para quem chamou.
 * - Ao diminuir, a mudança vem primeiro e a mensalidade desce depois: com o Asaas fora
 *   do ar, o dono ainda consegue tirar alguém, e a diferença fica registrada para acerto.
 *
 * Uma trava por negócio (até o fim da transação) impede que duas ações ao mesmo tempo
 * contem as mesmas pessoas ativas. Devolve { erro } quando o plano ou o Asaas impedem.
 */
export async function mudarProfissionaisAtivas(
  diferenca: 1 | -1,
  mudanca: () => Promise<void>,
  confirmouExtra = false
): Promise<{ erro?: string }> {
  const negocioId = await negocioAtual()
  const assinatura = await assinaturaDoNegocio(negocioId)
  if (!assinatura) {
    await mudanca()
    return {}
  }

  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'limites:' + negocioId}))`)
    const antes = await profissionaisAtivas()
    const depois = Math.max(0, antes + diferenca)

    if (diferenca < 0) {
      await mudanca()
      await ajustarMensalidade(assinatura, antes, depois).catch((erro) => avisarParaAcertar(assinatura, erro))
      return {}
    }

    const erro = erroMaisUmaProfissional(assinatura.plano, depois, confirmouExtra || !cobraExtra(assinatura))
    if (erro) return { erro }
    try {
      await ajustarMensalidade(assinatura, antes, depois)
    } catch (e) {
      console.error('[Limites] Falha ao ajustar a mensalidade:', e instanceof Error ? e.message : e)
      return { erro: ERRO_MENSALIDADE }
    }
    try {
      await mudanca()
    } catch (e) {
      await ajustarMensalidade(assinatura, depois, antes).catch((falha) => avisarParaAcertar(assinatura, falha))
      throw e
    }
    return {}
  })
}

/**
 * Erro para a plataforma quando o negócio já tem todas as pessoas com acesso ao painel
 * que o plano permite. Sem assinatura, não há limite; e-mail que já tem acesso passa.
 */
export async function erroMaisUmAcesso(negocioId: string, email: string): Promise<string | null> {
  const assinatura = await assinaturaDoNegocio(negocioId)
  if (!assinatura) return null
  const { acessosPainel } = limitesDoPlano(assinatura.plano)
  const membros = await comoOperacaoGeral(() =>
    db.select({ email: membrosNegocio.email }).from(membrosNegocio).where(eq(membrosNegocio.negocioId, negocioId))
  )
  if (membros.some((m) => m.email === normalizarEmail(email))) return null
  if (membros.length < acessosPainel) return null
  return `O plano ${nomeDoPlano(assinatura.plano)} permite ${acessosPainel} ${acessosPainel === 1 ? 'pessoa' : 'pessoas'} com acesso ao painel, e este negócio já chegou ao limite.`
}
