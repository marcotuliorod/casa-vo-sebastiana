'use client'

import Link from 'next/link'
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
} from 'lucide-react'
import { signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { termosMaiusculos } from '@/lib/negocio/identidade'

type ItemNav = { href: string; label: string; curto?: string; icone: typeof LayoutDashboard; exact: boolean }

const navItems: ItemNav[] = [
  { href: '/admin', label: 'Visão geral', icone: LayoutDashboard, exact: true },
  { href: '/admin/agendamentos', label: 'Agendamentos', icone: Calendar, exact: false },
  { href: '/admin/disponibilidade', label: 'Disponibilidade', icone: Clock, exact: false },
  { href: '/admin/eventos', label: 'Eventos', icone: CalendarRange, exact: false },
  { href: '/admin/clientes', label: 'clientes', icone: Users, exact: false },
  { href: '/admin/profissionais', label: 'profissionais', icone: Sparkles, exact: false },
  { href: '/admin/recados', label: 'Mural de Recados', curto: 'Mural', icone: MessageSquare, exact: false },
  { href: '/admin/negocio', label: 'Informações do negócio', curto: 'Informações', icone: Home, exact: false },
  { href: '/admin/exportar', label: 'Exportar dados', icone: Download, exact: false },
  { href: '/admin/assinatura', label: 'Assinatura', icone: CreditCard, exact: false },
]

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
  if (restrito === 'suspenso') return [itemAssinatura, itemExportar]
  return plataforma ? [...navItems, itemNegocios, itemIndicadores] : navItems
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

/** Menu do celular: uma faixa que rola para o lado, com o item da página atual marcado. */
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

  return (
    <nav aria-label="Menu do painel" className="md:hidden bg-white border-b px-4 py-2 flex gap-2 overflow-x-auto">
      {itensDoMenu(plataforma, restrito).map((item) => {
        const ativo = estaAtivo(item, pathname)
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={ativo ? 'page' : undefined}
            className={cn(
              'text-xs whitespace-nowrap px-3 py-1.5 rounded-full transition-colors',
              ativo ? 'bg-brand-light text-brand font-medium' : 'text-gray-600 hover:bg-gray-100'
            )}
          >
            {rotulo(item.curto ?? item.label)}
          </Link>
        )
      })}
      <button
        onClick={handleLogout}
        className="text-xs text-gray-500 whitespace-nowrap px-3 py-1.5 rounded-full hover:bg-red-50 hover:text-red-600"
      >
        Sair
      </button>
    </nav>
  )
}
