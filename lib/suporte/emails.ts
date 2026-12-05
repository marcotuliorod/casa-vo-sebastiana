// E-mails dos chamados de suporte: confirmação a quem abriu, aviso à plataforma e
// resposta quando o chamado é resolvido. Assinados pelo setor (Suporte Calmarca).

import { escapeHtml, montarEmail } from '@/lib/email/templates'
import type { EmailMontado } from '@/lib/email/cliente'
import { DOMINIO_CALMARCA } from '@/lib/negocio/calmarca'
import { EMAIL_CALMARCA } from '@/lib/termos/versao'
import { PRAZO_RESPOSTA, SETOR_SUPORTE, numeroDoChamado } from './chamados'

/** Remetente dos e-mails do suporte (domínio calmarca.com, verificado no Resend). */
export function remetenteSuporte(): string {
  const configurado = process.env.EMAIL_FROM_SUPORTE?.trim()
  return `${SETOR_SUPORTE} <${configurado || `suporte@${DOMINIO_CALMARCA}`}>`
}

/** Respostas aos e-mails do suporte vão para o contato oficial da Calmarca. */
export const RESPONDER_SUPORTE = EMAIL_CALMARCA

function saudacao(nome: string | null): string {
  const primeiro = nome?.trim().split(/\s+/)[0]
  return primeiro ? `Olá, ${primeiro}!` : 'Olá!'
}

/** Confirmação a quem abriu. Sem nome e descrição (páginas públicas), não repete nada do que foi digitado. */
export function emailChamadoRecebido(info: { numero: number; nome: string | null; descricao: string | null }): EmailMontado {
  const numero = numeroDoChamado(info.numero)
  const descricao = info.descricao
  return montarEmail({
    assunto: `Recebemos seu chamado ${numero}`,
    saudacao: saudacao(info.nome),
    paragrafos: [
      `Recebemos o problema que você relatou. Seu chamado é o ${numero}.`,
      `Vamos responder por e-mail em ${PRAZO_RESPOSTA}. Se quiser acrescentar algo, é só responder a este e-mail.`,
    ],
    detalhes: descricao ? [['O que você contou', descricao.length > 300 ? `${descricao.slice(0, 300)}…` : descricao]] : [],
    assinatura: SETOR_SUPORTE,
  })
}

export function emailChamadoResolvido(info: { numero: number; nome: string | null; resposta: string }): EmailMontado {
  const numero = numeroDoChamado(info.numero)
  return montarEmail({
    assunto: `Chamado ${numero} resolvido`,
    saudacao: saudacao(info.nome),
    paragrafos: [`Seu chamado ${numero} foi resolvido. Veja a resposta abaixo.`],
    observacoes: [info.resposta, 'Se o problema continuar, é só responder a esta mensagem.'],
    assinatura: SETOR_SUPORTE,
  })
}

export function emailChamadoParaPlataforma(info: {
  numero: number
  origem: 'painel' | 'pagina'
  negocio: string | null
  nome: string | null
  email: string | null
  descricao: string
  pagina: string | null
  navegador: string | null
  temPrint: boolean
  link: string
}): EmailMontado {
  const numero = numeroDoChamado(info.numero)
  const linhas: [string, string][] = [
    ['Origem', info.origem === 'painel' ? 'Painel (dono do negócio)' : 'Página pública (cliente ou visitante)'],
    ['Negócio', info.negocio ?? 'Calmarca'],
    ['Nome', info.nome ?? 'não informado'],
    ['E-mail', info.email ?? 'não informado'],
    ['Página', info.pagina ?? 'não informada'],
    ['Navegador', info.navegador ?? 'não informado'],
    ['Imagem da tela', info.temPrint ? 'disponível no painel' : 'não enviada'],
  ]
  return {
    assunto: `Chamado ${numero}: ${info.descricao.replace(/\s+/g, ' ').slice(0, 60)}`,
    texto: [`Chamado ${numero} aberto.`, '', ...linhas.map(([r, v]) => `${r}: ${v}`), '', info.descricao, '', `Abrir: ${info.link}`].join('\n'),
    html: `<p><strong>Chamado ${escapeHtml(numero)} aberto.</strong></p><table>${linhas
      .map(([r, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#6b7280">${escapeHtml(r)}</td><td>${escapeHtml(v)}</td></tr>`)
      .join('')}</table><p style="white-space:pre-line;border-left:3px solid #d1e0db;padding-left:12px">${escapeHtml(info.descricao)}</p><p><a href="${escapeHtml(info.link)}">Abrir o chamado no painel</a></p>`,
    remetenteNome: SETOR_SUPORTE,
  }
}
