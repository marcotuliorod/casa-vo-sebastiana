// Cadastro de quem atende (médiuns, na Casa; o termo vem da identidade do negócio)
import { listarMediuns } from '@/lib/queries/mediuns'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { maiuscula } from '@/lib/negocio/identidade'
import { MediunsManager } from './MediunsManager'

export async function generateMetadata() {
  return { title: maiuscula((await getIdentidade()).termos.profissionais) }
}

export default async function MediunsPage() {
  const [mediuns, { termos }] = await Promise.all([listarMediuns(), getIdentidade()])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">{maiuscula(termos.profissionais)}</h1>
        <p className="text-sm text-gray-500 mt-1">
          Cadastre quem atende ({termos.profissionais}) e compartilhe o link de acesso com cada um.
        </p>
      </div>

      <MediunsManager mediuns={mediuns} />
    </div>
  )
}
