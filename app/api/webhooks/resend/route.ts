// Webhook do Resend (evento email.received): repassa o que chega no e-mail de contato
// da Casa para o "e-mail para repasse" do painel (/admin/negocio), e o que chega no
// contato LGPD da Calmarca (EMAIL_LGPD) para o e-mail da Calmarca (EMAIL_CALMARCA).
// Ver lib/email/repasse.ts e docs/operacao.md ("E-mail de contato").

import { NextRequest, NextResponse } from 'next/server'
import { getInfoCasa } from '@/lib/queries/casa'
import { emailConfigurado, enviarEmail, TIMEOUT_RESEND_MS } from '@/lib/email/cliente'
import { destinoDoRepasse, enderecoDe, montarRepasse, type EmailRecebido } from '@/lib/email/repasse'
import { assinaturaResendValida } from '@/lib/email/assinatura-webhook'
import { EMAIL_CALMARCA, EMAIL_LGPD, REMETENTE_CALMARCA } from '@/lib/termos/versao'

export const dynamic = 'force-dynamic'

// O Resend repete o aviso se a resposta demorar ou falhar: não repassar duas vezes.
const jaRepassados = new Set<string>()
const MAX_LEMBRADOS = 500

async function buscarRecebido(id: string): Promise<EmailRecebido | null> {
  const res = await fetch(`https://api.resend.com/emails/receiving/${encodeURIComponent(id)}`, {
    signal: AbortSignal.timeout(TIMEOUT_RESEND_MS),
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}` },
  })
  if (res.status === 404 || res.status === 422) return null
  if (!res.ok) throw new Error(`Resend respondeu HTTP ${res.status}`)
  return (await res.json()) as EmailRecebido
}

let avisouSemSegredo = false

/** Lê o corpo e confere a assinatura do Resend; null quando o aviso não veio dele. */
async function corpoAutentico(req: NextRequest): Promise<string | null> {
  const corpo = await req.text()
  const segredo = process.env.RESEND_WEBHOOK_SECRET?.trim()
  if (!segredo) {
    // Sem o segredo configurado, aceita como antes (o id do e-mail ainda é conferido
    // na API do Resend), mas avisa no log para configurar
    if (!avisouSemSegredo) {
      console.warn('[Repasse] RESEND_WEBHOOK_SECRET não configurado: avisos do Resend sem conferência de assinatura')
      avisouSemSegredo = true
    }
    return corpo
  }
  const valida = assinaturaResendValida(
    corpo,
    {
      id: req.headers.get('svix-id'),
      timestamp: req.headers.get('svix-timestamp'),
      assinatura: req.headers.get('svix-signature'),
    },
    segredo
  )
  return valida ? corpo : null
}

export async function POST(req: NextRequest) {
  const corpo = await corpoAutentico(req)
  if (corpo === null) return NextResponse.json({ erro: 'não autorizado' }, { status: 401 })

  let evento: { type?: string; data?: { email_id?: unknown } } | null = null
  try {
    evento = JSON.parse(corpo)
  } catch {
    evento = null
  }
  const id = evento?.data?.email_id
  if (evento?.type !== 'email.received' || typeof id !== 'string' || !/^[\w-]{1,100}$/.test(id)) {
    return NextResponse.json({ ignorado: 'evento não tratado' })
  }
  if (jaRepassados.has(id)) return NextResponse.json({ ignorado: 'já repassado' })
  if (!emailConfigurado()) return NextResponse.json({ ignorado: 'e-mail não configurado' })

  try {
    const recebido = await buscarRecebido(id)
    if (!recebido) return NextResponse.json({ ignorado: 'mensagem não encontrada' })

    // Primeiro o contato LGPD da Calmarca (fixo no código); senão, o contato da Casa (painel)
    let contato = EMAIL_LGPD
    let remetenteNome = 'Calmarca'
    let remetente: string | undefined = REMETENTE_CALMARCA
    let decisao = destinoDoRepasse(recebido, EMAIL_LGPD, EMAIL_CALMARCA)
    if ('motivo' in decisao) {
      const info = await getInfoCasa()
      decisao = destinoDoRepasse(recebido, info.emailContato, info.emailRepasse)
      contato = info.emailContato ?? ''
      remetenteNome = info.identidade.nome
      remetente = undefined
    }
    if ('motivo' in decisao) {
      console.warn(`[Repasse] Não repassado (${decisao.motivo})`)
      return NextResponse.json({ ignorado: decisao.motivo })
    }

    const repasse = { ...montarRepasse(recebido, contato), remetenteNome }
    const resultado = await enviarEmail([decisao.destino], repasse, {
      responderPara: enderecoDe(recebido.from),
      ...(remetente ? { remetente } : {}),
    })
    if (!resultado.sucesso) throw new Error(resultado.erro)

    if (jaRepassados.size >= MAX_LEMBRADOS) jaRepassados.clear()
    jaRepassados.add(id)
    return NextResponse.json({ repassado: true })
  } catch (erro) {
    // 500 faz o Resend tentar de novo mais tarde
    console.error('[Repasse] Falha:', erro instanceof Error ? erro.message : erro)
    return NextResponse.json({ erro: 'falha no repasse' }, { status: 500 })
  }
}
