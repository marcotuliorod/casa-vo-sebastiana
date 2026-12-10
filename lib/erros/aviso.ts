// E-mail de aviso à plataforma quando um erro novo aparece (lib/erros/registro.ts).

import { emailConfigurado, enviarEmail } from '@/lib/email/cliente'
import { escapeHtml } from '@/lib/email/templates'
import { urlDaCalmarca } from '@/lib/negocio/dominios'
import { EMAIL_CALMARCA } from '@/lib/termos/versao'
import type { OrigemErro } from './registro'

const ONDE: Record<OrigemErro, string> = {
  servidor: 'no servidor',
  navegador: 'no navegador de quem usava o site',
  registro: 'nos registros do servidor',
}

/**
 * Quem recebe os avisos da plataforma (erros, chamados, lista de espera): o e-mail oficial da
 * Calmarca. Não usa ADMIN_EMAILS (quem entra no painel) nem ADMIN_EMAIL_NOTIFICACOES (avisos da
 * Casa), para que nenhum aviso da Calmarca caia num e-mail pessoal ou no da Casa.
 */
export function destinatariosDaPlataforma(): string[] {
  return [EMAIL_CALMARCA]
}

export async function avisarErro(info: {
  origem: OrigemErro
  mensagem: string
  pagina: string | null
  contagem: number
  novo: boolean
}): Promise<void> {
  const para = destinatariosDaPlataforma()
  if (para.length === 0 || !emailConfigurado()) return
  const link = `${urlDaCalmarca()}/admin/saude`
  const titulo = info.novo ? 'Erro novo no sistema' : 'Erro voltou a acontecer'
  const linhas: [string, string][] = [
    ['Onde', ONDE[info.origem]],
    ['Página', info.pagina ?? 'não informada'],
    ['Ocorrências até agora', String(info.contagem)],
    ['Mensagem', info.mensagem],
  ]
  const resultado = await enviarEmail(para, {
    assunto: `[Calmarca] ${titulo}: ${info.mensagem.slice(0, 70)}`,
    texto: [
      `${titulo}.`,
      '',
      ...linhas.map(([r, v]) => `${r}: ${v}`),
      '',
      `Detalhes e histórico: ${link}`,
      'Você recebe no máximo um aviso por dia sobre o mesmo erro.',
    ].join('\n'),
    html: `<p><strong>${escapeHtml(titulo)}.</strong></p><table>${linhas
      .map(
        ([r, v]) =>
          `<tr><td style="padding:2px 12px 2px 0;color:#6b7280;vertical-align:top">${escapeHtml(r)}</td><td>${escapeHtml(v)}</td></tr>`
      )
      .join('')}</table><p><a href="${escapeHtml(link)}">Ver detalhes em Saúde do sistema, no painel</a></p><p style="color:#6b7280;font-size:13px">Você recebe no máximo um aviso por dia sobre o mesmo erro.</p>`,
    remetenteNome: 'Monitoramento Calmarca',
  })
  if (!resultado.sucesso) process.stderr.write(`[Erros] Aviso por e-mail recusado: ${resultado.erro}\n`)
}
