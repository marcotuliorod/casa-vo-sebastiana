// Templates dos e-mails. Cada template devolve assunto + texto puro + HTML (com os
// dados escapados). Nome, artigo e despedida vêm do negócio (info.casa.identidade);
// sem ele, vale a identidade da plataforma (Calmarca).

import { format, parseISO } from 'date-fns'
import { formatInTimeZone } from 'date-fns-tz'
import { ptBR } from 'date-fns/locale'
import type { EmailMontado } from './cliente'
import type { InfoCasa } from '@/lib/queries/casa'
import { COR_CALMARCA, normalizarCor } from '@/lib/negocio/cores'
import { IDENTIDADE_NEUTRA, maiuscula, referencias, type Identidade } from '@/lib/negocio/identidade'

export function escapeHtml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function dataExtenso(data: string, comAno = true): string {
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
  /** Link discreto logo abaixo do botão (ex.: adicionar à agenda) */
  linkExtra?: { texto: string; url: string }
  despedida?: string | null
  /** Nome do negócio, no fim do e-mail */
  assinatura: string
  /** Cor principal do negócio (botão e links); vazio = a da Calmarca */
  cor?: string | null
  /** Negócio que envia: define o remetente (a Casa tem o dela) e para onde vão as respostas */
  casa?: InfoCasa
  /** Para onde vão as respostas, no lugar do contato do negócio (ex.: o e-mail do cliente) */
  responderPara?: string | null
}

function identidadeDe(casa: InfoCasa | undefined): Identidade {
  return casa?.identidade ?? IDENTIDADE_NEUTRA
}

/** Endereço, mapa e orientações da Casa (tela /admin/negocio); o que estiver vazio fica de fora. */
function blocoCasa(
  casa: InfoCasa | undefined,
  {
    orientacoes = true,
    politica = false,
    online = false,
  }: { orientacoes?: boolean; politica?: boolean; /** Atendimento online: sem endereço nem mapa */ online?: boolean } = {}
): { detalhes: Array<[string, string]>; observacoes: string[] } {
  if (!casa) return { detalhes: [], observacoes: [] }
  const detalhes: Array<[string, string]> = []
  if (casa.endereco && !online) detalhes.push(['Endereço', casa.endereco])
  if (casa.linkMapa && !online) detalhes.push(['Mapa', casa.linkMapa])
  const contato = [casa.emailContato, casa.telefoneContato].filter(Boolean).join(' · ')
  if (contato) detalhes.push(['Contato', contato])
  const observacoes: string[] = []
  if (orientacoes && casa.orientacoes) observacoes.push(casa.orientacoes)
  if (politica && casa.politicaCancelamento) observacoes.push(casa.politicaCancelamento)
  return { detalhes, observacoes }
}

/** Rótulo do link da sala online nos detalhes do e-mail. */
export const ROTULO_SALA = 'Sala online'

/**
 * Formato do atendimento nos e-mails ao cliente. Online e confirmado: o link da sala
 * (quando há). Online ainda a confirmar: avisa que o link vem com a confirmação.
 */
function detalhesDaSala(
  info: { online?: boolean; linkSala?: string | null },
  confirmado: boolean,
  pelaCurto: string
): Array<[string, string]> {
  if (!info.online) return []
  if (!confirmado) return [['Formato', 'Online (o link da sala chega com a confirmação)']]
  if (info.linkSala) return [['Formato', 'Online'], [ROTULO_SALA, info.linkSala]]
  return [['Formato', `Online (o link da sala será enviado ${pelaCurto})`]]
}

const ROTULOS_DATA = new Set(['Data', 'Nova data'])
const ROTULOS_HORARIO = new Set(['Horário', 'Novo horário'])

/**
 * Separa dos detalhes o que vai no cartão em destaque: data e horário (e o evento, se
 * vier junto), que é o que a pessoa procura no e-mail. O resto fica na tabela.
 */
export function separarDestaque(detalhes: Array<[string, string]>): {
  destaque: Array<[string, string]>
  resto: Array<[string, string]>
} {
  const iData = detalhes.findIndex(([r]) => ROTULOS_DATA.has(r))
  const iHora = detalhes.findIndex(([r]) => ROTULOS_HORARIO.has(r))
  if (iData < 0 || iHora < 0) return { destaque: [], resto: detalhes }
  const indices = new Set([iData, iHora])
  const iEvento = detalhes.findIndex(([r]) => r === 'Evento')
  if (iEvento >= 0) indices.add(iEvento)
  return {
    destaque: detalhes.filter((_, i) => indices.has(i)),
    resto: detalhes.filter((_, i) => !indices.has(i)),
  }
}

/** Texto do link, no HTML, para os detalhes que são endereços (o texto puro mostra o endereço). */
const TEXTO_DO_LINK: Record<string, string> = {
  Mapa: 'Abrir no mapa',
  [ROTULO_SALA]: 'Entrar na sessão',
}

function linhaDetalhe([r, v]: [string, string], cor: string): string {
  return `    <tr><td style="padding:2px 12px 2px 0;color:#4b5563;vertical-align:top">${escapeHtml(r)}</td><td style="padding:2px 0">${
    /^https:\/\/\S+$/.test(v)
      ? `<a href="${escapeHtml(v)}" style="color:${cor}">${escapeHtml(TEXTO_DO_LINK[r] ?? 'Abrir o link')}</a>`
      : `<strong>${escapeHtml(v)}</strong>`
  }</td></tr>`
}

/** Monta texto e HTML a partir das mesmas partes, para os dois saírem iguais. */
export function montarEmail(p: PartesEmail): EmailMontado {
  const corBotao = normalizarCor(p.cor) ?? COR_CALMARCA
  const detalhes = p.detalhes ?? []
  const observacoes = p.observacoes ?? []
  const { destaque, resto } = separarDestaque(detalhes)

  const texto = [
    p.saudacao,
    '',
    ...p.paragrafos.flatMap((par) => [par, '']),
    ...(detalhes.length ? [...detalhes.map(([r, v]) => `${r}: ${v}`), ''] : []),
    ...observacoes.flatMap((par) => [par, '']),
    ...(p.botao ? [`${p.botao.texto}: ${p.botao.url}`, ''] : []),
    ...(p.linkExtra ? [`${p.linkExtra.texto}: ${p.linkExtra.url}`, ''] : []),
    ...(p.despedida ? [p.despedida, ''] : []),
    p.assinatura,
  ].join('\n')

  // Cartão em destaque: a primeira linha (evento ou data) maior, as outras logo abaixo
  const cartaoDestaque = destaque.length
    ? `  <div style="margin:0 0 16px;padding:16px;border:1px solid #d1e0db;border-radius:12px;background:#f3f7f5">
${destaque
  .map(
    ([, v], i) =>
      `    <p style="margin:${i ? '4px' : '0'} 0 0;${i ? 'font-size:16px;color:#1f2937' : `font-family:Georgia,'Times New Roman',serif;font-size:20px;color:${corBotao}`}">${escapeHtml(v)}</p>`
  )
  .join('\n')}
  </div>`
    : ''

  const html = `<div style="font-family:Arial,Helvetica,sans-serif;max-width:520px;margin:0 auto;padding:24px;color:#1f2937;font-size:15px;line-height:1.5">
  <p style="margin:0 0 20px;font-family:Georgia,'Times New Roman',serif;font-size:22px;color:${corBotao}">${escapeHtml(p.assinatura)}</p>
  <p style="margin:0 0 16px">${escapeHtml(p.saudacao)}</p>
${p.paragrafos.map((par) => `  <p style="margin:0 0 16px">${escapeHtml(par)}</p>`).join('\n')}
${cartaoDestaque}
${
  resto.length
    ? `  <table style="margin:0 0 16px;border-collapse:collapse">
${resto.map((d) => linhaDetalhe(d, corBotao)).join('\n')}
  </table>`
    : ''
}
${observacoes.map((par) => `  <p style="margin:0 0 16px;white-space:pre-line">${escapeHtml(par)}</p>`).join('\n')}
${
  p.botao
    ? `  <p style="margin:24px 0 ${p.linkExtra ? '12px' : '24px'}"><a href="${escapeHtml(p.botao.url)}" style="background:${corBotao};color:#fff;padding:12px 24px;border-radius:8px;text-decoration:none;display:inline-block">${escapeHtml(p.botao.texto)}</a></p>`
    : ''
}
${
  p.linkExtra
    ? `  <p style="margin:0 0 24px"><a href="${escapeHtml(p.linkExtra.url)}" style="color:${corBotao};border:1px solid ${corBotao};padding:10px 18px;border-radius:8px;text-decoration:none;display:inline-block">${escapeHtml(p.linkExtra.texto)}</a></p>`
    : ''
}
${p.despedida ? `  <p style="margin:0 0 16px">${escapeHtml(p.despedida)}</p>` : ''}
  <p style="margin:24px 0 0;padding-top:12px;border-top:1px solid #e5e7eb;color:#4b5563;font-size:13px">${escapeHtml(p.assinatura)}</p>
</div>`

  // A assinatura é sempre o nome do negócio: é também o nome do remetente.
  // Respostas vão para o contato do negócio (sem ele, enviarEmail usa o padrão).
  return {
    assunto: p.assunto,
    texto,
    html,
    remetenteNome: p.assinatura,
    doNegocioPadrao: p.casa?.negocioPadrao === true,
    responderPara: p.responderPara || p.casa?.emailContato || null,
  }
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
  /** Atendimento online (lib/agendamento/sala.ts) */
  online?: boolean
  /** Link da sala, só mostrado com o atendimento confirmado */
  linkSala?: string | null
}

function horario(info: { horaInicio: string; horaFim?: string }): string {
  return info.horaFim ? `${info.horaInicio} às ${info.horaFim}` : info.horaInicio
}

function linkAgendamento(info: InfoAgendamento): string {
  return `${info.baseUrl}/agendamento/${info.tokenPublico}`
}

export function emailConfirmacao(info: InfoAgendamento): EmailMontado {
  const casa = blocoCasa(info.casa, { online: info.online })
  const id = identidadeDe(info.casa)
  const r = referencias(id)
  return montarEmail({
    casa: info.casa,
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
      ...detalhesDaSala(info, false, r.pelaCurto),
      ...casa.detalhes,
    ],
    observacoes: casa.observacoes,
    botao: { texto: 'Ver, remarcar ou cancelar', url: linkAgendamento(info) },
    despedida: id.despedida,
    assinatura: r.nome,
  })
}

export function emailAgendamentoConfirmado(info: InfoAgendamento & { tituloEvento?: string }): EmailMontado {
  const oque = info.tituloEvento ? `Sua inscrição em ${info.tituloEvento}` : 'Seu agendamento'
  const casa = blocoCasa(info.casa, { politica: true, online: info.online })
  const id = identidadeDe(info.casa)
  const r = referencias(id)
  return montarEmail({
    casa: info.casa,
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: info.tituloEvento
      ? `Inscrição confirmada: ${info.tituloEvento} — ${r.nome}`
      : `Agendamento confirmado — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}!`,
    paragrafos: [
      `${oque} ${r.naNome} está confirmado.`,
      'Você vai receber um lembrete na véspera.',
    ],
    detalhes: [
      ...(info.tituloEvento ? ([['Evento', info.tituloEvento]] as Array<[string, string]>) : []),
      ['Data', dataExtenso(info.dataAgendada)],
      ['Horário', horario(info)],
      ...detalhesDaSala(info, true, r.pelaCurto),
      ...casa.detalhes,
    ],
    observacoes: casa.observacoes,
    botao: { texto: info.tituloEvento ? 'Ver ou cancelar inscrição' : 'Ver, remarcar ou cancelar', url: linkAgendamento(info) },
    linkExtra: { texto: 'Adicionar à minha agenda', url: `${linkAgendamento(info)}#minha-agenda` },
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
    /** O atendimento continua confirmado (mostra o link da sala, se for online) */
    confirmado?: boolean
  }
): EmailMontado {
  const casa = blocoCasa(info.casa, { orientacoes: false, online: info.online })
  const r = referencias(identidadeDe(info.casa))
  const anterior = `${dataExtenso(info.dataAnterior, false)} às ${info.horaAnterior}`
  return montarEmail({
    casa: info.casa,
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: info.porCliente
      ? `Agendamento remarcado — ${r.nome}`
      : `Seu agendamento mudou de data ou horário — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}!`,
    paragrafos: [
      info.porCliente
        ? `Você remarcou seu agendamento, que era em ${anterior}.`
        : `${maiuscula(r.oNome)} alterou seu agendamento, que era em ${anterior}.`,
      'Confira a nova data e o novo horário abaixo. Se não puder comparecer, remarque ou cancele pelo botão.',
    ],
    detalhes: [
      ['Nova data', dataExtenso(info.dataAgendada)],
      ['Novo horário', horario(info)],
      ...detalhesDaSala(info, info.confirmado === true, r.pelaCurto),
      ...casa.detalhes,
    ],
    observacoes: casa.observacoes,
    botao: { texto: 'Ver, remarcar ou cancelar', url: linkAgendamento(info) },
    assinatura: r.nome,
  })
}

export function emailLembrete24h(info: InfoAgendamento): EmailMontado {
  const casa = blocoCasa(info.casa, { online: info.online })
  const r = referencias(identidadeDe(info.casa))
  return montarEmail({
    casa: info.casa,
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Lembrete: seu atendimento é amanhã — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}!`,
    paragrafos: [`Lembrando que seu atendimento ${r.naNome} é amanhã.`],
    detalhes: [
      ['Data', dataExtenso(info.dataAgendada)],
      ['Horário', horario(info)],
      ...detalhesDaSala(info, true, r.pelaCurto),
      ...casa.detalhes,
    ],
    observacoes: casa.observacoes,
    botao: { texto: 'Ver, remarcar ou cancelar', url: linkAgendamento(info) },
    despedida: info.online ? 'Até a sessão!' : 'Nos vemos em breve!',
    assinatura: r.nome,
  })
}

export function emailCancelamento(info: InfoAgendamento & { motivo?: string | null }): EmailMontado {
  const r = referencias(identidadeDe(info.casa))
  return montarEmail({
    casa: info.casa,
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Agendamento cancelado — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}.`,
    paragrafos: [
      `Seu agendamento ${r.naNome} para ${dataExtenso(info.dataAgendada)}, às ${info.horaInicio}, foi cancelado.`,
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
    casa: info.casa,
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Seus agendamentos — ${r.nome}`,
    saudacao: `Olá, ${info.nomeCliente}!`,
    paragrafos: [
      'Recebemos um pedido para ver o histórico dos seus agendamentos.',
      'Pelo mesmo link, você também vê os dados que temos sobre você e pode pedir que sejam corrigidos ou apagados.',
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
    casa: info.casa,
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
    casa: info.casa,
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
  /** Atendimento online */
  online?: boolean
}

function detalhesAdmin(info: InfoAvisoAdmin): Array<[string, string]> {
  return [
    ...(info.tituloEvento ? ([['Evento', info.tituloEvento]] as Array<[string, string]>) : []),
    [maiuscula(identidadeDe(info.casa).termos.cliente), info.nomeCliente],
    ['Telefone', info.telefoneCliente],
    ...(info.emailCliente ? ([['E-mail', info.emailCliente]] as Array<[string, string]>) : []),
    ['Data', dataExtenso(info.dataAgendada, false)],
    ['Horário', `${info.horaInicio} — ${info.horaFim}`],
    ...(info.online ? ([['Formato', 'Online']] as Array<[string, string]>) : []),
  ]
}

export function emailNovoAgendamentoAdmin(info: InfoAvisoAdmin): EmailMontado {
  const oque = info.tituloEvento ? 'Nova inscrição em evento' : 'Novo agendamento'
  return montarEmail({
    casa: info.casa,
    responderPara: info.emailCliente,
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
    casa: info.casa,
    responderPara: info.emailCliente,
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
    casa: info.casa,
    responderPara: info.emailCliente,
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Cancelamento: ${info.nomeCliente} em ${format(parseISO(info.dataAgendada), 'dd/MM')}`,
    saudacao: `Um agendamento foi cancelado pelo ${identidadeDe(info.casa).termos.cliente}.`,
    paragrafos: [],
    detalhes: detalhesAdmin(info),
    assinatura: identidadeDe(info.casa).nome,
  })
}

/** Aviso ao negócio: um cliente pediu para corrigir ou apagar os próprios dados (lib/pedidos-dados). */
export function emailPedidoDadosAdmin(info: {
  tipo: 'correcao' | 'exclusao'
  emailCliente: string
  mensagem: string | null
  prazo: Date
  urlPainel: string
  casa?: InfoCasa
}): EmailMontado {
  const identidade = identidadeDe(info.casa)
  const oque = info.tipo === 'correcao' ? 'corrigir' : 'apagar'
  // No fuso de Brasília, como no painel e na página do cliente
  const prazo = formatInTimeZone(info.prazo, 'America/Sao_Paulo', "d 'de' MMMM", { locale: ptBR })
  return montarEmail({
    casa: info.casa,
    responderPara: info.emailCliente,
    cor: identidade.corPrincipal,
    assunto: `Pedido para ${oque} dados: ${info.emailCliente}`,
    saudacao: `Chegou pelo site um pedido para ${oque} dados pessoais.`,
    paragrafos: [
      `A lei (LGPD) dá até 15 dias para responder. Responda até ${prazo} e depois marque o pedido como atendido no painel.`,
    ],
    detalhes: [
      ['E-mail de quem pediu', info.emailCliente],
      ...(info.mensagem ? ([['Mensagem', info.mensagem]] as Array<[string, string]>) : []),
    ],
    botao: { texto: 'Ver o pedido no painel', url: info.urlPainel },
    assinatura: identidade.nome,
  })
}

/** Teste do e-mail de contato (botão em /admin/negocio): confirma que o endereço recebe mensagens. */
export function emailTesteContato(info: { enviadoPor: string | null | undefined; casa?: InfoCasa }): EmailMontado {
  const r = referencias(identidadeDe(info.casa))
  return montarEmail({
    casa: info.casa,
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
  /** Atendimento online, com o link da sala (quando há) */
  online?: boolean
  linkSala?: string | null
  /** "Abrir no Google Agenda" já preenchido (lib/agendamento/calendario.ts) */
  linkGoogleAgenda?: string | null
}

export function emailAtribuicaoMedium(info: InfoAtribuicaoMedium): EmailMontado {
  const identidade = identidadeDe(info.casa)
  const r = referencias(identidade)
  const sala: Array<[string, string]> = info.online
    ? [['Formato', 'Online'], ...(info.linkSala ? ([[ROTULO_SALA, info.linkSala]] as Array<[string, string]>) : [])]
    : []
  return montarEmail({
    casa: info.casa,
    cor: identidadeDe(info.casa).corPrincipal,
    assunto: `Novo atendimento em ${format(parseISO(info.dataAgendada), 'dd/MM')} — ${r.nome}`,
    saudacao: `Olá, ${info.nomeMedium}!`,
    paragrafos: [`Você tem um novo atendimento ${r.naNome}.`],
    detalhes: [
      [maiuscula(identidade.termos.cliente), info.nomeCliente],
      ['Data', dataExtenso(info.dataAgendada, false)],
      ['Horário', `${info.horaInicio} — ${info.horaFim}`],
      ...sala,
    ],
    ...(info.linkGoogleAgenda
      ? {
          observacoes: [
            'Se você já recebe os atendimentos na sua agenda pelo link da sua área pessoal, este atendimento aparece lá sozinho e você não precisa deste botão.',
          ],
          botao: { texto: 'Adicionar ao Google Agenda', url: info.linkGoogleAgenda },
        }
      : {}),
    despedida: identidade.despedidaProfissional ?? 'Bom trabalho!',
    assinatura: r.nome,
  })
}
