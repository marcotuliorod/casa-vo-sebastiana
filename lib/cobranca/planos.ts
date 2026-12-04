// Planos do sistema (estudo aprovado em 03/12/2026). Valores mensais.

export type Plano = 'solo' | 'espaco' | 'fundador'

export const PLANOS: Record<Plano, { nome: string; valorCentavos: number; descricao: string }> = {
  solo: { nome: 'Solo', valorCentavos: 4990, descricao: 'Para quem atende sozinho.' },
  espaco: { nome: 'Espaço', valorCentavos: 9990, descricao: 'Para espaços com mais de uma pessoa atendendo.' },
  fundador: {
    nome: 'Fundador',
    valorCentavos: 2990,
    descricao: 'Preço especial para os primeiros negócios, enquanto a assinatura estiver em dia.',
  },
}

export function planoValido(valor: string): valor is Plano {
  return Object.hasOwn(PLANOS, valor)
}

export function reais(centavos: number): string {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
}
