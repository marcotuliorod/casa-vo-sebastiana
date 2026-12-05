'use client'

import { usePathname } from 'next/navigation'
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { useCaminho, useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { ehDaCalmarca } from '@/lib/negocio/identidade'
import { cn } from '@/lib/utils/cn'

/**
 * Rodapé das páginas públicas: nome do negócio, link para a Política de Privacidade e
 * "Relatar problema" (chamado para o Suporte Calmarca, em /suporte).
 * Sem negócio (página da Calmarca), a política é a da Calmarca, não a do negócio padrão.
 * O negócio padrão na raiz do endereço dele (a Casa) não mostra o "Relatar problema".
 */
export function RodapePublico({ className }: { className?: string }) {
  const identidade = useIdentidade()
  const prefixo = useCaminho()('')
  const pathname = usePathname()
  const { nome, segmento } = identidade
  const daCalmarca = ehDaCalmarca(identidade)
  const mostrarSuporte = (daCalmarca || prefixo !== '') && pathname !== '/suporte'

  // A página de onde a pessoa saiu vai junto, para sabermos onde o problema apareceu.
  // Lida no clique (o endereço completo do navegador, com o nome do negócio).
  const linkSuporte = (de?: string) => {
    const busca = new URLSearchParams()
    // Sem códigos de acesso (tokens dos links de agendamento e do portal) no endereço
    if (de) busca.set('de', de.split('/').map((t) => (/^(?=.*\d)[A-Za-z0-9_-]{16,}$/.test(t) ? ':codigo' : t)).join('/'))
    if (prefixo) busca.set('negocio', prefixo.slice(1))
    return `/suporte${busca.size ? `?${busca}` : ''}`
  }

  const classeLink = 'inline-flex min-h-11 items-center px-1 underline underline-offset-2 hover:text-gray-700'
  return (
    <footer className={cn('py-6 text-center text-xs text-gray-500', className)}>
      {nome} ·{segmento ? ` ${segmento} ·` : ''}{' '}
      <Link href={daCalmarca ? '/termos/privacidade' : '/privacidade'} className={classeLink}>
        Privacidade
      </Link>
      {mostrarSuporte ? (
        <>
          {' · '}
          {/* Fora do endereço do negócio: a página de suporte é da Calmarca */}
          <a
            href={linkSuporte()}
            onClick={(e) => {
              e.currentTarget.href = linkSuporte(window.location.pathname)
            }}
            className={classeLink}
            rel="nofollow"
          >
            Relatar problema
          </a>
        </>
      ) : null}
    </footer>
  )
}
