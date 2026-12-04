// Páginas legais da Calmarca (a plataforma): termos de uso (/termos) e política de
// privacidade (/termos/privacidade). Ficam fora do endereço de qualquer negócio
// ("termos" é reservado em lib/negocio/rotas.ts) e usam a marca da Calmarca, não a
// do negócio. A página /privacidade de cada negócio continua sendo a dos clientes dele.
import type { Metadata } from 'next'
import { MarcaCalmarca } from '@/components/shared/MarcaCalmarca'
import { ICONES_CALMARCA } from '@/lib/negocio/calmarca'
import { dominiosConfigurados, urlDaCalmarca } from '@/lib/negocio/dominios'

export function generateMetadata(): Metadata {
  return {
    title: { template: '%s · Calmarca', default: 'Calmarca' },
    icons: ICONES_CALMARCA,
    metadataBase: new URL(urlDaCalmarca()),
  }
}

export default function TermosLayout({ children }: { children: React.ReactNode }) {
  // No endereço próprio da Calmarca, a página dela é a raiz; quando há um endereço só (sem domínio próprio), é /calmarca
  const inicio = dominiosConfigurados() ? '/' : '/calmarca'
  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#1E3833]">
      <header className="border-b border-[#E3E9E4] bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <a href={inicio} aria-label="Calmarca, página inicial">
            <MarcaCalmarca className="text-2xl text-[#1E3833]" />
          </a>
          <nav aria-label="Documentos da Calmarca" className="flex gap-4 text-sm text-[#4A6660]">
            <a href="/termos" className="py-2 hover:underline">
              Termos de uso
            </a>
            <a href="/termos/privacidade" className="py-2 hover:underline">
              Privacidade
            </a>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-4 py-10 sm:px-6">{children}</main>
      <footer className="border-t border-[#E3E9E4] py-6 text-center text-xs text-[#4A6660]">
        Calmarca · Agenda online para quem cuida
      </footer>
    </div>
  )
}
