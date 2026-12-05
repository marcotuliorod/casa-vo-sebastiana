// Quem pode ligar a agenda separada por profissional: o plano Solo (e o Fundador,
// que é o Solo com preço especial) é para quem atende sozinho; o Espaço inclui o
// recurso. Negócio sem assinatura é cadastrado pela plataforma (ex.: a Casa) e também pode.

import { limitesDoPlano } from '@/lib/cobranca/planos'

export function podeTerAgendaPorProfissional(assinatura: { plano: string } | null): boolean {
  if (!assinatura) return true
  return limitesDoPlano(assinatura.plano).agendaPorProfissional
}
