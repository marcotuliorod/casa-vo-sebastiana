import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getUsuarioDoPainel } from '@/lib/auth/admin'
import { CABECALHO_CAMINHO_PAINEL } from '@/lib/negocio/rotas'
import { Logo } from '@/components/shared/Logo'
import { AdminNav, AdminNavCelular } from './AdminNav'
import { getInfoCasa } from '@/lib/queries/casa'
import { AvisoPrivacidade } from '@/components/admin/AvisoPrivacidade'
import { AvisoCobranca } from '@/components/admin/AvisoCobranca'
import { acessoDaSessao, negocioDoPainel } from '@/lib/negocio/painel'
import { TrocaNegocio } from './TrocaNegocio'
import { PrefixoNegocio } from '@/components/negocio/PrefixoNegocio'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { COR_CALMARCA, estiloDaCor } from '@/lib/negocio/cores'
import { SimboloCalmarca } from '@/components/shared/SimboloCalmarca'
import { ICONES_CALMARCA, NOME_CALMARCA } from '@/lib/negocio/calmarca'

export const metadata = {
  title: { template: '%s · Painel', default: 'Painel' },
  // O painel é da Calmarca: mesmo ícone para todos os negócios
  icons: ICONES_CALMARCA,
  robots: { index: false, follow: false },
}

const CAMINHO_ACEITE = '/admin/aceite'

/** Telas que continuam abertas com o negócio suspenso por atraso (lib/negocio/suspensao.ts). */
const TELAS_DA_SUSPENSAO = ['/admin/assinatura', '/admin/exportar']

/** Moldura da tela de aceite dos termos: só a marca da Calmarca e o conteúdo, sem menu. */
function TelaAceite({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-gray-50 px-4 py-10" style={estiloDaCor(COR_CALMARCA)}>
      <div className="mx-auto max-w-xl space-y-6">
        <p className="flex items-center justify-center gap-2 text-2xl">
          <SimboloCalmarca />
          <span className="font-serif font-semibold text-brand-dark">{NOME_CALMARCA}</span>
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

  // As ações das telas bloqueadas abaixo já recusam, porque getAdminUser não deixa passar
  const caminho = (await headers()).get(CABECALHO_CAMINHO_PAINEL) ?? ''
  const soExportacao = user.soExportacao
  if (soExportacao) {
    // Negócio desligado há menos de 30 dias: só a tela de exportação
    if (caminho !== '/admin/exportar') redirect('/admin/exportar')
  } else if (user.precisaAceitar) {
    // Primeiro acesso (ou nova versão dos termos): só a tela de aceite, sem o menu
    if (caminho !== CAMINHO_ACEITE) redirect(CAMINHO_ACEITE)
    return <TelaAceite>{children}</TelaAceite>
  } else if (caminho === CAMINHO_ACEITE) {
    redirect('/admin')
  } else if (user.suspenso && !TELAS_DA_SUSPENSAO.includes(caminho)) {
    // Mensalidade com mais de 15 dias de atraso: só Assinatura e Exportar dados
    redirect('/admin/assinatura')
  }

  const [infoCasa, acesso, abertoId, identidade] = await Promise.all([
    getInfoCasa(),
    acessoDaSessao(),
    negocioDoPainel(),
    getIdentidade(),
  ])
  const cobranca = acesso.negocios.find((n) => n.id === abertoId)?.cobranca ?? { tipo: 'em-dia' as const }
  const restrito = soExportacao ? 'exportacao' : user.suspenso ? 'suspenso' : null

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
          <AdminNav plataforma={user.plataforma} restrito={restrito} />
          <p className="mt-auto border-t px-5 py-3 text-xs text-gray-400">
            <SimboloCalmarca className="mr-1 inline-block align-[-0.15em] text-sm" />
            <span className="font-serif font-semibold text-brand-dark">{NOME_CALMARCA}</span> · Agenda online para quem
            cuida
          </p>
        </aside>

        {/* Conteúdo */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Header mobile */}
          <header className="md:hidden bg-white border-b px-4 py-3 flex items-center justify-between gap-3">
            <Logo size="sm" className="flex-row gap-2 min-w-0" />
            <TrocaNegocio negocios={acesso.negocios} abertoId={abertoId} className="max-w-[55%] shrink-0" />
          </header>

          {/* Nav mobile */}
          <AdminNavCelular plataforma={user.plataforma} restrito={restrito} />

          <main className="flex-1 p-4 sm:p-6">
            {soExportacao ? null : <AvisoCobranca cobranca={cobranca} naAssinatura={caminho === '/admin/assinatura'} />}
            {restrito ? null : <AvisoPrivacidade info={infoCasa} />}
            {children}
          </main>
        </div>
      </div>
    </PrefixoNegocio>
  )
}
