export const dynamic = 'force-dynamic'

import { listarRecados } from '@/lib/queries/recados'
import { RecadosManager } from './RecadosManager'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'

export const metadata = {
  title: 'Mural de recados',
}

export default async function RecadosPage() {
  const [recados, { termos }] = await Promise.all([listarRecados(), getIdentidade()])

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Mural de recados</h1>
        <p className="text-sm text-gray-500 mt-1">
          Gerencie avisos exibidos na área dos {termos.profissionais}.
        </p>
      </div>

      <RecadosManager recados={recados} />
    </div>
  )
}
