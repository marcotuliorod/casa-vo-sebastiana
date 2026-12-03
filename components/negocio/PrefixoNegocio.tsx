'use client'

// Endereço do negócio nas telas do navegador: links e navegação mantêm o
// "/<slug>" de quem abriu o site pelo endereço de um negócio.

import { createContext, useCallback, useContext } from 'react'

const PrefixoContexto = createContext('')

export function PrefixoNegocio({ prefixo, children }: { prefixo: string; children: React.ReactNode }) {
  return <PrefixoContexto.Provider value={prefixo}>{children}</PrefixoContexto.Provider>
}

/** Devolve uma função que põe um caminho ("/agendar") dentro do endereço do negócio. */
export function useCaminho(): (caminho: string) => string {
  const prefixo = useContext(PrefixoContexto)
  return useCallback((caminho: string) => `${prefixo}${caminho}`, [prefixo])
}
