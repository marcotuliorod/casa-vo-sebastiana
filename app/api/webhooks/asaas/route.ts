// Avisos do Asaas sobre as assinaturas dos negócios (cobrança criada, paga,
// vencida, assinatura cancelada). Ver lib/cobranca/assinatura.ts.
//
// No Asaas: Integrações > Webhooks, endereço <site>/api/webhooks/asaas, com o
// "token de autenticação" igual a ASAAS_WEBHOOK_TOKEN (32 a 255 caracteres).
// O Asaas só considera entregue com resposta 200; outra resposta vira nova tentativa.

import { timingSafeEqual } from 'node:crypto'
import { NextRequest, NextResponse } from 'next/server'
import { tratarEventoAsaas, type EventoAsaas } from '@/lib/cobranca/assinatura'

export const dynamic = 'force-dynamic'

function tokenConfere(recebido: string | null): boolean {
  const esperado = process.env.ASAAS_WEBHOOK_TOKEN ?? ''
  if (esperado.length < 32 || !recebido) return false
  const a = Buffer.from(recebido)
  const b = Buffer.from(esperado)
  return a.length === b.length && timingSafeEqual(a, b)
}

export async function POST(req: NextRequest) {
  if (!tokenConfere(req.headers.get('asaas-access-token'))) {
    return NextResponse.json({ erro: 'não autorizado' }, { status: 401 })
  }
  const evento = (await req.json().catch(() => null)) as EventoAsaas | null
  if (!evento) return NextResponse.json({ ignorado: 'corpo inválido' })

  try {
    const resultado = await tratarEventoAsaas(evento)
    return NextResponse.json({ resultado })
  } catch (erro) {
    // Sem 200 o Asaas tenta de novo mais tarde
    console.error('[Asaas] Falha ao tratar aviso:', erro instanceof Error ? erro.message : erro)
    return NextResponse.json({ erro: 'falha ao tratar' }, { status: 500 })
  }
}
