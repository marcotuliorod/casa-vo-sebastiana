'use client'

// Registra uma etapa da marcação de horário (funil), sem nenhum dado da pessoa.
import { useEffect } from 'react'
import { registrarEvento } from './fila'

export type Etapa = 'data' | 'horario' | 'confirmar' | 'concluido'

export function EtapaAgenda({ etapa }: { etapa: Etapa }) {
  useEffect(() => {
    // Sem chave ou no negócio padrão o PostHog não é carregado e nada sai daqui
    registrarEvento('agenda_etapa', { etapa })
  }, [etapa])
  return null
}
