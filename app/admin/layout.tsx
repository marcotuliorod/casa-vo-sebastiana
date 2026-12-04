import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getUsuarioDoPainel } from '@/lib/auth/admin'
import { CABECALHO_CAMINHO_PAINEL } from '@/lib/negocio/rotas'
import { Logo } from '@/components/shared/Logo'
import { AdminNav } from './AdminNav'
import { getInfoCasa } from '@/lib/queries/casa'
import { AvisoPrivacidade } from '@/components/admin/AvisoPrivacidade'
import { acessoDaSessao, negocioDoPainel } from '@/lib/negocio/painel'
import { TrocaNegocio } from './TrocaNegocio'
import { PrefixoNegocio } from '@/components/negocio/PrefixoNegocio'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { maiuscula } from '@/lib/negocio/identidade'
import { COR_CALMARCA, estiloDaCor } from '@/lib/negocio/cores'
import { SimboloCalmarca } from '@/components/shared/SimboloCalmarca'
import { ICONES_CALMARCA, NOME_CALMARCA } from '@/lib/negocio/calmarca'

export const metadata = {
  title: { template: '%s · Painel', default: 'Painel' },
  // O painel é da Calmarca: mesmo ícone para todos os negócios
  icons: ICONES_CALMARCA,
  robots: { index: false, follow: false },
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // getUsuarioDoPainel confere a allowlist da plataforma ou o cadastro de dono no banco —
  // o proxy já faz uma checagem, isto é defesa em profundidade caso o layout seja
  // alcançado por outro caminho.
  const user = await getUsuarioDoPainel()

  if (!user) {
    redirect('/auth/login')
  }

  // Negócio desligado há menos de 30 dias: só a tela de exportação (as ações das
  // outras telas já recusam, porque getAdminUser não deixa passar)
  const soExportacao = user.soExportacao
  if (soExportacao) {
    const caminho = (await headers()).get(CABECALHO_CAMINHO_PAINEL) ?? ''
    if (caminho !== '/admin/exportar') redirect('/admin/exportar')
  }

  const [infoCasa, acesso, abertoId, identidade] = await Promise.all([
    getInfoCasa(),
    acessoDaSessao(),
    negocioDoPainel(),
    getIdentidade(),
  ])

  // Logo e textos do painel são os do negócio aberto nele (não os do endereço)
  return (
    <PrefixoNegocio prefixo="" identidade={identidade}>
      {/* O painel usa as cores da Calmarca, seja qual for a cor do negócio */}
      <div className="min-h-screen bg-gray-50 flex" style={estiloDaCor(COR_CALMARCA)}>
        {/* Sidebar */}
        <aside className="hidden md:flex md:w-60 flex-col bg-white border-r shadow-sm">
          <div className="p-5 border-b">
            <Logo size="sm" className="flex-col" />
            <TrocaNegocio negocios={acesso.negocios} abertoId={abertoId} className="mt-3" />
          </div>
          <AdminNav plataforma={user.plataforma} soExportacao={soExportacao} />
          <p className="mt-auto border-t px-5 py-3 text-xs text-gray-400">
            <SimboloCalmarca className="mr-1 inline-block align-[-0.15em] text-sm" />
            <span className="font-serif font-semibold text-brand-dark">{NOME_CALMARCA}</span> · Agenda online para quem
            cuida
          </p>
        </aside>

        {/* Conteúdo */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header mobile */}
          <header className="md:hidden bg-white border-b px-4 py-3 flex items-center justify-between">
            <Logo size="sm" className="flex-row gap-2" />
            <TrocaNegocio negocios={acesso.negocios} abertoId={abertoId} className="max-w-[50%]" />
          </header>

          {/* Nav mobile */}
          <nav className="md:hidden bg-white border-b px-4 py-2 flex gap-2 overflow-x-auto">
            {soExportacao ? (
              <Link
                href="/admin/exportar"
                className="text-xs text-brand font-medium whitespace-nowrap px-3 py-1.5 rounded-full bg-brand-light"
              >
                Exportar dados
              </Link>
            ) : (
              <>
                <Link
                  href="/admin"
                  className="text-xs text-brand font-medium whitespace-nowrap px-3 py-1.5 rounded-full bg-brand-light"
                >
                  Dashboard
                </Link>
                <Link
                  href="/admin/agendamentos"
                  className="text-xs text-gray-600 whitespace-nowrap px-3 py-1.5 rounded-full hover:bg-gray-100"
                >
                  Agendamentos
                </Link>
                <Link
                  href="/admin/disponibilidade"
                  className="text-xs text-gray-600 whitespace-nowrap px-3 py-1.5 rounded-full hover:bg-gray-100"
                >
                  Disponibilidade
                </Link>
                <Link
                  href="/admin/eventos"
                  className="text-xs text-gray-600 whitespace-nowrap px-3 py-1.5 rounded-full hover:bg-gray-100"
                >
                  Eventos
                </Link>
                <Link
                  href="/admin/clientes"
                  className="text-xs text-gray-600 whitespace-nowrap px-3 py-1.5 rounded-full hover:bg-gray-100"
                >
                  {maiuscula(identidade.termos.clientes)}
                </Link>
                <Link
                  href="/admin/profissionais"
                  className="text-xs text-gray-600 whitespace-nowrap px-3 py-1.5 rounded-full hover:bg-gray-100"
                >
                  {maiuscula(identidade.termos.profissionais)}
                </Link>
                <Link
                  href="/admin/recados"
                  className="text-xs text-gray-600 whitespace-nowrap px-3 py-1.5 rounded-full hover:bg-gray-100"
                >
                  Mural
                </Link>
                <Link
                  href="/admin/negocio"
                  className="text-xs text-gray-600 whitespace-nowrap px-3 py-1.5 rounded-full hover:bg-gray-100"
                >
                  Informações
                </Link>
                <Link
                  href="/admin/exportar"
                  className="text-xs text-gray-600 whitespace-nowrap px-3 py-1.5 rounded-full hover:bg-gray-100"
                >
                  Exportar dados
                </Link>
                <Link
                  href="/admin/assinatura"
                  className="text-xs text-gray-600 whitespace-nowrap px-3 py-1.5 rounded-full hover:bg-gray-100"
                >
                  Assinatura
                </Link>
                {user.plataforma ? (
                  <Link
                    href="/admin/negocios"
                    className="text-xs text-gray-600 whitespace-nowrap px-3 py-1.5 rounded-full hover:bg-gray-100"
                  >
                    Negócios
                  </Link>
                ) : null}
              </>
            )}
          </nav>

          <main className="flex-1 p-6">
            {soExportacao ? null : <AvisoPrivacidade info={infoCasa} />}
            {children}
          </main>
        </div>
      </div>
    </PrefixoNegocio>
  )
}
