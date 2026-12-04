// Cliente mínimo da API oficial do WhatsApp (WhatsApp Cloud API, da Meta) para os
// avisos de agendamento. Uma só conta, a da plataforma, envia por todos os negócios;
// o nome de cada negócio vai dentro do texto (lib/whatsapp/modelos.ts).
//
// Desligado enquanto WHATSAPP_TOKEN e WHATSAPP_NUMERO_ID não estiverem no servidor:
// nada é enviado e o formulário não oferece a opção.

export interface MensagemModelo {
  /** Nome do modelo aprovado na Meta (ex.: calmarca_agendamento_confirmado) */
  modelo: string
  /** Valores de {{1}}, {{2}}... na ordem do texto do modelo */
  parametros: string[]
}

export interface ResultadoEnvioWhatsApp {
  sucesso: boolean
  idMensagem?: string
  erro?: string
}

export const TIMEOUT_WHATSAPP_MS = 8000
const VERSAO_API_PADRAO = 'v24.0'
const IDIOMA = 'pt_BR'

export function whatsappConfigurado(): boolean {
  return Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_NUMERO_ID)
}

/** Número no formato da API: só dígitos, com o 55 do Brasil. null se não parecer um celular. */
export function numeroParaWhatsApp(telefone: string | null | undefined): string | null {
  const nums = (telefone ?? '').replace(/\D/g, '')
  const comDdi = nums.length === 10 || nums.length === 11 ? `55${nums}` : nums
  // 55 + DDD + 8 ou 9 dígitos
  return /^55\d{10,11}$/.test(comDdi) ? comDdi : null
}

/**
 * A Meta recusa parâmetro vazio, com quebra de linha, tabulação ou mais de 4 espaços
 * seguidos. Também corta textos longos (nome do cliente digitado no formulário).
 */
export function limparParametro(valor: string): string {
  const limpo = valor.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 200)
  return limpo || '-'
}

/** Envia um modelo aprovado. Nunca lança: aviso por WhatsApp não pode desfazer a ação que o disparou. */
export async function enviarWhatsApp(telefone: string, mensagem: MensagemModelo): Promise<ResultadoEnvioWhatsApp> {
  const token = process.env.WHATSAPP_TOKEN
  const numeroId = process.env.WHATSAPP_NUMERO_ID
  if (!token || !numeroId) return { sucesso: false, erro: 'WhatsApp não configurado' }

  const para = numeroParaWhatsApp(telefone)
  if (!para) return { sucesso: false, erro: 'Telefone inválido para WhatsApp' }

  const versao = process.env.WHATSAPP_VERSAO_API || VERSAO_API_PADRAO
  try {
    const res = await fetch(`https://graph.facebook.com/${versao}/${encodeURIComponent(numeroId)}/messages`, {
      method: 'POST',
      signal: AbortSignal.timeout(TIMEOUT_WHATSAPP_MS),
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: para,
        type: 'template',
        template: {
          name: mensagem.modelo,
          language: { code: IDIOMA },
          components: [
            {
              type: 'body',
              parameters: mensagem.parametros.map((texto) => ({ type: 'text', text: limparParametro(texto) })),
            },
          ],
        },
      }),
    })
    const corpo = (await res.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>
      error?: { message?: string; code?: number }
    }
    if (!res.ok) {
      const detalhe = corpo.error ? `${corpo.error.code ?? ''} ${corpo.error.message ?? ''}`.trim() : ''
      return { sucesso: false, erro: `HTTP ${res.status}${detalhe ? `: ${detalhe}` : ''}` }
    }
    return { sucesso: true, idMensagem: corpo.messages?.[0]?.id }
  } catch (erro) {
    return { sucesso: false, erro: erro instanceof Error ? erro.message : String(erro) }
  }
}
