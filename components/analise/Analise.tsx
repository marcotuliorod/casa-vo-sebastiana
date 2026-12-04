'use client'

// Liga o PostHog conforme a área da página e a escolha no aviso de cookies
// (regras em lib/analise/config.ts). Sem chave, não carrega nada.
import { useEffect, useRef, useSyncExternalStore } from 'react'
import posthog from 'posthog-js'
import { opcoesDoPostHog, type AreaDaAnalise, type Consentimento } from '@/lib/analise/config'
import { assinarConsentimento, gravarConsentimento, lerConsentimento } from './consentimento'
import { AvisoCookies } from './AvisoCookies'
import { liberarFila } from './fila'

type Props = {
  chave: string
  area: Exclude<AreaDaAnalise, 'desligada'>
  /** Endereço do negócio (ex.: "espaco-respiro"), nas páginas dos negócios */
  negocio: string | null
}

// No servidor ainda não se sabe a escolha: o aviso só aparece depois de ler o navegador
const NO_SERVIDOR = () => undefined

export function Analise({ chave, area, negocio }: Props) {
  const lida = useSyncExternalStore<Consentimento | undefined>(assinarConsentimento, lerConsentimento, NO_SERVIDOR)
  // Nas páginas dos negócios não há aviso nem cookies: vale sempre o modo sem aceite
  const consentimento = area === 'calmarca' ? lida : null
  // Última configuração aplicada (área, negócio e escolha)
  const anterior = useRef<{ area: string; negocio: string | null; consentimento: Consentimento } | null>(null)

  useEffect(() => {
    if (consentimento === undefined) return
    const antes = anterior.current
    if (!posthog.__loaded) {
      posthog.init(chave, opcoesDoPostHog(area, consentimento))
      if (negocio) posthog.register({ negocio })
      liberarFila()
    } else if (!antes || antes.area !== area || antes.negocio !== negocio || antes.consentimento !== consentimento) {
      if (antes?.consentimento === 'aceito' && (consentimento !== 'aceito' || area !== 'calmarca')) {
        // Saiu do modo com aceite: para a gravação e apaga o que ficou guardado no navegador
        posthog.stopSessionRecording()
        posthog.reset()
      }
      posthog.set_config(opcoesDoPostHog(area, consentimento))
      if (negocio) posthog.register({ negocio })
      else posthog.unregister('negocio')
      if (area === 'calmarca' && consentimento === 'aceito' && antes?.consentimento !== 'aceito') {
        posthog.startSessionRecording()
      }
    }
    anterior.current = { area, negocio, consentimento }
  }, [chave, area, negocio, consentimento])

  if (area !== 'calmarca' || consentimento !== null) return null
  return <AvisoCookies onEscolher={gravarConsentimento} />
}
