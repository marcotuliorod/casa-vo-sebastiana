// Consultas dos pedidos sobre dados pessoais (lib/pedidos-dados/regras.ts).
// Tudo filtrado pelo negócio atual (e pela barreira do banco).

import { and, asc, desc, eq, sql } from 'drizzle-orm'
import { db } from '@/lib/db'
import { clientes, pedidosDados } from '@/lib/db/schema'
import { doNegocio } from '@/lib/negocio/contexto'
import type { SituacaoPedido, TipoPedido } from '@/lib/pedidos-dados/regras'

export interface PedidoDados {
  id: string
  email: string
  tipo: TipoPedido
  mensagem: string | null
  situacao: SituacaoPedido
  criadoEm: Date
  atendidoEm: Date | null
  atendidoPor: string | null
}

function mapear(linha: typeof pedidosDados.$inferSelect): PedidoDados {
  return {
    id: linha.id,
    email: linha.email,
    tipo: linha.tipo as TipoPedido,
    mensagem: linha.mensagem,
    situacao: linha.situacao as SituacaoPedido,
    criadoEm: linha.criadoEm,
    atendidoEm: linha.atendidoEm,
    atendidoPor: linha.atendidoPor,
  }
}

/** Todos os pedidos do negócio: os abertos primeiro (o mais antigo no topo), depois os atendidos. */
export async function listarPedidosDados(): Promise<PedidoDados[]> {
  const linhas = await db
    .select()
    .from(pedidosDados)
    .where(doNegocio(pedidosDados))
    .orderBy(asc(pedidosDados.situacao), asc(pedidosDados.criadoEm))
  const abertos = linhas.filter((l) => l.situacao === 'aberto')
  const atendidos = linhas.filter((l) => l.situacao !== 'aberto').sort((a, b) => +b.criadoEm - +a.criadoEm)
  return [...abertos, ...atendidos].map(mapear)
}

/** Quantos pedidos estão em aberto (aviso na Visão geral). */
export async function contarPedidosAbertos(): Promise<number> {
  const [linha] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(pedidosDados)
    .where(and(doNegocio(pedidosDados), eq(pedidosDados.situacao, 'aberto')))
  return linha?.total ?? 0
}

/** Pedidos feitos por este e-mail, do mais novo para o mais antigo (página do cliente). */
export async function pedidosDoEmail(email: string): Promise<PedidoDados[]> {
  const linhas = await db
    .select()
    .from(pedidosDados)
    .where(and(doNegocio(pedidosDados), eq(pedidosDados.email, email.trim().toLowerCase())))
    .orderBy(desc(pedidosDados.criadoEm))
  return linhas.map(mapear)
}

export interface DadosDoCliente {
  nome: string
  telefone: string
  email: string | null
  notas: string | null
  criadoEm: Date
  consentimentoEm: Date | null
  whatsappAutorizadoEm: Date | null
}

/** Os cadastros que o negócio tem com este e-mail (pode haver mais de um, com telefones diferentes). */
export async function dadosDoClientePorEmail(email: string): Promise<DadosDoCliente[]> {
  return db
    .select({
      nome: clientes.nome,
      telefone: clientes.telefone,
      email: clientes.email,
      notas: clientes.notas,
      criadoEm: clientes.criadoEm,
      consentimentoEm: clientes.consentimentoEm,
      whatsappAutorizadoEm: clientes.whatsappAutorizadoEm,
    })
    .from(clientes)
    .where(and(doNegocio(clientes), sql`lower(${clientes.email}) = ${email.trim().toLowerCase()}`))
    .orderBy(asc(clientes.criadoEm))
}
