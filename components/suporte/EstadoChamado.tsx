import { Badge } from '@/components/ui/badge'
import { ESTADOS_CHAMADO, type EstadoChamado } from '@/lib/suporte/chamados'

const VARIANTE: Record<EstadoChamado, 'warning' | 'secondary' | 'success'> = {
  aberto: 'warning',
  andamento: 'secondary',
  resolvido: 'success',
}

export function SeloEstadoChamado({ estado }: { estado: string }) {
  const e = (estado in ESTADOS_CHAMADO ? estado : 'aberto') as EstadoChamado
  return <Badge variant={VARIANTE[e]}>{ESTADOS_CHAMADO[e]}</Badge>
}
