'use client'

import Image from 'next/image'
import { useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { cn } from '@/lib/utils/cn'

interface LogoProps {
  className?: string
  size?: 'sm' | 'md' | 'lg'
  href?: string
}

export function Logo({ className, size = 'md', href }: LogoProps) {
  // sm → horizontal (icon + text side-by-side) — compact for page headers
  // md/lg → vertical (icon above text) — centered hero/section headers
  const isHorizontal = size === 'sm'

  const heightClass = {
    sm: 'h-12',   // 48px
    md: 'h-20',   // 80px
    lg: 'h-28',   // 112px
  }[size]

  // Logo do negócio aberto; sem imagem cadastrada, o nome em texto
  const identidade = useIdentidade()
  const arquivo = isHorizontal ? identidade.logoHorizontal : identidade.logoVertical

  // Arquivos com 640 px de largura; `sizes` = largura exibida, para o navegador
  // baixar só o tamanho necessário (1x/2x/3x) em vez da imagem inteira.
  // O logo da Calmarca (SVG) tem outras proporções e, na horizontal, é só uma linha:
  // fica mais baixo para não ocupar a largura toda do topo.
  const svg = arquivo?.endsWith('.svg') ?? false
  const imgProps = svg
    ? isHorizontal
      ? { width: 296, height: 64 }
      : { width: 224, height: 162 }
    : isHorizontal
      ? { width: 640, height: 357 }
      : { width: 640, height: 349 }
  const alturaFinal = svg && isHorizontal ? 'h-8' : heightClass
  const larguraExibida = { sm: 86, md: 147, lg: 205 }[size]
  const tamanhoTexto = { sm: 'text-lg', md: 'text-2xl', lg: 'text-3xl' }[size]

  const content = arquivo ? (
    <Image
      {...imgProps}
      src={arquivo}
      alt={identidade.nome}
      preload
      sizes={`${larguraExibida}px`}
      // Logo enviado pelo painel (/api/logo/...) já vem no tamanho certo; SVG (o da
      // Calmarca) não passa pelo otimizador de imagens
      unoptimized={arquivo.startsWith('/api/') || svg}
      className={cn('w-auto object-contain', alturaFinal)}
    />
  ) : (
    <span className={cn('font-serif font-semibold text-brand-dark leading-tight', tamanhoTexto)}>
      {identidade.nome}
    </span>
  )

  if (href) {
    return (
      <Link
        href={href}
        className={cn('inline-flex items-center hover:opacity-80 transition-opacity', className)}
      >
        {content}
      </Link>
    )
  }

  return (
    <div className={cn('inline-flex items-center', className)}>
      {content}
    </div>
  )
}
