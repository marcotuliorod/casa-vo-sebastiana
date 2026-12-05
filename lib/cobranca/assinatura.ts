// Assinatura do sistema de cada negócio: contratar, cancelar e acompanhar os
// avisos de pagamento do Asaas (app/api/webhooks/asaas). Tudo aqui vale para
// qualquer negócio, por isso roda como operação geral; quem chama decide de qual
// negócio se trata (o do painel, conferido contra o acesso de quem entrou).

import { and, count, eq, inArray, isNull } from 'drizzle-orm'
import { addMonths, format, parseISO } from 'date-fns'
import { db } from '@/lib/db'
import { assinaturas, eventosAsaas, mediuns, membrosNegocio, negocios } from '@/lib/db/schema'
import { comoOperacaoGeral, negocioPadraoId } from '@/lib/negocio/contexto'
import { assinaturaTerminou } from '@/lib/negocio/encerramento'
import { esquecerEnderecos } from '@/lib/negocio/atual'
import { hojeBr } from '@/lib/utils/date'
import {
  cancelarAssinatura,
  cobrancasDaAssinatura,
  criarAssinatura,
  criarCliente,
  ErroAsaas,
} from './asaas'
import { LIMITES, PLANOS, profissionaisExtras, valorDaMensalidade, type Plano } from './planos'

export type Assinatura = typeof assinaturas.$inferSelect

export function assinaturaDoNegocio(negocioId: string): Promise<Assinatura | null> {
  return comoOperacaoGeral(async () => {
    const [linha] = await db.select().from(assinaturas).where(eq(assinaturas.negocioId, negocioId)).limit(1)
    return linha ?? null
  })
}

/** Assinaturas de todos os negócios (tela Negócios da plataforma). */
export function todasAsAssinaturas(): Promise<Assinatura[]> {
  return comoOperacaoGeral(() => db.select().from(assinaturas))
}

/** Profissionais ativas e pessoas com acesso ao painel do negócio. */
async function usoDoNegocio(negocioId: string): Promise<{ ativas: number; acessos: number }> {
  return comoOperacaoGeral(async () => {
    const [[ativas], [acessos]] = await Promise.all([
      db
        .select({ value: count() })
        .from(mediuns)
        .where(and(eq(mediuns.negocioId, negocioId), eq(mediuns.ativo, true))),
      db.select({ value: count() }).from(membrosNegocio).where(eq(membrosNegocio.negocioId, negocioId)),
    ])
    return { ativas: Number(ativas?.value ?? 0), acessos: Number(acessos?.value ?? 0) }
  })
}

function maisUmMes(dia: string): string {
  return format(addMonths(parseISO(dia), 1), 'yyyy-MM-dd')
}

/** Página de pagamento da cobrança em aberto mais recente, se já existir. */
async function cobrancaEmAberto(assinaturaId: string) {
  const cobrancas = await cobrancasDaAssinatura(assinaturaId)
  return cobrancas.find((c) => c.status === 'PENDING' || c.status === 'OVERDUE') ?? null
}

/**
 * Contrata o plano: cria (ou reaproveita) o cliente no Asaas e a assinatura mensal,
 * com a primeira cobrança vencendo hoje. Lança ErroAsaas com mensagem para a tela.
 */
export async function contratar(dados: {
  negocioId: string
  plano: Plano
  nome: string
  documento: string
  email: string
  /** O dono confirmou as vagas extras do Espaço somadas à mensalidade */
  confirmouExtra?: boolean
}): Promise<Assinatura> {
  const atual = await assinaturaDoNegocio(dados.negocioId)
  if (atual?.asaasAssinaturaId && atual.situacao !== 'cancelada') {
    throw new ErroAsaas('Este negócio já tem uma assinatura. Cancele a atual antes de trocar de plano.')
  }

  // O plano escolhido precisa comportar o que o negócio já usa: nada é desativado sem o dono decidir
  const { ativas, acessos } = await usoDoNegocio(dados.negocioId)
  const limites = LIMITES[dados.plano]
  const plano = PLANOS[dados.plano]
  // (ErroAsaas é o erro com mensagem para a tela; estes não vêm do Asaas, mas seguem o mesmo caminho)
  if (ativas > limites.profissionaisMax) {
    throw new ErroAsaas(
      `O plano ${plano.nome} tem ${limites.profissionaisMax === 1 ? '1 vaga' : `${limites.profissionaisMax} vagas`} de profissional, e hoje há ${ativas} pessoas ativas. Na tela Profissionais, desative quem não vai mais atender (nada é apagado e os atendimentos marcados continuam) e tente de novo.`
    )
  }
  if (acessos > limites.acessosPainel) {
    throw new ErroAsaas(
      `O plano ${plano.nome} permite ${limites.acessosPainel} pessoas com acesso ao painel, e hoje são ${acessos}. Peça à Calmarca para retirar os acessos a mais e tente de novo.`
    )
  }
  const extras = profissionaisExtras(dados.plano, ativas)
  if (extras > 0 && !dados.confirmouExtra) {
    throw new ErroAsaas(
      `Hoje há ${ativas} pessoas ativas: ${extras} ${extras === 1 ? 'vaga extra' : 'vagas extras'} além das ${limites.profissionaisIncluidas} incluídas. Confirme o acréscimo na mensalidade para continuar.`
    )
  }
  const valorCentavos = valorDaMensalidade(dados.plano, ativas)
  const clienteId =
    atual?.asaasClienteId ??
    (await criarCliente({ nome: dados.nome, documento: dados.documento, email: dados.email, negocioId: dados.negocioId }))
  const vencimento = hojeBr()
  const assinaturaId = await criarAssinatura({
    clienteId,
    valorCentavos,
    primeiroVencimento: vencimento,
    descricao: `Agenda online, plano ${plano.nome}`,
    negocioId: dados.negocioId,
  })
  // A primeira cobrança costuma sair junto; se ainda não saiu, o aviso PAYMENT_CREATED traz o link
  const aberta = await cobrancaEmAberto(assinaturaId).catch(() => null)

  const valores = {
    plano: dados.plano,
    valorCentavos,
    situacao: 'aguardando',
    asaasClienteId: clienteId,
    asaasAssinaturaId: assinaturaId,
    linkPagamento: aberta?.invoiceUrl ?? null,
    proximoVencimento: aberta?.dueDate ?? vencimento,
    encerradaEm: null,
    atualizadoEm: new Date(),
  }
  return comoOperacaoGeral(async () => {
    const [linha] = await db
      .insert(assinaturas)
      .values({ negocioId: dados.negocioId, ...valores })
      .onConflictDoUpdate({ target: assinaturas.negocioId, set: valores })
      .returning()
    return linha
  })
}

/**
 * Cancela no Asaas (apaga as cobranças em aberto) e marca como cancelada. O sistema
 * segue funcionando até o fim do período pago; se ele já acabou, o negócio é
 * desligado na hora (encerrarAssinaturasVencidas). Devolve se desligou agora.
 */
export async function cancelar(negocioId: string): Promise<{ desligado: boolean }> {
  const atual = await assinaturaDoNegocio(negocioId)
  if (!atual || atual.situacao === 'cancelada') return { desligado: false }
  if (atual.asaasAssinaturaId) await cancelarAssinatura(atual.asaasAssinaturaId)
  await comoOperacaoGeral(() =>
    db
      .update(assinaturas)
      .set({ situacao: 'cancelada', linkPagamento: null, atualizadoEm: new Date() })
      .where(eq(assinaturas.negocioId, negocioId))
  )
  const desligados = await encerrarAssinaturasVencidas(hojeBr(), negocioId)
  return { desligado: desligados > 0 }
}

/**
 * Fim da conta por cancelamento (termos de uso, item 10): desliga os negócios cuja
 * assinatura cancelada chegou ao fim do período pago. A partir daí o dono só baixa
 * os dados, por 30 dias (lib/negocio/encerramento.ts). Roda no cron de hora em hora
 * e logo depois de um cancelamento. Nunca desliga o negócio principal do site.
 * Devolve quantos negócios foram desligados.
 */
export async function encerrarAssinaturasVencidas(hoje: string = hojeBr(), soDoNegocio?: string): Promise<number> {
  const desligados = await comoOperacaoGeral(() =>
    db.transaction(async (tx) => {
      const canceladas = await tx
        .select({
          negocioId: assinaturas.negocioId,
          situacao: assinaturas.situacao,
          pagoAte: assinaturas.pagoAte,
          encerradaEm: assinaturas.encerradaEm,
        })
        .from(assinaturas)
        .where(
          and(
            eq(assinaturas.situacao, 'cancelada'),
            isNull(assinaturas.encerradaEm),
            soDoNegocio ? eq(assinaturas.negocioId, soDoNegocio) : undefined
          )
        )
        .for('update')
      const ids = canceladas
        .filter((a) => a.negocioId !== negocioPadraoId() && assinaturaTerminou(a, hoje))
        .map((a) => a.negocioId)
      if (ids.length === 0) return 0

      const agora = new Date()
      await tx.update(assinaturas).set({ encerradaEm: agora, atualizadoEm: agora }).where(inArray(assinaturas.negocioId, ids))
      // Negócio que a plataforma já tinha desligado mantém a data (e o prazo) de antes
      const linhas = await tx
        .update(negocios)
        .set({ ativo: false, desligadoEm: agora })
        .where(and(inArray(negocios.id, ids), eq(negocios.ativo, true)))
        .returning({ id: negocios.id })
      return linhas.length
    })
  )
  if (desligados > 0) esquecerEnderecos()
  return desligados
}

// ─── Avisos do Asaas ──────────────────────────────────────────

export interface EventoAsaas {
  id?: unknown
  event?: unknown
  payment?: {
    id?: string
    subscription?: string | null
    status?: string
    dueDate?: string
    invoiceUrl?: string
  }
  subscription?: { id?: string }
}

const DATA = /^\d{4}-\d{2}-\d{2}$/

/**
 * Aplica um aviso do Asaas à assinatura correspondente. Devolve o que foi feito
 * (para o registro). Avisos repetidos (mesmo id) são ignorados.
 */
export async function tratarEventoAsaas(evento: EventoAsaas): Promise<string> {
  if (typeof evento.id !== 'string' || typeof evento.event !== 'string') return 'aviso sem id'
  const tipo = evento.event
  const pagamento = evento.payment
  const assinaturaId = pagamento?.subscription ?? evento.subscription?.id ?? null
  if (!assinaturaId) return 'não é de assinatura'

  // Num pagamento, outras cobranças da assinatura ainda vencidas mantêm o atraso (e a
  // suspensão): pagar só a mensalidade mais nova não apaga a dívida antiga. Sem
  // resposta do Asaas, vale só o aviso recebido.
  const pago = tipo === 'PAYMENT_CONFIRMED' || tipo === 'PAYMENT_RECEIVED'
  const outrasVencidas = pago
    ? await cobrancasDaAssinatura(assinaturaId)
        .then((lista) => lista.filter((c) => c.status === 'OVERDUE' && c.id !== pagamento?.id && DATA.test(c.dueDate)))
        .catch(() => [])
    : []

  return comoOperacaoGeral(() =>
    db.transaction(async (tx) => {
      const novo = await tx
        .insert(eventosAsaas)
        .values({ id: evento.id as string, evento: tipo })
        .onConflictDoNothing()
        .returning({ id: eventosAsaas.id })
      if (novo.length === 0) return 'já tratado'

      const [atual] = await tx
        .select()
        .from(assinaturas)
        .where(eq(assinaturas.asaasAssinaturaId, assinaturaId))
        .limit(1)
        .for('update')
      if (!atual) return 'assinatura desconhecida'

      const vencimento = pagamento?.dueDate && DATA.test(pagamento.dueDate) ? pagamento.dueDate : null
      const link = pagamento?.invoiceUrl?.startsWith('https://') ? pagamento.invoiceUrl : null
      const agora = new Date()
      const mudar = (valores: Partial<typeof assinaturas.$inferInsert>) =>
        tx
          .update(assinaturas)
          .set({ ...valores, atualizadoEm: agora })
          .where(eq(assinaturas.negocioId, atual.negocioId))

      if (atual.situacao === 'cancelada' && !tipo.startsWith('SUBSCRIPTION_')) return 'assinatura cancelada'

      switch (tipo) {
        case 'PAYMENT_CREATED':
        case 'PAYMENT_UPDATED':
          // Com pagamento atrasado, o link e o vencimento da tela ficam os da cobrança vencida
          if (atual.situacao === 'atrasada' && pagamento?.status === 'PENDING') return 'cobrança em aberto'
          if (pagamento?.status === 'PENDING' || pagamento?.status === 'OVERDUE') {
            await mudar({ linkPagamento: link, proximoVencimento: vencimento ?? atual.proximoVencimento })
          }
          return 'cobrança em aberto'
        case 'PAYMENT_CONFIRMED':
        case 'PAYMENT_RECEIVED': {
          const ate = vencimento ? maisUmMes(vencimento) : atual.pagoAte
          const pagoAte = ate && atual.pagoAte && atual.pagoAte > ate ? atual.pagoAte : ate
          const maisAntiga = [...outrasVencidas].sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0]
          if (maisAntiga) {
            // Ainda há mensalidade vencida: o atraso passa a contar dela
            await mudar({
              situacao: 'atrasada',
              pagoAte,
              proximoVencimento: maisAntiga.dueDate,
              linkPagamento: maisAntiga.invoiceUrl?.startsWith('https://') ? maisAntiga.invoiceUrl : atual.linkPagamento,
              atrasadaDesde: maisAntiga.dueDate,
            })
            return 'pagamento recebido, ainda com cobrança vencida'
          }
          // Tudo pago: acaba o atraso e, com ele, a suspensão (lib/negocio/suspensao.ts)
          await mudar({ situacao: 'ativa', pagoAte, proximoVencimento: pagoAte, linkPagamento: null, atrasadaDesde: null })
          return 'pagamento recebido'
        }
        case 'PAYMENT_OVERDUE':
          // O atraso conta do vencimento da cobrança mais antiga ainda em aberto (o aviso
          // de uma cobrança mais nova não adia a contagem)
          await mudar({
            situacao: 'atrasada',
            linkPagamento: link ?? atual.linkPagamento,
            atrasadaDesde: atual.atrasadaDesde ?? vencimento ?? hojeBr(),
          })
          return 'cobrança vencida'
        case 'PAYMENT_REFUNDED':
        case 'PAYMENT_CHARGEBACK_REQUESTED':
          await mudar({ situacao: 'atrasada', atrasadaDesde: atual.atrasadaDesde ?? hojeBr() })
          return 'pagamento devolvido'
        case 'SUBSCRIPTION_DELETED':
        case 'SUBSCRIPTION_INACTIVATED':
          await mudar({ situacao: 'cancelada', linkPagamento: null })
          return 'assinatura cancelada'
        default:
          return 'aviso sem efeito'
      }
    })
  )
}
