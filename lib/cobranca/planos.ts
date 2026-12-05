// Planos do sistema (estudo aprovado em 03/12/2026; limites aprovados pelo Marco em
// 05/12/2026). Valores mensais.

export type Plano = 'solo' | 'espaco' | 'fundador'

export const PLANOS: Record<Plano, { nome: string; valorCentavos: number; descricao: string }> = {
  solo: { nome: 'Solo', valorCentavos: 4990, descricao: 'Para quem atende sozinho.' },
  espaco: { nome: 'Espaço', valorCentavos: 9990, descricao: 'Para espaços com mais de uma pessoa atendendo.' },
  fundador: {
    nome: 'Fundador',
    valorCentavos: 2990,
    descricao: 'O plano Solo com preço especial para os 30 primeiros negócios, enquanto a assinatura estiver em dia.',
  },
}

export interface Limites {
  /** Profissionais ativas já pagas pela mensalidade */
  profissionaisIncluidas: number
  /** Máximo de profissionais ativas (acima das incluídas, cada uma é extra) */
  profissionaisMax: number
  /** Pessoas com acesso ao painel (as profissionais entram pelo link próprio, sem ocupar acesso) */
  acessosPainel: number
  /** Avisos por WhatsApp por mês, quando o WhatsApp entrar no ar */
  avisosWhatsapp: number
  /** Avisos a mais por profissional extra */
  avisosPorExtra: number
  /** A agenda separada por profissional faz parte do plano */
  agendaPorProfissional: boolean
}

const LIMITES_SOLO: Limites = {
  profissionaisIncluidas: 1,
  profissionaisMax: 1,
  acessosPainel: 2,
  avisosWhatsapp: 300,
  avisosPorExtra: 0,
  agendaPorProfissional: false,
}

export const LIMITES: Record<Plano, Limites> = {
  solo: LIMITES_SOLO,
  espaco: {
    profissionaisIncluidas: 5,
    profissionaisMax: 15,
    acessosPainel: 10,
    avisosWhatsapp: 1000,
    avisosPorExtra: 150,
    agendaPorProfissional: true,
  },
  // Fundador é o Solo com preço especial
  fundador: LIMITES_SOLO,
}

/** Mensalidade de cada profissional ativa acima das incluídas no plano Espaço */
export const PROFISSIONAL_EXTRA_CENTAVOS = 1990

/** Pacote avulso de avisos por WhatsApp, quando a cota do mês acaba */
export const PACOTE_WHATSAPP = { avisos: 500, valorCentavos: 2990 }

export function planoValido(valor: string): valor is Plano {
  return Object.hasOwn(PLANOS, valor)
}

/** Limites do plano; plano desconhecido fica com os do Solo, o menor. */
export function limitesDoPlano(plano: string): Limites {
  return planoValido(plano) ? LIMITES[plano] : LIMITES_SOLO
}

/** Quantas das profissionais ativas são extras (cobradas à parte). */
export function profissionaisExtras(plano: string, ativas: number): number {
  return Math.max(0, ativas - limitesDoPlano(plano).profissionaisIncluidas)
}

/** Mensalidade do plano com as profissionais extras. */
export function valorDaMensalidade(plano: Plano, ativas: number): number {
  return PLANOS[plano].valorCentavos + profissionaisExtras(plano, ativas) * PROFISSIONAL_EXTRA_CENTAVOS
}

export function reais(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
