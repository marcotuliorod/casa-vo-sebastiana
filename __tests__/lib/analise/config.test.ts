import { describe, expect, it } from 'vitest'
import {
  areaDaAnalise,
  chaveValida,
  limparEndereco,
  limparEvento,
  opcoesDoPostHog,
  POSTHOG_HOSTS,
  regiaoDoPostHog,
} from '@/lib/analise/config'

const PADRAO = '00000000-0000-4000-8000-000000000001'

describe('areaDaAnalise', () => {
  it('páginas sem negócio são da Calmarca', () => {
    expect(areaDaAnalise(null, PADRAO)).toBe('calmarca')
  })
  it('o negócio padrão (Casa) fica sem estatísticas', () => {
    expect(areaDaAnalise(PADRAO, PADRAO)).toBe('desligada')
  })
  it('os demais negócios usam o modo das páginas de agendamento', () => {
    expect(areaDaAnalise('outro', PADRAO)).toBe('negocio')
  })
})

describe('chaveValida e região', () => {
  it('aceita só chaves phc_', () => {
    expect(chaveValida(' phc_Abc123 ')).toBe('phc_Abc123')
    expect(chaveValida('phx_segredo')).toBeNull()
    expect(chaveValida('')).toBeNull()
    expect(chaveValida(undefined)).toBeNull()
  })
  it('Europa é o padrão', () => {
    expect(regiaoDoPostHog(undefined)).toBe('eu')
    expect(regiaoDoPostHog('US')).toBe('us')
    expect(regiaoDoPostHog('br')).toBe('eu')
  })
})

describe('limparEndereco', () => {
  it('tira busca, fragmento e tokens de links de agendamento', () => {
    const token = 'a3f9c2e1b7d4a3f9c2e1b7d4a3f9c2e1b7d4a3f9c2e1b7d4'
    expect(limparEndereco(`https://calmarca.com/espaco-respiro/agendamento/${token}?novo=1#topo`)).toBe(
      'https://calmarca.com/espaco-respiro/agendamento/:id',
    )
  })
  it('troca ids do painel e mantém caminhos comuns', () => {
    expect(limparEndereco('https://calmarca.com/admin/clientes/4b1e6c2a-91f0-4d6e-8a5b-2c7d9e0f1a3b')).toBe(
      'https://calmarca.com/admin/clientes/:id',
    )
    expect(limparEndereco('https://calmarca.com/agendar/2026-12-10')).toBe('https://calmarca.com/agendar/2026-12-10')
  })
  it('limpa caminhos soltos e o e-mail na busca', () => {
    expect(limparEndereco('/portal/abcdef1234567890abcdef?email=ana@x.com')).toBe('/portal/:id')
    expect(limparEndereco('')).toBe('')
    expect(limparEndereco(null)).toBeNull()
  })
})

describe('limparEvento', () => {
  it('limpa todas as propriedades de endereço', () => {
    const evento = limparEvento({
      properties: {
        $current_url: 'https://calmarca.com/historico?token=abc123def456ghi789',
        $referrer: 'https://calmarca.com/x/agendamento/abcdef1234567890abcdef',
        etapa: 'data',
      },
      $set_once: { $initial_current_url: 'https://calmarca.com/?email=ana@x.com' },
    })
    expect(evento?.properties).toEqual({
      $current_url: 'https://calmarca.com/historico',
      $referrer: 'https://calmarca.com/x/agendamento/:id',
      etapa: 'data',
    })
    expect(evento?.$set_once).toEqual({ $initial_current_url: 'https://calmarca.com/' })
    expect(limparEvento(null)).toBeNull()
  })
})

describe('opcoesDoPostHog', () => {
  it('páginas dos negócios: sem cookies, sem gravação, sem cliques automáticos', () => {
    const o = opcoesDoPostHog('negocio', 'aceito')
    expect(o.persistence).toBe('memory')
    expect(o.disable_session_recording).toBe(true)
    expect(o.autocapture).toBe(false)
    expect(o.capture_pageview).toBe(false)
    expect(o.capture_heatmaps).toBe(false)
    expect(o.api_host).toBe(POSTHOG_HOSTS.eu)
  })
  it('Calmarca sem aceite: só visitas, nada guardado no navegador', () => {
    for (const escolha of [null, 'recusado'] as const) {
      const o = opcoesDoPostHog('calmarca', escolha)
      expect(o.persistence).toBe('memory')
      expect(o.disable_session_recording).toBe(true)
      expect(o.autocapture).toBe(false)
      expect(o.capture_pageview).toBe(true)
    }
  })
  it('Calmarca com aceite: gravação com todo texto e campo cobertos', () => {
    const o = opcoesDoPostHog('calmarca', 'aceito', 'us')
    expect(o.persistence).toBe('localStorage+cookie')
    expect(o.disable_session_recording).toBe(false)
    expect(o.autocapture).toBe(true)
    expect(o.mask_all_text).toBe(true)
    expect(o.mask_all_element_attributes).toBe(true)
    expect(o.session_recording.maskAllInputs).toBe(true)
    expect(o.session_recording.maskTextSelector).toBe('*')
    expect(o.api_host).toBe(POSTHOG_HOSTS.us)
  })
})
