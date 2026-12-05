// Relatar problema (páginas públicas): o link fica no rodapé das páginas da Calmarca
// e dos negócios. O chamado vai para o Suporte Calmarca (lib/actions/chamados.ts).
import { Logo } from '@/components/shared/Logo'
import { RodapePublico } from '@/components/shared/RodapePublico'
import { FormChamado } from '@/components/suporte/FormChamado'
import { PRAZO_RESPOSTA, SETOR_SUPORTE } from '@/lib/suporte/chamados'
import { EMAIL_CALMARCA } from '@/lib/termos/versao'

export const metadata = {
  title: 'Relatar problema',
  robots: { index: false, follow: false },
}

interface Props {
  searchParams: Promise<{ de?: string; negocio?: string }>
}

export default async function SuportePage({ searchParams }: Props) {
  const { de, negocio } = await searchParams
  const pagina = typeof de === 'string' && de.startsWith('/') ? de.slice(0, 300) : null
  const slug = typeof negocio === 'string' && /^[a-z0-9-]{1,50}$/.test(negocio) ? negocio : null

  return (
    <div className="min-h-screen bg-gradient-to-b from-brand-light via-background to-background">
      <header className="pt-8 pb-4 text-center">
        <Logo size="md" href="/" />
      </header>
      <main className="mx-auto max-w-lg px-4 pb-12">
        <div className="space-y-5 rounded-2xl border bg-white p-5 shadow-sm sm:p-6">
          <div className="space-y-1.5">
            <h1 className="text-xl font-serif font-semibold text-brand-dark">Relatar problema</h1>
            <p className="text-sm text-gray-600">
              Algo não funcionou como deveria? Conte para o {SETOR_SUPORTE}. Cada chamado recebe um número. Se
              você deixar seu e-mail, respondemos em {PRAZO_RESPOSTA}.
            </p>
            <p className="text-sm text-gray-600">
              Para remarcar, cancelar ou tirar dúvidas sobre o seu horário, fale direto com o profissional que
              atende você. O contato está na página de agendamento.
            </p>
          </div>
          <FormChamado origem="pagina" negocio={slug} pagina={pagina} />
          <p className="border-t pt-4 text-xs text-gray-600">
            Usamos o que você enviar só para resolver o problema. Os chamados são apagados 1 ano depois de
            resolvidos, e as imagens da tela, 30 dias depois. Prefere e-mail? Escreva para{' '}
            <a href={`mailto:${EMAIL_CALMARCA}`} className="underline underline-offset-2">
              {EMAIL_CALMARCA}
            </a>
            .
          </p>
        </div>
      </main>
      <RodapePublico />
    </div>
  )
}
