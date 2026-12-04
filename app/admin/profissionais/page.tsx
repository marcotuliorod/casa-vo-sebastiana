// Cadastro de quem atende (médiuns, na Casa; o termo vem da identidade do negócio)
import { listarMediuns } from '@/lib/queries/mediuns'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { maiuscula } from '@/lib/negocio/identidade'
import { MediunsManager } from './MediunsManager'
import { ChaveAgenda } from './ChaveAgenda'
import { agendaPorProfissional } from '@/lib/negocio/agenda'
import { podeTerAgendaPorProfissional } from '@/lib/negocio/agenda-plano'
import { negocioAtual, urlDoNegocio } from '@/lib/negocio/atual'
import { assinaturaDoNegocio } from '@/lib/cobranca/assinatura'

export async function generateMetadata() {
  return { title: maiuscula((await getIdentidade()).termos.profissionais) }
}

export default async function MediunsPage() {
  const [mediuns, { termos }, ligada, assinatura, enderecoDoNegocio] = await Promise.all([
    listarMediuns(),
    getIdentidade(),
    agendaPorProfissional(),
    negocioAtual().then(assinaturaDoNegocio),
    urlDoNegocio(),
  ])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">{maiuscula(termos.profissionais)}</h1>
        <p className="text-sm text-gray-500 mt-1">
          Cadastre quem atende ({termos.profissionais}) e compartilhe o link de acesso com cada um.
        </p>
      </div>

      <ChaveAgenda
        ligada={ligada}
        permitida={podeTerAgendaPorProfissional(assinatura)}
        termoProfissional={termos.profissional}
        termoProfissionais={termos.profissionais}
      />

      <MediunsManager mediuns={mediuns} enderecoDoNegocio={enderecoDoNegocio} />
    </div>
  )
}
