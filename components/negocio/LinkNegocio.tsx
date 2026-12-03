'use client'

// next/link que mantém o endereço do negócio: href="/agendar" vira "/<slug>/agendar"
// quando o site foi aberto pelo endereço de um negócio (ver PrefixoNegocio).

import Link from 'next/link'
import type { ComponentProps } from 'react'
import { useCaminho } from './PrefixoNegocio'

export function LinkNegocio({ href, ...props }: ComponentProps<typeof Link>) {
  const caminho = useCaminho()
  const destino = typeof href === 'string' && href.startsWith('/') && !href.startsWith('//') ? caminho(href) : href
  return <Link href={destino} {...props} />
}
