'use client'

import Link from 'next/link'
import { useEffect, useRef, useState } from 'react'
import { usePathname } from 'next/navigation'
import { cn } from '@/lib/utils/cn'
import {
  LayoutDashboard,
  Calendar,
  CalendarRange,
  Clock,
  Users,
  Sparkles,
  MessageSquare,
  Home,
  Building2,
  CreditCard,
  LogOut,
  Download,
  BarChart3,
  Menu,
  LifeBuoy,
  Activity,
  ShieldCheck,
} from 'lucide-react'
import { signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { termosMaiusculos } from '@/lib/negocio/identidade'

type ItemNav = { href: string; label: string; curto?: string; icone: typeof LayoutDashboard; exact: boolean }

const navItems: ItemNav[] = [
  { href: '/admin', label: 'Visão geral', icone: LayoutDashboard, exact: true },
  { href: '/admin/agendamentos', label: 'Agendamentos', icone: Calendar, exact: false },
  { href: '/admin/disponibilidade', label: 'Horários', icone: Clock, exact: false },
  { href: '/admin/eventos', label: 'Eventos', icone: CalendarRange, exact: false },
  { href: '/admin/clientes', label: 'clientes', icone: Users, exact: false },
  { href: '/admin/profissionais', label: 'profissionais', icone: Sparkles, exact: false },
  { href: '/admin/recados', label: 'Mural de recados', curto: 'Mural', icone: MessageSquare, exact: false },
  { href: '/admin/negocio', label: 'Informações do negócio', curto: 'Informações', icone: Home, exact: false },
  { href: '/admin/pedidos-dados', label: 'Pedidos sobre dados', curto: 'Pedidos de dados', icone: ShieldCheck, exact: false },
  { href: '/admin/exportar', label: 'Exportar dados', icone: Download, exact: false },
  { href: '/admin/assinatura', label: 'Assinatura', icone: CreditCard, exact: false },
]

const itemSuporte: ItemNav = { href: '/admin/suporte', label: 'Relatar problema', curto: 'Suporte', icone: LifeBuoy, exact: false }
// Para a plataforma a mesma tela lista todos os chamados
const itemChamados: ItemNav = { ...itemSuporte, label: 'Chamados de suporte', curto: 'Chamados' }
const itemSaude: ItemNav = { href: '/admin/saude', label: 'Saúde do sistema', curto: 'Saúde', icone: Activity, exact: false }
const itemNegocios: ItemNav = { href: '/admin/negocios', label: 'Negócios', icone: Building2, exact: false }
const itemIndicadores: ItemNav = { href: '/admin/indicadores', label: 'Painel de produto', curto: 'Produto', icone: BarChart3, exact: false }

const itemExportar = navItems.find((item) => item.href === '/admin/exportar')!
const itemAssinatura = navItems.find((item) => item.href === '/admin/assinatura')!

/**
 * Painel com acesso limitado: 'exportacao' para negócio desligado (lib/negocio/encerramento.ts),
 * 'suspenso' para mensalidade com mais de 15 dias de atraso (lib/negocio/suspensao.ts).
 */
export type PainelRestrito = 'exportacao' | 'suspenso' | null

function itensDoMenu(plataforma: boolean, restrito: PainelRestrito): ItemNav[] {
  if (restrito === 'exportacao') return [itemExportar]
  if (restrito === 'suspenso') return [itemAssinatura, itemExportar, itemSuporte]
  return plataforma ? [...navItems, itemNegocios, itemIndicadores, itemSaude, itemChamados] : [...navItems, itemSuporte]
}

function estaAtivo(item: ItemNav, pathname: string): boolean {
  return item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`)
}

function useRotulo() {
  const termos = termosMaiusculos(useIdentidade().termos)
  // Os itens de clientes e profissionais usam os termos do negócio
  return (label: string) =>
    label === 'clientes' ? termos.clientes : label === 'profissionais' ? termos.profissionais : label
}

function useSair() {
  const router = useRouter()
  return async () => {
    await signOut({ redirect: false })
    router.push('/auth/login')
  }
}

export function AdminNav({ plataforma = false, restrito = null }: { plataforma?: boolean; restrito?: PainelRestrito }) {
  const pathname = usePathname()
  const rotulo = useRotulo()
  const handleLogout = useSair()

  return (
    <nav className="flex-1 flex flex-col p-3">
      <ul className="space-y-1 flex-1">
        {itensDoMenu(plataforma, restrito).map((item) => {
          const ativo = estaAtivo(item, pathname)

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                  ativo
                    ? 'bg-brand-light text-brand'
                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                )}
              >
                <item.icone className="h-4 w-4 flex-shrink-0" />
                {rotulo(item.label)}
              </Link>
            </li>
          )
        })}
      </ul>

      {/* Logout */}
      <button
        onClick={handleLogout}
        className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-gray-500 hover:bg-red-50 hover:text-red-600 transition-colors w-full"
      >
        <LogOut className="h-4 w-4" />
        Sair
      </button>
    </nav>
  )
}

/** Atalhos fixos da barra de baixo, no celular; o resto do menu fica em "Mais". */
const ATALHOS_CELULAR: { href: string; rotulo: string }[] = [
  { href: '/admin', rotulo: 'Início' },
  { href: '/admin/agendamentos', rotulo: 'Agendamentos' },
  { href: '/admin/disponibilidade', rotulo: 'Horários' },
]

const classeItemBarra =
  'flex min-h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-lg text-xs transition-colors'

/**
 * Menu do celular: barra fixa embaixo com Início, Agenda, Horários e Mais. "Mais" abre
 * uma lista com as outras telas e o Sair. Com o painel restrito (suspenso ou só
 * exportação), a barra mostra direto as poucas telas liberadas.
 */
export function AdminNavCelular({
  plataforma = false,
  restrito = null,
}: {
  plataforma?: boolean
  restrito?: PainelRestrito
}) {
  const pathname = usePathname()
  const rotulo = useRotulo()
  const handleLogout = useSair()
  // A lista guarda a tela em que foi aberta: ao trocar de tela, ela se fecha sozinha
  const [abertoEm, setAbertoEm] = useState<string | null>(null)
  const maisAberto = abertoEm === pathname
  const setMaisAberto = (aberto: boolean) => setAbertoEm(aberto ? pathname : null)
  const botaoMaisRef = useRef<HTMLButtonElement>(null)
  const folhaRef = useRef<HTMLDivElement>(null)

  const itens = itensDoMenu(plataforma, restrito)
  const atalhos = restrito
    ? []
    : ATALHOS_CELULAR.map((a) => ({ ...a, item: itens.find((i) => i.href === a.href)! })).filter((a) => a.item)
  const hrefsAtalhos = new Set(atalhos.map((a) => a.href))
  const outros = itens.filter((i) => !hrefsAtalhos.has(i.href))
  const maisAtivo = outros.some((i) => estaAtivo(i, pathname))

  // Esc fecha a lista e devolve o foco ao botão "Mais"; ao abrir, o foco vai para a lista
  useEffect(() => {
    if (!maisAberto) return
    folhaRef.current?.querySelector<HTMLElement>('a, button')?.focus()
    const aoTeclar = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMaisAberto(false)
        botaoMaisRef.current?.focus()
      }
    }
    document.addEventListener('keydown', aoTeclar)
    return () => document.removeEventListener('keydown', aoTeclar)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [maisAberto])

  return (
    <>
      <nav
        aria-label="Menu do painel"
        className="md:hidden fixed inset-x-0 bottom-0 z-40 border-t bg-white px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))] flex gap-1"
      >
        {restrito
          ? itens.map((item) => {
              const ativo = estaAtivo(item, pathname)
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={ativo ? 'page' : undefined}
                  className={cn(classeItemBarra, ativo ? 'text-brand font-semibold' : 'text-gray-600')}
                >
                  <item.icone className="h-5 w-5" aria-hidden="true" />
                  {rotulo(item.curto ?? item.label)}
                </Link>
              )
            })
          : atalhos.map(({ href, rotulo: texto, item }) => {
              const ativo = estaAtivo(item, pathname)
              return (
                <Link
                  key={href}
                  href={href}
                  aria-current={ativo ? 'page' : undefined}
                  className={cn(classeItemBarra, ativo ? 'text-brand font-semibold' : 'text-gray-600')}
                >
                  <item.icone className="h-5 w-5" aria-hidden="true" />
                  {texto}
                </Link>
              )
            })}
        {restrito ? (
          <button type="button" onClick={handleLogout} className={cn(classeItemBarra, 'text-gray-600')}>
            <LogOut className="h-5 w-5" aria-hidden="true" />
            Sair
          </button>
        ) : (
          <button
            ref={botaoMaisRef}
            type="button"
            aria-expanded={maisAberto}
            aria-controls="menu-mais"
            onClick={() => setMaisAberto(!maisAberto)}
            className={cn(classeItemBarra, maisAtivo || maisAberto ? 'text-brand font-semibold' : 'text-gray-600')}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
            Mais
          </button>
        )}
      </nav>

      {maisAberto && (
        <div
          className="md:hidden fixed inset-0 z-30 flex flex-col justify-end bg-[#1F3B36]/40"
          onClick={() => {
            setMaisAberto(false)
            botaoMaisRef.current?.focus()
          }}
        >
          <div
            ref={folhaRef}
            id="menu-mais"
            role="dialog"
            aria-label="Mais opções do painel"
            onClick={(e) => e.stopPropagation()}
            className="rounded-t-2xl bg-white px-2 pt-3 pb-24 shadow-lg"
          >
            <ul className="space-y-0.5">
              {outros.map((item) => {
                const ativo = estaAtivo(item, pathname)
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      aria-current={ativo ? 'page' : undefined}
                      className={cn(
                        'flex min-h-12 items-center gap-3 rounded-lg px-4 text-base',
                        ativo ? 'bg-brand-light text-brand font-semibold' : 'text-gray-800 hover:bg-gray-50'
                      )}
                    >
                      <item.icone className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
                      {rotulo(item.label)}
                    </Link>
                  </li>
                )
              })}
              <li className="border-t pt-1 mt-1">
                <button
                  type="button"
                  onClick={handleLogout}
                  className="flex min-h-12 w-full items-center gap-3 rounded-lg px-4 text-base text-gray-800 hover:bg-red-50 hover:text-red-700"
                >
                  <LogOut className="h-5 w-5" aria-hidden="true" />
                  Sair
                </button>
              </li>
            </ul>
          </div>
        </div>
      )}
    </>
  )
}
