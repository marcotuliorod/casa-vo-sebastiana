import { describe, it, expect } from 'vitest'
import { PRAZO_RESPOSTA_DIAS, pedidoAtrasado, prazoDoPedido } from '@/lib/pedidos-dados/regras'

describe('prazo dos pedidos sobre dados', () => {
  const criado = new Date('2026-12-05T12:00:00Z')

  it('é de 15 dias, como pede a LGPD', () => {
    expect(PRAZO_RESPOSTA_DIAS).toBe(15)
    expect(prazoDoPedido(criado).toISOString()).toBe('2026-12-20T12:00:00.000Z')
  })

  it('só pedido em aberto e com o prazo vencido fica atrasado', () => {
    const depois = new Date('2026-12-21T00:00:00Z')
    expect(pedidoAtrasado({ situacao: 'aberto', criadoEm: criado }, depois)).toBe(true)
    expect(pedidoAtrasado({ situacao: 'atendido', criadoEm: criado }, depois)).toBe(false)
    expect(pedidoAtrasado({ situacao: 'aberto', criadoEm: criado }, new Date('2026-12-19T00:00:00Z'))).toBe(false)
  })
})
