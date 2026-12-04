// Templates dos e-mails. Cada template devolve assunto + texto puro + HTML (com os
// dados escapados). Nome, artigo e despedida vêm do negócio (info.casa.identidade);
// sem ele, vale a Casa de Vó Sebastiana, o negócio padrão.

import { format, parseISO } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import type { EmailMontado } from './cliente'
import type { InfoCasa } from '@/lib/queries/casa'
import { COR_CALMARCA, normalizarCor } from '@/lib/negocio/cores'
import { IDENTIDADE_CASA, maiuscula, referencias, type Identidade } from '@/lib/negocio/identidade'

export function escapeHtml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function dataExtenso(data: string, comAno = true): string {
  const padrao = comAno ? "EEEE, d 'de' MMMM 'de' yyyy" : "EEEE, d 'de' MMMM"
  return format(parseISO(data), padrao, { locale: ptBR })
}

interface PartesEmail {
  assunto: string
  saudacao: string
  paragrafos: string[]
  detalhes?: Array<[rotulo: string, valor: string]>
  /** Parágrafos depois dos detalhes (ex.: orientações da Casa) */
  observacoes?: string[]
  botao?: { texto: string; url: string }
  despedida?: string | null
  /** Nome do negócio, no fim do e-mail */
  assinatura: string
  /** Cor principal do negócio (botão e links); vazio = a da Calmarca */
  cor?: string | null
}

function identidadeDe(casa: InfoCasa | undefined): Identidade {
  return casa?.identidade ?? IDENTIDADE_CASA
}

/** Endereço, mapa e orientações da Casa (tela /admin/casa); o que estiver vazio fica de fora. */
function blocoCasa(
  casa: InfoCasa | undefined,
  { orientacoes = true, politica = false }: { orientacoes?: boolean; politica?: boolean } = {}
): { detalhes: Array<[string, string]>; observacoes: string[] } {
  if (!casa) return { detalhes: [], observacoes: [] }
  const detalhes: Array<[string, string]> = []
  if (casa.endereco) detalhes.push(['Endereço', casa.endereco])
  if (casa.linkMapa) detalhes.push(['Mapa', casa.linkMapa])
  const contato = [casa.emailContato, casa.telefoneContato].filter(Boolean).join(' · ')
  if (contato) detalhes.push(['Contato', contato])
  const observacoes: string[] = []
  if (orientacoes && casa.orientacoes) observacoes.push(casa.orientacoes)
  if (politica && casa.politicaCancelamento) observacoes.push(casa.politicaCancelamento)
  return { detalhes, observacoes }
}

/** Monta texto e HTML a partir das mesmas partes, para os dois saírem iguais. */
export function montarEmail(p: PartesEmail): EmailMontado {
  const corBotao = normalizarCor(p.cor) ?? COR_CALMARCA
  const detalhes = p.detalhes ?? []
  const observacoes = p.observacoes ?? []

  const texto = [
    p.saudacao,
    '',
    ...p.paragrafos.flatMap((par) => [par, '']),
    ...(detalhes.length ? [...detalhes.map(([r, v]) => `${r}: ${v}`), ''] : []),
    ...observacoes.flatMap((par) => [par, '']),
    ...(p.botao ? [`${p.botao.texto}: ${p.botao.url}`, ''] : []),
    ...(p.despedida ? [p.despedida, ''] : []),
    p.assinatura,
  ].join('\n')

  const html = `<div style="font-family:sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1f2937">
  <p style="margin:0 0 16px">${escapeHtml(p.saudacao)}</p>
${p.paragrafos.map((par) => `  <p style="margin:0 0 16px">${escapeHtml(par)}</p>`).join('\n')}
${
  detalhes.length
    ? `  <table style="margin:0 0 16px;border-collapse:collapse">
${detalhes
  .map(
    ([r, v]) =>
      `    <tr><td style="padding:2px 12px 2px 0;color:#6b7280;vertical-align:top">${escapeHtml(r)}</td><td style="padding:2px 0">${
        /^https:\/\/\S+$/.test(v)
          ? `<a href="${escapeHtml(v)}" style="color:${corBotao}">Abrir no mapa</a>`
          : `<strong>${escapeHtml(v)}</strong>`
      }</td></tr>`
  )
  .join('\n')}
  </table>`
    : ''
}
${observacoes.map((par) => `  <p style="margin:0 0 16px;white-space:pre-line">${escapeHtml(par)}</p>`).join('\n')}
${
  p.botao
    ? `  <p style="margin:24px 0"><a href="${escapeHtml(p.botao.url)}" style="background:${corBotao};color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;display:inline-block">${escapeHtml(p.botao.texto)}</a></p>`
    : ''
}
${p.despedida ? `  <p style="margin:0 0 16px">${escapeHtml(p.despedida)}</p>` : ''}
  <p style="margin:24px 0 0;color:#6b7280;font-size:13px">${escapeHtml(p.assinatura)}</p>
</div>`

  // A assinatura é sempre o nome do negócio: é também o nome do remetente
  return { assunto: p.assunto, texto, html, remetenteNome: p.assinatura }
}

// ─── Consulente ───────────────────────────────────────────────

interface InfoAgendamento {
  nomeCliente: string
  dataAgendada: string // 'YYYY-MM-DD'
  horaInicio: string // 'HH:MM'
  horaFim?: string // 'HH:MM'
  tokenPublico: string
  baseUrl: string
  casa?: InfoCasa
}

function horario(info: { horaInicio: string; horaFim?: string }): string {
  return info.horaFim ? `${info.horaInicio} às ${info.horaFim}` : info.horaInicio
}

function linkAgendamento(info: InfoAgendamento): string {
  return `${info.baseUrl}/agendamento/${info.tokenPublico}`
}

export function emailConfirmacao(info: InfoAgendamento): EmailMontado {
  const casa = blocoCasa(info.casa, {})
  const id = identidadeDe(info.casa)
  const r = referencias(id)
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Agendamento recebido — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}!`,
    paragrafos: [
      `Recebemos seu pedido de agendamento ${r.naNome}.`,
      `Ele ainda precisa ser confirmado ${r.pelaCurto}. Você vai receber outro e-mail assim que for confirmado.`,
    ],
    detalhes: [
      ['Data', dataExtenso(info.dataAgendada)],
      ['Horário', horario(info)],
      ...casa.detalhes,
    ],
    observacoes: casa.observacoes,
    botao: { texto: 'Ver ou cancelar agendamento', url: linkAgendamento(info) },
    despedida: id.despedida,
    assinatura: r.nome,
  })
}

export function emailAgendamentoConfirmado(info: InfoAgendamento & { tituloEvento?: string }): EmailMontado {
  const oque = info.tituloEvento ? `Sua inscrição em ${info.tituloEvento}` : 'Seu atendimento'
  const casa = blocoCasa(info.casa, { politica: true })
  const id = identidadeDe(info.casa)
  const r = referencias(id)
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: info.tituloEvento
      ? `Inscrição confirmada: ${info.tituloEvento} — ${r.nome}`
      : `Agendamento confirmado — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}!`,
    paragrafos: [
      `${oque} ${r.naNome} está confirmado.`,
      'Você vai receber um lembrete antes da data.',
    ],
    detalhes: [
      ...(info.tituloEvento ? ([['Evento', info.tituloEvento]] as Array<[string, string]>) : []),
      ['Data', dataExtenso(info.dataAgendada)],
      ['Horário', horario(info)],
      ...casa.detalhes,
    ],
    observacoes: casa.observacoes,
    botao: { texto: 'Ver ou cancelar', url: linkAgendamento(info) },
    despedida: id.despedida,
    assinatura: r.nome,
  })
}

export function emailAgendamentoAlterado(
  info: InfoAgendamento & {
    dataAnterior: string
    horaAnterior: string
    /** A própria pessoa remarcou pela página do agendamento (e não o negócio pelo painel) */
    porCliente?: boolean
  }
): EmailMontado {
  const casa = blocoCasa(info.casa, { orientacoes: false })
  const r = referencias(identidadeDe(info.casa))
  const anterior = `${dataExtenso(info.dataAnterior, false)} às ${info.horaAnterior}`
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: info.porCliente
      ? `Agendamento remarcado — ${r.nome}`
      : `Seu agendamento mudou de data ou horário — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}!`,
    paragrafos: [
      info.porCliente
        ? `Você remarcou seu agendamento, que era em ${anterior}.`
        : `${maiuscula(r.oNome)} alterou seu agendamento, que era em ${anterior}.`,
      'Confira a nova data e o novo horário abaixo. Se não puder comparecer, cancele pelo botão.',
    ],
    detalhes: [
      ['Nova data', dataExtenso(info.dataAgendada)],
      ['Novo horário', horario(info)],
      ...casa.detalhes,
    ],
    observacoes: casa.observacoes,
    botao: { texto: 'Ver ou cancelar agendamento', url: linkAgendamento(info) },
    assinatura: r.nome,
  })
}

export function emailLembrete24h(info: InfoAgendamento): EmailMontado {
  const casa = blocoCasa(info.casa, {})
  const r = referencias(identidadeDe(info.casa))
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Lembrete: seu atendimento é amanhã — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}!`,
    paragrafos: [`Lembrando que seu atendimento ${r.naNome} é amanhã.`],
    detalhes: [
      ['Data', dataExtenso(info.dataAgendada)],
      ['Horário', horario(info)],
      ...casa.detalhes,
    ],
    observacoes: casa.observacoes,
    botao: { texto: 'Ver ou cancelar agendamento', url: linkAgendamento(info) },
    despedida: 'Nos vemos em breve!',
    assinatura: r.nome,
  })
}

export function emailCancelamento(info: InfoAgendamento & { motivo?: string | null }): EmailMontado {
  const r = referencias(identidadeDe(info.casa))
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Agendamento cancelado — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}.`,
    paragrafos: [
      `Seu agendamento ${r.naNome} para ${dataExtenso(info.dataAgendada)} às ${info.horaInicio} foi cancelado.`,
      ...(info.motivo ? [`Motivo: ${info.motivo}`] : []),
      'Quando quiser agendar de novo, estamos aqui.',
    ],
    botao: { texto: 'Fazer novo agendamento', url: `${info.baseUrl}/agendar` },
    assinatura: r.nome,
  })
}

export function emailLinkHistorico(info: { nomeCliente: string; url: string; casa?: InfoCasa }): EmailMontado {
  const r = referencias(identidadeDe(info.casa))
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Seus agendamentos — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}!`,
    paragrafos: [
      'Recebemos um pedido para ver o histórico dos seus agendamentos.',
      'O link abaixo vale por 1 hora. Se não foi você quem pediu, pode ignorar este e-mail.',
    ],
    botao: { texto: 'Ver meus agendamentos', url: info.url },
    assinatura: r.nome,
  })
}

interface InfoEvento {
  nomeCliente: string
  tituloEvento: string
  dataEvento: string // 'YYYY-MM-DD'
  horaInicio: string // 'HH:MM'
  horaFim?: string // 'HH:MM'
  tokenPublico: string
  baseUrl: string
  casa?: InfoCasa
}

function horarioEvento(info: InfoEvento): string {
  return horario(info)
}

export function emailConfirmacaoEvento(info: InfoEvento): EmailMontado {
  const casa = blocoCasa(info.casa, { orientacoes: false })
  const id = identidadeDe(info.casa)
  const r = referencias(id)
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Inscrição recebida: ${info.tituloEvento} — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}!`,
    paragrafos: [
      `Recebemos sua inscrição no evento ${r.daNome}.`,
      `Ela ainda precisa ser confirmada ${r.pelaCurto}. Você vai receber outro e-mail assim que for confirmada.`,
    ],
    detalhes: [
      ['Evento', info.tituloEvento],
      ['Data', dataExtenso(info.dataEvento)],
      ['Horário', horarioEvento(info)],
      ...casa.detalhes,
    ],
    observacoes: casa.observacoes,
    botao: { texto: 'Ver ou cancelar inscrição', url: `${info.baseUrl}/agendamento/${info.tokenPublico}` },
    despedida: id.despedida,
    assinatura: r.nome,
  })
}

export function emailLembreteEvento(info: InfoEvento): EmailMontado {
  const casa = blocoCasa(info.casa, { orientacoes: false })
  const r = referencias(identidadeDe(info.casa))
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Lembrete: ${info.tituloEvento} — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}!`,
    paragrafos: [`Lembrando que você está inscrito no evento ${info.tituloEvento} ${r.naNome}.`],
    detalhes: [
      ['Data', dataExtenso(info.dataEvento)],
      ['Horário', horarioEvento(info)],
      ...casa.detalhes,
    ],
    observacoes: casa.observacoes,
    botao: { texto: 'Ver ou cancelar inscrição', url: `${info.baseUrl}/agendamento/${info.tokenPublico}` },
    despedida: 'Nos vemos em breve!',
    assinatura: r.nome,
  })
}

// ─── Casa (admin) ─────────────────────────────────────────────

interface InfoAvisoAdmin {
  nomeCliente: string
  telefoneCliente: string
  emailCliente?: string | null
  dataAgendada: string // 'YYYY-MM-DD'
  horaInicio: string
  horaFim: string
  tituloEvento?: string
  casa?: InfoCasa
}

function detalhesAdmin(info: InfoAvisoAdmin): Array<[string, string]> {
  return [
    ...(info.tituloEvento ? ([['Evento', info.tituloEvento]] as Array<[string, string]>) : []),
    [maiuscula(identidadeDe(info.casa).termos.cliente), info.nomeCliente],
    ['Telefone', info.telefoneCliente],
    ...(info.emailCliente ? ([['E-mail', info.emailCliente]] as Array<[string, string]>) : []),
    ['Data', dataExtenso(info.dataAgendada, false)],
    ['Horário', `${info.horaInicio} — ${info.horaFim}`],
  ]
}

export function emailNovoAgendamentoAdmin(info: InfoAvisoAdmin): EmailMontado {
  const oque = info.tituloEvento ? 'Nova inscrição em evento' : 'Novo agendamento'
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `${oque}: ${info.nomeCliente} em ${format(parseISO(info.dataAgendada), 'dd/MM')}`,
    saudacao: `${oque} pelo site.`,
    paragrafos: [],
    detalhes: detalhesAdmin(info),
    assinatura: identidadeDe(info.casa).nome,
  })
}

export function emailRemarcacaoAdmin(
  info: InfoAvisoAdmin & { dataAnterior: string; horaAnterior: string }
): EmailMontado {
  const termos = identidadeDe(info.casa).termos
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Remarcação: ${info.nomeCliente} para ${format(parseISO(info.dataAgendada), 'dd/MM')}`,
    saudacao: `Um agendamento foi remarcado pelo ${termos.cliente}.`,
    paragrafos: [`Era em ${dataExtenso(info.dataAnterior, false)} às ${info.horaAnterior}. Os dados abaixo já são os novos.`],
    detalhes: detalhesAdmin(info),
    assinatura: identidadeDe(info.casa).nome,
  })
}

export function emailCancelamentoAdmin(info: InfoAvisoAdmin): EmailMontado {
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Cancelamento: ${info.nomeCliente} em ${format(parseISO(info.dataAgendada), 'dd/MM')}`,
    saudacao: `Um agendamento foi cancelado pelo ${identidadeDe(info.casa).termos.cliente}.`,
    paragrafos: [],
    detalhes: detalhesAdmin(info),
    assinatura: identidadeDe(info.casa).nome,
  })
}

/** Teste do e-mail de contato (botão em /admin/casa): confirma que o endereço recebe mensagens. */
export function emailTesteContato(info: { enviadoPor: string | null | undefined; casa?: InfoCasa }): EmailMontado {
  const r = referencias(identidadeDe(info.casa))
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `E-mail de teste — ${r.nome}`,
    saudacao: 'Olá!',
    paragrafos: [
      `Esta é uma mensagem de teste enviada pelo painel ${r.daCurto}.`,
      `Se você está lendo isto, o e-mail de contato está recebendo mensagens — inclusive os pedidos dos ${identidadeDe(info.casa).termos.clientes} sobre os dados deles (LGPD).`,
      'Não é preciso responder.',
    ],
    detalhes: info.enviadoPor ? [['Enviado por', info.enviadoPor]] : [],
    assinatura: r.nome,
  })
}

// ─── Médium ───────────────────────────────────────────────────

interface InfoAtribuicaoMedium {
  nomeMedium: string
  nomeCliente: string
  dataAgendada: string // 'YYYY-MM-DD'
  horaInicio: string
  horaFim: string
  casa?: InfoCasa
}

export function emailAtribuicaoMedium(info: InfoAtribuicaoMedium): EmailMontado {
  const identidade = identidadeDe(info.casa)
  const r = referencias(identidade)
  return montarEmail({
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Novo atendimento em ${format(parseISO(info.dataAgendada), 'dd/MM')} — ${r.nome}`,
    saudacao: `Olá, ${info.nomeMedium}!`,
    paragrafos: [`Você tem um novo atendimento ${r.naNome}.`],
    detalhes: [
      [maiuscula(identidade.termos.cliente), info.nomeCliente],
      ['Data', dataExtenso(info.dataAgendada, false)],
      ['Horário', `${info.horaInicio} — ${info.horaFim}`],
    ],
    despedida: identidade.termos.profissional === 'médium' ? 'Que a energia guie seu trabalho!' : 'Bom trabalho!',
    assinatura: r.nome,
  })
}
