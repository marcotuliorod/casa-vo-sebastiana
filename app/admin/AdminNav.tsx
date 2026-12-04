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
} from 'lucide-react'
import { signOut } from 'next-auth/react'
import { useRouter } from 'next/navigation'
import { useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { termosMaiusculos } from '@/lib/negocio/identidade'

const navItems = [
  { href: '/admin', label: 'Dashboard', icone: LayoutDashboard, exact: true },
  { href: '/admin/agendamentos', label: 'Agendamentos', icone: Calendar, exact: false },
  { href: '/admin/disponibilidade', label: 'Disponibilidade', icone: Clock, exact: false },
  { href: '/admin/eventos', label: 'Eventos', icone: CalendarRange, exact: false },
  { href: '/admin/clientes', label: 'clientes', icone: Users, exact: false },
  { href: '/admin/profissionais', label: 'profissionais', icone: Sparkles, exact: false },
  { href: '/admin/recados', label: 'Mural de Recados', icone: MessageSquare, exact: false },
  { href: '/admin/negocio', label: 'Informações do negócio', icone: Home, exact: false },
  { href: '/admin/exportar', label: 'Exportar dados', icone: Download, exact: false },
  { href: '/admin/assinatura', label: 'Assinatura', icone: CreditCard, exact: false },
]

const itemNegocios = { href: '/admin/negocios', label: 'Negócios', icone: Building2, exact: false }

const itemExportar = navItems.find((item) => item.href === '/admin/exportar')!

/** soExportacao: negócio desligado, que só pode baixar os dados (lib/negocio/encerramento.ts) */
export function AdminNav({ plataforma = false, soExportacao = false }: { plataforma?: boolean; soExportacao?: boolean }) {
  const pathname = usePathname()
  const router = useRouter()
  const termos = termosMaiusculos(useIdentidade().termos)
  // Os itens de clientes e profissionais usam os termos do negócio
  const rotulo = (label: string) =>
    label === 'clientes' ? termos.clientes : label === 'profissionais' ? termos.profissionais : label

  const handleLogout = async () => {
    await signOut({ redirect: false })
    router.push('/auth/login')
  }

  return (
    <nav className="flex-1 flex flex-col p-3">
      <ul className="space-y-1 flex-1">
        {(soExportacao ? [itemExportar] : plataforma ? [...navItems, itemNegocios] : navItems).map((item) => {
          const ativo = item.exact
            ? pathname === item.href
            : pathname.startsWith(item.href)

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
