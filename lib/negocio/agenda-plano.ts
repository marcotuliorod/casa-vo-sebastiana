// Quem pode ligar a agenda separada por profissional: o plano Solo é para quem
// atende sozinho; Espaço e Fundador incluem o recurso. Negócio sem assinatura é
// cadastrado pela plataforma (ex.: a Casa) e também pode.

import type { Plano } from '@/lib/cobranca/planos'

export function podeTerAgendaPorProfissional(assinatura: { plano: string } | null): boolean {
  if (!assinatura) return true
  return (assinatura.plano as Plano) !== 'solo'
}
