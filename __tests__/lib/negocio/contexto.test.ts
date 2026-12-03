// @vitest-environment node
import { afterEach, describe, expect, it } from 'vitest'
import { PgDialect } from 'drizzle-orm/pg-core'
import { clientes } from '@/lib/db/schema'
import {
  NEGOCIO_CASA_ID,
  comNegocio,
  comoOperacaoGeral,
  doNegocio,
  emOperacaoGeral,
  negocioDoTrechoId,
  negocioPadraoId,
} from '@/lib/negocio/contexto'

describe('negócio atual', () => {
  afterEach(() => {
    delete process.env.NEGOCIO_PADRAO_ID
  })

  it('sem nada configurado, o padrão é a Casa (negócio nº 1)', () => {
    expect(negocioPadraoId()).toBe(NEGOCIO_CASA_ID)
  })

  it('NEGOCIO_PADRAO_ID troca o negócio padrão do servidor', () => {
    process.env.NEGOCIO_PADRAO_ID = '11111111-1111-4111-8111-111111111111'
    expect(negocioPadraoId()).toBe('11111111-1111-4111-8111-111111111111')
  })

  it('comNegocio vale dentro do trecho, inclusive depois de um await, e só nele', async () => {
    const dentro = await comNegocio('22222222-2222-4222-8222-222222222222', async () => {
      await new Promise((r) => setTimeout(r, 1))
      return negocioDoTrechoId()
    })
    expect(dentro).toBe('22222222-2222-4222-8222-222222222222')
    expect(negocioDoTrechoId()).toBeUndefined()
  })

  it('trechos simultâneos de negócios diferentes não se misturam', async () => {
    const ler = (id: string, espera: number) =>
      comNegocio(id, async () => {
        await new Promise((r) => setTimeout(r, espera))
        return negocioDoTrechoId()
      })
    const [a, b] = await Promise.all([
      ler('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 5),
      ler('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 1),
    ])
    expect(a).toBe('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa')
    expect(b).toBe('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb')
  })

  it('algo que só roda quando aguardado (como uma consulta) ainda vê o negócio do trecho', async () => {
    const preguicoso: PromiseLike<string | undefined> = {
      then: (ok) => Promise.resolve(ok?.(negocioDoTrechoId())) as never,
    }
    expect(await comNegocio('cccccccc-cccc-4ccc-8ccc-cccccccccccc', () => preguicoso)).toBe(
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
    )
  })

  it('a operação geral vale só dentro do trecho', async () => {
    expect(emOperacaoGeral()).toBe(false)
    expect(await comoOperacaoGeral(async () => emOperacaoGeral())).toBe(true)
    expect(emOperacaoGeral()).toBe(false)
  })

  it('o filtro por negócio usa o negócio que o banco recebeu na consulta', () => {
    const { sql } = new PgDialect().sqlToQuery(doNegocio(clientes))
    expect(sql).toBe(`"clientes"."negocio_id" = nullif(current_setting('app.negocio_id', true), '')::uuid`)
  })
})
