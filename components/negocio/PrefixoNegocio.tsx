'use client'

// Negócio nas telas do navegador: o endereço ("/<slug>", para links e navegação)
// e a identidade (nome, logo, textos) de quem abriu o site.

import { createContext, useCallback, useContext } from 'react'
import { IDENTIDADE_NEUTRA, type Identidade } from '@/lib/negocio/identidade'

const PrefixoContexto = createContext('')
// Sem o provedor (testes de componentes), vale a identidade da plataforma
const IdentidadeContexto = createContext<Identidade>(IDENTIDADE_NEUTRA)

export function PrefixoNegocio({
  prefixo,
  identidade,
  children,
}: {
  prefixo: string
  identidade: Identidade
  children: React.ReactNode
}) {
  return (
    <PrefixoContexto.Provider value={prefixo}>
      <IdentidadeContexto.Provider value={identidade}>{children}</IdentidadeContexto.Provider>
    </PrefixoContexto.Provider>
  )
}

/** Devolve uma função que põe um caminho ("/agendar") dentro do endereço do negócio. */
export function useCaminho(): (caminho: string) => string {
  const prefixo = useContext(PrefixoContexto)
  return useCallback((caminho: string) => `${prefixo}${caminho}`, [prefixo])
}

export function useIdentidade(): Identidade {
  return useContext(IdentidadeContexto)
}
