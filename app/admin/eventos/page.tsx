import { listarEventos } from '@/lib/queries/eventos'
import { getOcorrenciasEvento } from '@/lib/queries/eventos'
import { EventosManager } from './EventosManager'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import type { OcorrenciaEvento, RecorrenciaTipo } from '@/types/database'

export const metadata = { title: 'Eventos' }

export default async function EventosPage() {
  const [eventos, { termos }] = await Promise.all([listarEventos(), getIdentidade()])

  // Carrega ocorrências para todos os eventos em paralelo
  const ocorrenciasPorEvento = await Promise.all(
    eventos.map((e) => getOcorrenciasEvento(e))
  )

  const eventosComOcorrencias: Array<{
    id: string
    titulo: string
    descricao: string | null
    data_inicio: string
    hora_inicio: string
    hora_fim: string
    capacidade: number
    recorrencia: RecorrenciaTipo
    data_fim_recorrencia: string | null
    lembrete_horas: number
    ativo: boolean
    criado_em: string
    atualizado_em: string
    ocorrencias: OcorrenciaEvento[]
  }> = eventos.map((evento, i) => ({
    ...evento,
    ocorrencias: ocorrenciasPorEvento[i],
  }))

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Eventos</h1>
        <p className="text-sm text-gray-500 mt-1">
          Crie e gerencie eventos com inscrições para os {termos.clientes}.
        </p>
      </div>

      <EventosManager eventos={eventosComOcorrencias} />
    </div>
  )
}
