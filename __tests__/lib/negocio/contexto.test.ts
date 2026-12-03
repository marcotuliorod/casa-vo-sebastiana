// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import { NEGOCIO_CASA_ID, comNegocio, comoOperacaoGeral, negocioAtualId, negocioParaOBanco } from '@/lib/negocio/contexto'

describe('negócio atual', () => {
  afterEach(() => {
    delete process.env.NEGOCIO_PADRAO_ID
  })

  it('sem nada configurado, é a Casa (negócio nº 1)', () => {
    expect(negocioAtualId()).toBe(NEGOCIO_CASA_ID)
  })

  it('NEGOCIO_PADRAO_ID troca o negócio padrão do servidor', () => {
    process.env.NEGOCIO_PADRAO_ID = '11111111-1111-4111-8111-111111111111'
    expect(negocioAtualId()).toBe('11111111-1111-4111-8111-111111111111')
  })

  it('comNegocio vale dentro do trecho, inclusive depois de um await, e só nele', async () => {
    const dentro = await comNegocio('22222222-2222-4222-8222-222222222222', async () => {
      await new Promise((r) => setTimeout(r, 1))
      return negocioAtualId()
    })
    expect(dentro).toBe('22222222-2222-4222-8222-222222222222')
    expect(negocioAtualId()).toBe(NEGOCIO_CASA_ID)
  })

  it('trechos simultâneos de negócios diferentes não se misturam', async () => {
    const ler = (id: string, espera: number) =>
      comNegocio(id, async () => {
        await new Promise((r) => setTimeout(r, espera))
        return negocioAtualId()
      })
    const [a, b] = await Promise.all([
      ler('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 5),
      ler('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 1),
    ])
    expect(a).toBe('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
    expect(b).toBe('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
  })

  it('algo que só roda quando aguardado (como uma consulta) ainda vê o negócio do trecho', async () => {
    const preguicoso: PromiseLike<string> = { then: (ok) => Promise.resolve(ok?.(negocioAtualId())) as never }
    expect(await comNegocio('cccccccc-cccc-4ccc-8ccc-cccccccccccc', () => preguicoso)).toBe(
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    )
  })

  it('a operação geral desliga a barreira do banco só dentro do trecho', async () => {
    expect(negocioParaOBanco()).toBe(NEGOCIO_CASA_ID)
    expect(await comoOperacaoGeral(async () => negocioParaOBanco())).toBeNull()
    expect(negocioParaOBanco()).toBe(NEGOCIO_CASA_ID)
  })
})
