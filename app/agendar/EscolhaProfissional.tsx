// Agenda por profissional: o primeiro passo é escolher com quem ser atendido
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { ChevronRight } from 'lucide-react'
import { ProgressSteps } from '@/components/booking/ProgressSteps'
import { profissionaisComAgenda } from '@/lib/negocio/agenda'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { getInfoCasa } from '@/lib/queries/casa'
import { InfoCasaBloco } from '@/components/shared/InfoCasaBloco'

export async function EscolhaProfissional() {
  const [profissionais, { termos }, infoCasa] = await Promise.all([
    profissionaisComAgenda(),
    getIdentidade(),
    getInfoCasa(),
  ])

  return (
    <div>
      <ProgressSteps passoAtual={1} />
      <div className="rounded-2xl bg-white p-4 sm:p-6 shadow-sm border">
        <h2 className="text-xl font-serif font-semibold text-brand-dark mb-1">
          Com quem você quer ser atendido(a)?
        </h2>
        <p className="text-sm text-gray-500 mb-6">
          Escolha {termos.profissional === 'profissional' ? 'o profissional' : `o(a) ${termos.profissional}`} para ver os
          horários livres.
        </p>

        {profissionais.length === 0 ? (
          <div role="status" className="rounded-xl bg-brand-suave/40 border border-brand-muted/30 p-4 text-sm text-gray-700 space-y-2">
            <p className="font-semibold text-brand-dark">No momento não há horários abertos.</p>
            <InfoCasaBloco info={infoCasa} className="mt-3" />
          </div>
        ) : (
          <ul className="space-y-3">
            {profissionais.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/agendar?profissional=${p.id}`}
                  className="flex items-center gap-3 rounded-xl border-2 border-gray-200 p-4 hover:border-brand-muted hover:bg-brand-light transition-colors"
                >
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-gray-800">{p.nome}</p>
                    {p.especialidade && <p className="text-sm text-gray-500">{p.especialidade}</p>}
                  </div>
                  <ChevronRight className="h-4 w-4 text-gray-500 flex-shrink-0" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}
