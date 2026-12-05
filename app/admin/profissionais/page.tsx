// Cadastro de quem atende (médiuns, na Casa; o termo vem da identidade do negócio)
import { listarMediuns } from '@/lib/queries/mediuns'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { maiuscula } from '@/lib/negocio/identidade'
import { MediunsManager, type LimiteDoPlano } from './MediunsManager'
import { EMAIL_CALMARCA } from '@/lib/termos/versao'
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
  const limite = limiteParaATela(uso, termos.profissional)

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

      {uso ? <ResumoDoPlano uso={uso} termo={termos.profissional} /> : null}

      <MediunsManager mediuns={mediuns} enderecoDoNegocio={enderecoDoNegocio} limite={limite} />
    </div>
  )
}

/** Resumo do plano sobre quem atende (só para negócio com assinatura). */
function ResumoDoPlano({ uso, termo }: { uso: UsoDoPlano; termo: string }) {
  const { limites, ativas, nomePlano } = uso
  const extras = profissionaisExtras(uso.plano, ativas)
  let numeros: string
  let regra: string
  if (!limites.agendaPorProfissional) {
    numeros = `${ativas} de 1 vaga de ${termo} em uso`
    regra = 'Para ter mais vagas, é preciso o plano Espaço.'
  } else {
    numeros = `${ativas} de ${limites.profissionaisMax} vagas de ${termo} em uso · ${limites.profissionaisIncluidas} incluídas`
    if (extras > 0) numeros += ` · ${extras} ${extras === 1 ? 'extra' : 'extras'} (mais ${reais(extras * PROFISSIONAL_EXTRA_CENTAVOS)} por mês)`
    regra = `Cada vaga extra custa ${reais(PROFISSIONAL_EXTRA_CENTAVOS)} por mês.`
  }
  return (
    <section className="rounded-xl border border-brand-muted bg-brand-light p-4 sm:p-5">
      <p className="text-sm text-gray-900">
        <strong>Plano {nomePlano}</strong>: {numeros}
      </p>
      <p className="mt-1 text-xs text-gray-600">
        {regra} Quem atende entra pelo próprio link e não ocupa acesso ao painel.
      </p>
    </section>
  )
}

/** O que a tela precisa saber para cadastrar ou reativar mais alguém. */
function limiteParaATela(uso: UsoDoPlano | null, termo: string): LimiteDoPlano {
  if (!uso) return { cheio: null, extra: null }
  const { limites, ativas } = uso
  if (ativas >= limites.profissionaisMax) {
    return {
      cheio: limites.agendaPorProfissional
        ? `Todas as ${limites.profissionaisMax} vagas de ${termo} do plano Espaço estão em uso. Para ter mais, fale com a Calmarca pelo e-mail ${EMAIL_CALMARCA}.`
        : `A vaga de ${termo} do plano ${uso.nomePlano} já está em uso. Para cadastrar ou reativar mais alguém, desative quem não atende mais ou mude para o plano Espaço em Assinatura.`,
      extra: null,
    }
  }
  // Assinatura cancelada não cobra mais nada: não há acréscimo a confirmar
  if (uso.cobraExtra && ativas >= limites.profissionaisIncluidas) {
    return { cheio: null, extra: reais(PROFISSIONAL_EXTRA_CENTAVOS) }
  }
  return { cheio: null, extra: null }
}
