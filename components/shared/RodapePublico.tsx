'use client'

import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { ehDaCalmarca } from '@/lib/negocio/identidade'
import { cn } from '@/lib/utils/cn'

/**
 * Rodapé das páginas públicas: nome do negócio e link para a Política de Privacidade.
 * Sem negócio (página da Calmarca), a política é a da Calmarca, não a do negócio padrão.
 */
export function RodapePublico({ className }: { className?: string }) {
  const identidade = useIdentidade()
  const { nome, segmento } = identidade
  return (
    <footer className={cn('py-6 text-center text-xs text-gray-500', className)}>
      {nome} ·{segmento ? ` ${segmento} ·` : ''}{' '}
      <Link href={ehDaCalmarca(identidade) ? '/termos/privacidade' : '/privacidade'} className="inline-block py-2 underline underline-offset-2 hover:text-gray-700">
        Privacidade
      </Link>
    </footer>
  )
}
