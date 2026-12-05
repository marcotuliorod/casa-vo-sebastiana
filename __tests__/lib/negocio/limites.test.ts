// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

const estado = vi.hoisted(() => ({
  assinatura: null as null | Record<string, unknown>,
  ativas: 0,
  atualizarValor: vi.fn(async () => {}),
  updateSet: vi.fn(),
  trava: vi.fn(async () => []),
  falhaUpdate: null as Error | null,
}))

vi.mock('@/lib/negocio/atual', () => ({ negocioAtual: vi.fn(async () => 'n1') }))
vi.mock('@/lib/cobranca/assinatura', () => ({ assinaturaDoNegocio: vi.fn(async () => estado.assinatura) }))
vi.mock('@/lib/cobranca/asaas', async (original) => ({
  ...(await original<typeof import('@/lib/cobranca/asaas')>()),
  atualizarValorAssinatura: estado.atualizarValor,
}))
vi.mock('@/lib/negocio/contexto', () => ({
  comoOperacaoGeral: (fn: () => unknown) => Promise.resolve(fn()),
  doNegocio: vi.fn(),
}))
vi.mock('@/lib/db', () => ({
  db: {
    transaction: async (cb: (tx: unknown) => unknown) => cb({ execute: estado.trava }),
    select: () => ({ from: () => ({ where: async () => [{ value: estado.ativas }] }) }),
    update: () => ({
      set: (v: unknown) => {
        estado.updateSet(v)
        return {
          where: async () => {
            if (estado.falhaUpdate) throw estado.falhaUpdate
            return []
          },
        }
      },
    }),
  },
}))

import { erroMaisUmaProfissional, mudarProfissionaisAtivas } from '@/lib/negocio/limites'

function assinatura(plano: string, valorCentavos: number) {
  return { negocioId: 'n1', plano, valorCentavos, situacao: 'ativa', asaasAssinaturaId: 'sub_1' }
}

beforeEach(() => {
  vi.clearAllMocks()
  estado.assinatura = null
  estado.ativas = 0
  estado.falhaUpdate = null
})

describe('erroMaisUmaProfissional', () => {
  it('Solo e Fundador param em 1 profissional ativa', () => {
    expect(erroMaisUmaProfissional('solo', 1, false)).toBeNull()
    expect(erroMaisUmaProfissional('solo', 2, true)).toMatch(/plano Solo tem 1 vaga/)
    expect(erroMaisUmaProfissional('fundador', 2, true)).toMatch(/plano Fundador tem 1 vaga/)
  })

  it('Espaço pede confirmação a partir da 6ª e para na 15ª', () => {
    expect(erroMaisUmaProfissional('espaco', 5, false)).toBeNull()
    expect(erroMaisUmaProfissional('espaco', 6, false)).toMatch(/Confirme o acréscimo/)
    expect(erroMaisUmaProfissional('espaco', 6, true)).toBeNull()
    expect(erroMaisUmaProfissional('espaco', 15, true)).toBeNull()
    expect(erroMaisUmaProfissional('espaco', 16, true)).toMatch(/vai até 15/)
  })
})

describe('mudarProfissionaisAtivas', () => {
  it('sem assinatura não há limite nem cobrança', async () => {
    const mudanca = vi.fn(async () => {})
    expect(await mudarProfissionaisAtivas(1, mudanca)).toEqual({})
    expect(mudanca).toHaveBeenCalled()
    expect(estado.atualizarValor).not.toHaveBeenCalled()
  })

  it('a 6ª profissional do Espaço sobe a mensalidade antes de cadastrar', async () => {
    estado.assinatura = assinatura('espaco', 9990)
    estado.ativas = 5
    const mudanca = vi.fn(async () => {})
    expect(await mudarProfissionaisAtivas(1, mudanca, true)).toEqual({})
    expect(estado.atualizarValor).toHaveBeenCalledWith('sub_1', 11980)
    expect(estado.updateSet).toHaveBeenCalledWith(expect.objectContaining({ valorCentavos: 11980 }))
    expect(mudanca).toHaveBeenCalled()
  })

  it('sem confirmação, a extra não entra e nada é cobrado', async () => {
    estado.assinatura = assinatura('espaco', 9990)
    estado.ativas = 5
    const mudanca = vi.fn(async () => {})
    const r = await mudarProfissionaisAtivas(1, mudanca)
    expect(r.erro).toMatch(/Confirme/)
    expect(mudanca).not.toHaveBeenCalled()
    expect(estado.atualizarValor).not.toHaveBeenCalled()
  })

  it('desativar uma extra baixa a mensalidade depois da mudança', async () => {
    estado.assinatura = assinatura('espaco', 11980)
    estado.ativas = 6
    const ordem: string[] = []
    estado.atualizarValor.mockImplementationOnce(async () => {
      ordem.push('asaas')
    })
    expect(await mudarProfissionaisAtivas(-1, async () => void ordem.push('mudanca'))).toEqual({})
    expect(estado.atualizarValor).toHaveBeenCalledWith('sub_1', 9990)
    expect(ordem).toEqual(['mudanca', 'asaas'])
  })

  it('com o Asaas fora do ar, desativar ainda funciona e o caso fica registrado', async () => {
    estado.assinatura = assinatura('espaco', 11980)
    estado.ativas = 6
    estado.atualizarValor.mockRejectedValueOnce(new Error('fora do ar'))
    const erro = vi.spyOn(console, 'error').mockImplementation(() => {})
    const mudanca = vi.fn(async () => {})
    expect(await mudarProfissionaisAtivas(-1, mudanca)).toEqual({})
    expect(mudanca).toHaveBeenCalled()
    expect(erro).toHaveBeenCalledWith(expect.stringMatching(/^\[Limites\].*conferir à mão/), 'fora do ar')
  })

  it('usa a trava por negócio', async () => {
    estado.assinatura = assinatura('espaco', 9990)
    await mudarProfissionaisAtivas(1, async () => {})
    expect(estado.trava).toHaveBeenCalled()
  })

  it('muda só pela diferença de vagas extras, mantendo um valor combinado à parte', async () => {
    estado.assinatura = assinatura('espaco', 8000)
    estado.ativas = 5
    await mudarProfissionaisAtivas(1, async () => {}, true)
    expect(estado.atualizarValor).toHaveBeenCalledWith('sub_1', 9990)
  })

  it('no Solo, mudar quem está ativo nunca mexe na mensalidade', async () => {
    estado.assinatura = assinatura('solo', 3990)
    estado.ativas = 1
    await mudarProfissionaisAtivas(-1, async () => {})
    estado.ativas = 0
    await mudarProfissionaisAtivas(1, async () => {})
    expect(estado.atualizarValor).not.toHaveBeenCalled()
  })

  it('se o banco falhar depois do Asaas, o Asaas volta ao valor de antes', async () => {
    estado.assinatura = assinatura('espaco', 9990)
    estado.ativas = 5
    estado.falhaUpdate = new Error('banco fora')
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const mudanca = vi.fn(async () => {})
    const r = await mudarProfissionaisAtivas(1, mudanca, true)
    expect(r.erro).toMatch(/Não foi possível ajustar a mensalidade/)
    expect(mudanca).not.toHaveBeenCalled()
    expect(estado.atualizarValor).toHaveBeenNthCalledWith(1, 'sub_1', 11980)
    expect(estado.atualizarValor).toHaveBeenNthCalledWith(2, 'sub_1', 9990)
  })

  it('dentro das incluídas não fala com o Asaas', async () => {
    estado.assinatura = assinatura('espaco', 9990)
    estado.ativas = 2
    expect(await mudarProfissionaisAtivas(1, async () => {})).toEqual({})
    expect(estado.atualizarValor).not.toHaveBeenCalled()
  })

  it('falha no Asaas impede a mudança', async () => {
    estado.assinatura = assinatura('espaco', 9990)
    estado.ativas = 5
    estado.atualizarValor.mockRejectedValueOnce(new Error('fora do ar'))
    vi.spyOn(console, 'error').mockImplementation(() => {})
    const mudanca = vi.fn(async () => {})
    const r = await mudarProfissionaisAtivas(1, mudanca, true)
    expect(r.erro).toMatch(/Não foi possível ajustar a mensalidade/)
    expect(mudanca).not.toHaveBeenCalled()
  })

  it('se a mudança falhar, a mensalidade volta ao valor de antes', async () => {
    estado.assinatura = assinatura('espaco', 9990)
    estado.ativas = 5
    await expect(
      mudarProfissionaisAtivas(1, async () => {
        throw new Error('banco')
      }, true)
    ).rejects.toThrow('banco')
    expect(estado.atualizarValor).toHaveBeenNthCalledWith(1, 'sub_1', 11980)
    expect(estado.atualizarValor).toHaveBeenNthCalledWith(2, 'sub_1', 9990)
  })

  it('assinatura cancelada não cobra nem pede confirmação, mas o máximo continua', async () => {
    estado.assinatura = { ...assinatura('espaco', 9990), situacao: 'cancelada' }
    estado.ativas = 5
    expect(await mudarProfissionaisAtivas(1, async () => {})).toEqual({})
    expect(estado.atualizarValor).not.toHaveBeenCalled()
    estado.ativas = 15
    expect((await mudarProfissionaisAtivas(1, async () => {})).erro).toMatch(/vai até 15/)
  })
})
