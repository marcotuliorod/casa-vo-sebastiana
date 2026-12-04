// Identidade de cada negócio nas páginas e nos e-mails: nome, forma curta, artigo,
// descrição, segmento, logo. Vem da tabela negocios (migração 0010).
//
// Este arquivo não acessa o banco (é usado também no navegador); a leitura fica em
// lib/negocio/identidade-servidor.ts.

import {
  IMAGEM_COMPARTILHAR_CALMARCA,
  LOGO_HORIZONTAL_CALMARCA,
  LOGO_VERTICAL_CALMARCA,
  NOME_CALMARCA,
} from './calmarca'

export type Genero = 'f' | 'm' | 'n'

/** Como o negócio chama quem atende e quem é atendido, sempre em minúsculas. */
export interface Termos {
  profissional: string
  profissionais: string
  cliente: string
  clientes: string
}

/** Termos de quem não escolheu outros. */
export const TERMOS_PADRAO: Termos = {
  profissional: 'profissional',
  profissionais: 'profissionais',
  cliente: 'cliente',
  clientes: 'clientes',
}

export interface Identidade {
  nome: string
  /** Forma curta no meio das frases ("confirmado pelo Estúdio"); null = o nome. */
  apelido: string | null
  genero: Genero
  descricao: string | null
  segmento: string | null
  tituloSite: string | null
  /** Completa "o pedido mostra que você procura ..."; null quando o agendamento não revela dado sensível. */
  servicoSensivel: string | null
  /** Despedida dos e-mails de agendamento; null = nenhuma. */
  despedida: string | null
  /** Despedida dos e-mails aos profissionais; null = "Bom trabalho!". */
  despedidaProfissional: string | null
  logoHorizontal: string | null
  logoVertical: string | null
  /** Cor principal das páginas e dos e-mails ("#2D69AA"); null = a da Calmarca. */
  corPrincipal: string | null
  /** Ícone da aba e do celular; null = o da Calmarca. */
  icone: string | null
  /** Imagem de compartilhamento enviada ou cadastrada; null = a gerada com logo e nome. */
  imagemCompartilhar: string | null
  /** Descrição da imagem de compartilhamento; null = o nome. */
  imagemCompartilharAlt: string | null
  termos: Termos
}

/**
 * A plataforma (Calmarca): login, endereço de negócio que não existe, ou quando o
 * negócio não pôde ser lido. Logo e imagem de compartilhamento são os da Calmarca.
 */
export const IDENTIDADE_NEUTRA: Identidade = {
  ...identidadeSimples(NOME_CALMARCA),
  tituloSite: 'Calmarca · Agenda online para quem cuida',
  logoHorizontal: LOGO_HORIZONTAL_CALMARCA,
  logoVertical: LOGO_VERTICAL_CALMARCA,
  imagemCompartilhar: IMAGEM_COMPARTILHAR_CALMARCA.url,
  imagemCompartilharAlt: IMAGEM_COMPARTILHAR_CALMARCA.alt,
}

/**
 * A identidade é a da própria Calmarca (página sem negócio). Compara pelo conteúdo,
 * não pela referência: no navegador a identidade chega como cópia.
 */
export function ehDaCalmarca(identidade: Identidade): boolean {
  return identidade.nome === IDENTIDADE_NEUTRA.nome && identidade.logoVertical === IDENTIDADE_NEUTRA.logoVertical
}

/** Identidade mínima, só com o nome. */
export function identidadeSimples(nome: string): Identidade {
  return {
    nome,
    apelido: null,
    genero: 'n',
    descricao: null,
    segmento: null,
    tituloSite: null,
    servicoSensivel: null,
    despedida: null,
    despedidaProfissional: null,
    logoHorizontal: null,
    logoVertical: null,
    corPrincipal: null,
    icone: null,
    imagemCompartilhar: null,
    imagemCompartilharAlt: null,
    termos: TERMOS_PADRAO,
  }
}

const ARTIGOS: Record<Genero, { o: string; em: string; de: string; por: string }> = {
  f: { o: 'a', em: 'na', de: 'da', por: 'pela' },
  m: { o: 'o', em: 'no', de: 'do', por: 'pelo' },
  n: { o: '', em: 'em', de: 'de', por: 'por' },
}

function junto(antes: string, nome: string): string {
  return antes ? `${antes} ${nome}` : nome
}

/**
 * Formas do nome para usar no meio das frases, com o artigo certo:
 * "na Clínica Bem Viver", "pela Clínica", "no Estúdio Luz", "em Ana Souza Terapias".
 */
export function referencias(identidade: Identidade) {
  const a = ARTIGOS[identidade.genero] ?? ARTIGOS.n
  const nome = identidade.nome
  const curto = identidade.apelido?.trim() || nome
  return {
    nome,
    curto,
    oNome: junto(a.o, nome),
    naNome: junto(a.em, nome),
    daNome: junto(a.de, nome),
    pelaNome: junto(a.por, nome),
    oCurto: junto(a.o, curto),
    naCurto: junto(a.em, curto),
    daCurto: junto(a.de, curto),
    pelaCurto: junto(a.por, curto),
  }
}

/** Primeira letra maiúscula (início de frase: "A Clínica Bem Viver alterou..."). */
export function maiuscula(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export function tituloDoSite(identidade: Identidade): string {
  return identidade.tituloSite?.trim() || `${identidade.nome} — Agendamento online`
}

/** Termos com a primeira letra maiúscula, para títulos e menus ("Médiuns", "Clientes"). */
export function termosMaiusculos(termos: Termos): Termos {
  return {
    profissional: maiuscula(termos.profissional),
    profissionais: maiuscula(termos.profissionais),
    cliente: maiuscula(termos.cliente),
    clientes: maiuscula(termos.clientes),
  }
}
