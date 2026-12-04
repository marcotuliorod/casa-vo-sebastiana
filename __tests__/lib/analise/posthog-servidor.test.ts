import { afterEach, describe, expect, it, vi } from 'vitest'
import { configuracaoLeitura, dadosDoPostHog, montarFunil } from '@/lib/analise/posthog-servidor'

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('montarFunil', () => {
  it('põe as etapas na ordem e zera as que faltam', () => {
    expect(montarFunil([['confirmar', 4], ['data', 10], ['outra', 99]]).map((e) => [e.etapa, e.total])).toEqual([
      ['data', 10],
      ['horario', 0],
      ['confirmar', 4],
      ['concluido', 0],
    ])
  })
})

describe('configuracaoLeitura', () => {
  it('sem chave de leitura válida, não consulta nada', async () => {
    vi.stubEnv('POSTHOG_LEITURA_KEY', 'phc_publica')
    expect(configuracaoLeitura()).toBeNull()
    expect(await dadosDoPostHog(28)).toBeNull()
  })

  it('com a chave, consulta o projeto e monta os dados', async () => {
    vi.stubEnv('POSTHOG_LEITURA_KEY', 'phx_Teste123')
    vi.stubEnv('POSTHOG_PROJETO_ID', '383603')
    const respostas = [
      { results: [['data', 10], ['concluido', 4]] },
      { results: [['/', 30], ['/admin', 12]] },
      { results: [[42]] },
    ]
    const fetchFalso = vi.fn(async () => new Response(JSON.stringify(respostas.shift())))
    vi.stubGlobal('fetch', fetchFalso)
    const dados = await dadosDoPostHog(7)
    expect(fetchFalso).toHaveBeenCalledTimes(3)
    const [url, opcoes] = fetchFalso.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://eu.posthog.com/api/projects/383603/query/')
    expect((opcoes.headers as Record<string, string>).Authorization).toBe('Bearer phx_Teste123')
    expect(dados?.funil[0].total).toBe(10)
    expect(dados?.funil[3].total).toBe(4)
    expect(dados?.paginas).toEqual([
      { caminho: '/', visitas: 30 },
      { caminho: '/admin', visitas: 12 },
    ])
    expect(dados?.visitas).toBe(42)
  })
})
