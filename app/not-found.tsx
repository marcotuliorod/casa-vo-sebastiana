'use client'

import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { RodapePublico } from '@/components/shared/RodapePublico'
import { Logo } from '@/components/shared/Logo'
import { useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { ehDaCalmarca, referencias } from '@/lib/negocio/identidade'

export default function NotFound() {
  // Sem negócio (endereço da Calmarca), não há onde agendar: só a volta para o início.
  // Dentro de um negócio, a ação principal é agendar, com a cara dele.
  const identidade = useIdentidade()
  const daCalmarca = ehDaCalmarca(identidade)
  const botao =
    'flex min-h-12 w-full items-center justify-center rounded-xl px-5 text-sm font-medium transition-colors'
  return (
    <main className="min-h-screen bg-gradient-to-b from-brand-light to-white flex items-center justify-center px-4">
      <div className="w-full max-w-sm space-y-5 text-center">
        <Logo size="md" className="mx-auto" />
        <div className="space-y-1">
          <h1 className="font-serif text-xl font-semibold text-gray-900">Página não encontrada</h1>
          <p className="text-sm text-gray-600">
            O endereço pode ter mudado ou estar digitado errado.
            {daCalmarca ? null : ' Mas você pode agendar seu horário por aqui.'}
          </p>
        </div>
        <div className="flex flex-col gap-2">
          {daCalmarca ? (
            <Link href="/" className={`${botao} bg-brand text-white hover:bg-brand-hover`}>
              Ir para a página inicial
            </Link>
          ) : (
            <>
              <Link href="/agendar" className={`${botao} bg-brand text-white hover:bg-brand-hover`}>
                Agendar um horário
              </Link>
              <Link href="/" className={`${botao} border border-gray-300 bg-white text-brand-dark hover:bg-brand-light`}>
                Página inicial {referencias(identidade).daNome}
              </Link>
            </>
          )}
        </div>
        <RodapePublico />
      </div>
    </main>
  )
}
