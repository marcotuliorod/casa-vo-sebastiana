import { LIMITES, consumirLimite } from '@/lib/rate-limit'
import { remetenteComNome, remetenteDaCalmarca } from '@/lib/email/cliente'
import { EMAIL_CALMARCA } from '@/lib/termos/versao'
import { COR_CALMARCA } from '@/lib/negocio/cores'
import { NOME_CALMARCA } from '@/lib/negocio/calmarca'
import { podeEntrarNoPainel } from './acesso-login'

// O link do magic link é de uso único. Clientes de e-mail e scanners de segurança
// abrem links (GET) automaticamente e gastariam o token antes do usuário clicar.
// Por isso o e-mail aponta para /auth/confirmar, que só consome o token depois de
// um clique explícito num botão (submit de formulário).

export function montarUrlDeConfirmacao(urlDoAuthJs: string): string {
  const original = new URL(urlDoAuthJs)
  const confirmacao = new URL('/auth/confirmar', original.origin)
  confirmacao.search = original.search
  return confirmacao.toString()
}

function escapeHtml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

interface SendVerificationParams {
  identifier: string
  url: string
  provider: { apiKey?: string; from?: string }
}

export async function enviarLinkDeAcesso({ identifier, url, provider }: SendVerificationParams) {
  // Mais de 5 pedidos por hora para o mesmo e-mail: não envia (sem avisar quem pediu)
  if (!consumirLimite(`login:${identifier.toLowerCase()}`, LIMITES.loginPorEmail)) {
    console.warn('[Login] Limite de links de acesso atingido; pedido ignorado.')
    return
  }
  // Não espera nada daqui em diante: a resposta sai no mesmo tempo para quem tem e para
  // quem não tem acesso (lib/auth/config.ts), sem revelar pelo tempo quais e-mails são
  // donos de negócio. Falha no envio fica no log; quem pediu pode pedir de novo.
  void enviarSeTiverAcesso(identifier, url, provider).catch((erro) =>
    console.error('[Login] Falha ao enviar o link de acesso:', erro instanceof Error ? erro.message : erro)
  )
}

async function enviarSeTiverAcesso(identifier: string, url: string, provider: SendVerificationParams['provider']) {
  if (!(await podeEntrarNoPainel(identifier))) return
  const link = montarUrlDeConfirmacao(url)
  const linkHtml = escapeHtml(link)

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: `Bearer ${provider.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      // O painel serve a todos os negócios: remetente e respostas da Calmarca
      from: remetenteComNome(remetenteDaCalmarca(), NOME_CALMARCA),
      reply_to: EMAIL_CALMARCA,
      to: identifier,
      subject: `Seu link de acesso ao painel da ${NOME_CALMARCA}`,
      html: `<div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px">
  <h2 style="margin:0 0 12px">${NOME_CALMARCA}</h2>
  <p>Clique no botão abaixo para entrar no painel de agendamentos.</p>
  <p style="margin:24px 0"><a href="${linkHtml}" style="background:${COR_CALMARCA};color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;display:inline-block">Continuar</a></p>
  <p style="color:#666;font-size:13px">Se você não pediu este acesso, ignore este e-mail.</p>
</div>`,
      text: `${NOME_CALMARCA}: acesso ao painel de agendamentos\n\nAbra o link para continuar:\n${link}\n\nSe você não pediu este acesso, ignore este e-mail.`,
    }),
  })

  if (!res.ok) {
    console.error('[Login] Resend recusou o link de acesso:', JSON.stringify(await res.json().catch(() => null)))
  } else {
    await res.body?.cancel().catch(() => {})
  }
}
