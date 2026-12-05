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
import { usoDoPlano, type UsoDoPlano } from '@/lib/negocio/limites'
import { PROFISSIONAL_EXTRA_CENTAVOS, profissionaisExtras, reais } from '@/lib/cobranca/planos'

export async function generateMetadata() {
  return { title: maiuscula((await getIdentidade()).termos.profissionais) }
}

export default async function MediunsPage() {
  const [mediuns, { termos }, ligada, assinatura, enderecoDoNegocio, uso] = await Promise.all([
    listarMediuns(),
    getIdentidade(),
    agendaPorProfissional(),
    negocioAtual().then(assinaturaDoNegocio),
    urlDoNegocio(),
    usoDoPlano(),
  ])
  const limite = limiteParaATela(uso)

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

      {uso ? (
        <p className="text-sm rounded-lg border bg-white px-4 py-3 text-gray-600">{textoDoPlano(uso)}</p>
      ) : null}

      <MediunsManager mediuns={mediuns} enderecoDoNegocio={enderecoDoNegocio} limite={limite} />
    </div>
  )
}

/** Resumo do plano sobre quem atende (só para negócio com assinatura). */
function textoDoPlano(uso: UsoDoPlano): string {
  const { limites, ativas, nomePlano } = uso
  const extra = reais(PROFISSIONAL_EXTRA_CENTAVOS)
  if (!limites.agendaPorProfissional) {
    return `Plano ${nomePlano}: inclui 1 profissional ativa. Para ter mais, é preciso o plano Espaço.`
  }
  const extras = profissionaisExtras(uso.plano, ativas)
  const ativasTexto = `${ativas} ${ativas === 1 ? 'profissional ativa' : 'profissionais ativas'}`
  if (extras > 0) {
    return `Plano ${nomePlano}: ${ativasTexto}, sendo ${limites.profissionaisIncluidas} incluídas e ${extras} ${extras === 1 ? 'extra' : 'extras'} (mais ${reais(extras * PROFISSIONAL_EXTRA_CENTAVOS)} por mês). Cada profissional extra custa ${extra} por mês, até ${limites.profissionaisMax} ativas.`
  }
  return `Plano ${nomePlano}: ${ativasTexto} de ${limites.profissionaisIncluidas} incluídas. Acima disso, cada profissional extra custa ${extra} por mês, até ${limites.profissionaisMax} ativas.`
}

/** O que a tela precisa saber para cadastrar ou reativar mais alguém. */
function limiteParaATela(uso: UsoDoPlano | null): { cheio: string | null; extra: string | null } {
  if (!uso) return { cheio: null, extra: null }
  const { limites, ativas } = uso
  if (ativas >= limites.profissionaisMax) {
    return {
      cheio: limites.agendaPorProfissional
        ? `O plano Espaço chegou a ${limites.profissionaisMax} profissionais ativas, o máximo. Para ter mais, fale com a Calmarca.`
        : `O plano ${uso.nomePlano} inclui 1 profissional ativa. Para cadastrar ou reativar mais alguém, é preciso o plano Espaço. Você também pode desativar quem não atende mais.`,
      extra: null,
    }
  }
  if (ativas >= limites.profissionaisIncluidas) {
    return { cheio: null, extra: reais(PROFISSIONAL_EXTRA_CENTAVOS) }
  }
  return { cheio: null, extra: null }
}
