'use client'

import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { cn } from '@/lib/utils/cn'

/** Rodapé das páginas públicas: nome do negócio e link para a Política de Privacidade. */
export function RodapePublico({ className }: { className?: string }) {
  const { nome, segmento } = useIdentidade()
  return (
    <footer className={cn('py-6 text-center text-xs text-gray-500', className)}>
      {nome} ·{segmento ? ` ${segmento} ·` : ''}{' '}
      <Link href="/privacidade" className="inline-block py-2 underline underline-offset-2 hover:text-gray-700">
        Privacidade
      </Link>
    </footer>
  )
}
