'use client'

// Registra uma etapa da marcação de horário (funil), sem nenhum dado da pessoa.
import { useEffect } from 'react'
import { registrarEvento } from './fila'

export type Etapa = 'data' | 'horario' | 'confirmar' | 'concluido'

export function EtapaAgenda({ etapa, tipo = 'horario' }: { etapa: Etapa; tipo?: 'horario' | 'evento' }) {
  useEffect(() => {
    // Sem chave ou no negócio padrão o PostHog não é carregado e nada sai daqui
    registrarEvento('agenda_etapa', { etapa, tipo })
    if (etapa === 'concluido') {
      // Tira o ?novo do endereço para recarregar a página não contar de novo
      const url = new URL(window.location.href)
      if (url.searchParams.has('novo')) {
        url.searchParams.delete('novo')
        window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
      }
    }
  }, [etapa, tipo])
  return null
}
