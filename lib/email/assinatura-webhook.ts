// Confere a assinatura dos avisos do Resend (webhooks), que seguem o padrão Svix:
//   cabeçalhos svix-id, svix-timestamp e svix-signature ("v1,<assinatura> v1,<outra>");
//   assinatura = base64(HMAC-SHA256(chave, "<id>.<timestamp>.<corpo>")), em que a chave
//   é o "Signing secret" do webhook no Resend (whsec_<base64>), em RESEND_WEBHOOK_SECRET.
// Sem isso, qualquer pessoa poderia chamar /api/webhooks/resend se passando pelo Resend.

import { createHmac, timingSafeEqual } from 'node:crypto'

/** Aviso com horário mais distante que isso (para trás ou para frente) é recusado: freia reenvio de aviso antigo. */
export const TOLERANCIA_ASSINATURA_S = 5 * 60

export type CabecalhosSvix = {
  id: string | null
  timestamp: string | null
  assinatura: string | null
}

function chaveDoSegredo(segredo: string): Buffer | null {
  const base64 = segredo.startsWith('whsec_') ? segredo.slice('whsec_'.length) : segredo
  const chave = Buffer.from(base64, 'base64')
  return chave.length > 0 ? chave : null
}

/** true quando o aviso veio mesmo do Resend: assinatura válida e horário dentro da tolerância. */
export function assinaturaResendValida(
  corpo: string,
  cabecalhos: CabecalhosSvix,
  segredo: string,
  agoraS = Math.floor(Date.now() / 1000)
): boolean {
  const { id, timestamp, assinatura } = cabecalhos
  if (!id || !timestamp || !assinatura) return false
  if (!/^\d{1,12}$/.test(timestamp)) return false
  if (Math.abs(agoraS - Number(timestamp)) > TOLERANCIA_ASSINATURA_S) return false

  const chave = chaveDoSegredo(segredo)
  if (!chave) return false
  const esperada = createHmac('sha256', chave).update(`${id}.${timestamp}.${corpo}`).digest()

  // Pode vir mais de uma assinatura (troca de segredo): basta uma conferir
  return assinatura.split(' ').some((parte) => {
    const [versao, valor] = parte.split(',')
    if (versao !== 'v1' || !valor) return false
    const recebida = Buffer.from(valor, 'base64')
    return recebida.length === esperada.length && timingSafeEqual(recebida, esperada)
  })
}
