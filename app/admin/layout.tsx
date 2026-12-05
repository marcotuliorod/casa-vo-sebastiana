import { redirect } from 'next/navigation'
import { getUsuarioDoPainel } from '@/lib/auth/admin'
import { caminhoDoPainel, conferirTela } from './_acesso'
import Link from 'next/link'
import { AdminNav, AdminNavCelular } from './AdminNav'
import { getInfoCasa } from '@/lib/queries/casa'
import { AvisoPrivacidade } from '@/components/admin/AvisoPrivacidade'
import { AvisoCobranca } from '@/components/admin/AvisoCobranca'
import { acessoDaSessao, negocioDoPainel } from '@/lib/negocio/painel'
import { TrocaNegocio } from './TrocaNegocio'
import { PrefixoNegocio } from '@/components/negocio/PrefixoNegocio'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { COR_CALMARCA, estiloDaCor } from '@/lib/negocio/cores'
import { MarcaCalmarca } from '@/components/shared/MarcaCalmarca'
import { ICONES_CALMARCA } from '@/lib/negocio/calmarca'

export const metadata = {
  title: { template: '%s · Painel', default: 'Painel' },
  // O painel é da Calmarca: mesmo ícone para todos os negócios
  icons: ICONES_CALMARCA,
  robots: { index: false, follow: false },
}

/** Moldura da tela de aceite dos termos: só a marca da Calmarca e o conteúdo, sem menu. */
function TelaAceite({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F7F4EE] px-4 py-10" style={estiloDaCor(COR_CALMARCA)}>
      <div className="mx-auto max-w-xl space-y-6">
        <p className="text-center">
          <MarcaCalmarca className="text-2xl text-[#1E3833]" />
        </p>
        <main>{children}</main>
      </div>
    </div>
  )
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  // getUsuarioDoPainel confere a allowlist da plataforma ou o cadastro de dono no banco —
  // o proxy já faz uma checagem, isto é defesa em profundidade caso o layout seja
  // alcançado por outro caminho.
  const user = await getUsuarioDoPainel()

  if (!user) {
    redirect('/auth/login')
  }

  const caminho = await caminhoDoPainel()
  conferirTela(user, caminho)
  // Primeiro acesso (ou nova versão dos termos): a tela de aceite fica sem o menu
  if (user.precisaAceitar && !user.soExportacao) return <TelaAceite>{children}</TelaAceite>
  const soExportacao = user.soExportacao

  const [infoCasa, acesso, abertoId, identidade] = await Promise.all([
    getInfoCasa(),
    acessoDaSessao(),
    negocioDoPainel(),
    getIdentidade(),
  ])
  const cobranca = acesso.negocios.find((n) => n.id === abertoId)?.cobranca ?? { tipo: 'em-dia' as const }
  const restrito = soExportacao ? 'exportacao' : user.suspenso ? 'suspenso' : null

  // Textos do painel (termos, nome) são os do negócio aberto nele (não os do endereço);
  // a marca no topo é sempre a da Calmarca, com o negócio aberto logo abaixo.
  return (
    <PrefixoNegocio prefixo="" identidade={identidade}>
      {/* O painel usa as cores da Calmarca, seja qual for a cor do negócio */}
      <div className="min-h-screen bg-[#F7F4EE] flex" style={estiloDaCor(COR_CALMARCA)}>
        {/* Sidebar */}
        <aside className="hidden md:flex md:w-60 flex-col bg-white border-r shadow-sm">
          <div className="p-5 border-b">
            <Link href="/admin" aria-label="Calmarca, visão geral do painel" className="inline-block">
              <MarcaCalmarca className="text-2xl text-[#1E3833]" />
            </Link>
            <TrocaNegocio negocios={acesso.negocios} abertoId={abertoId} className="mt-3" empilhado />
          </div>
          <AdminNav plataforma={user.plataforma} restrito={restrito} />
          <p className="mt-auto border-t px-5 py-3 text-xs text-gray-500">Agenda online para quem cuida</p>
        </aside>

        {/* Conteúdo */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header mobile */}
          <header className="md:hidden bg-white border-b px-4 py-3 flex items-center justify-between gap-3">
            <Link href="/admin" aria-label="Calmarca, visão geral do painel" className="shrink-0">
              <MarcaCalmarca className="text-xl text-[#1E3833]" />
            </Link>
            <TrocaNegocio negocios={acesso.negocios} abertoId={abertoId} className="max-w-[55%] shrink-0" />
          </header>

          {/* Nav mobile */}
          <AdminNavCelular plataforma={user.plataforma} restrito={restrito} />

          <main className="flex-1 p-4 pb-28 sm:p-6 sm:pb-28 md:pb-6">
            {soExportacao ? null : <AvisoCobranca cobranca={cobranca} naAssinatura={caminho === '/admin/assinatura'} />}
            {restrito ? null : <AvisoPrivacidade info={infoCasa} />}
            {children}
          </main>
        </div>
      </div>
    </PrefixoNegocio>
  )
}
