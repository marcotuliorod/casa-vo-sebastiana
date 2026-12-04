export const dynamic = 'force-dynamic'

import { emailDeContato, getInfoCasa } from '@/lib/queries/casa'
import { getDadosDoNegocio } from '@/lib/queries/negocio'
import { CasaForm } from './CasaForm'
import { whatsappConfigurado } from '@/lib/whatsapp/cliente'
import { IdentidadeForm, ImagemForm, LogoForm } from './IdentidadeForm'
import { TesteEmailContato } from './TesteEmailContato'

export const metadata = {
  title: 'Informações do negócio',
}

export default async function CasaPage() {
  const [info, dados] = await Promise.all([getInfoCasa(), getDadosDoNegocio()])

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Informações do negócio</h1>
        <p className="text-sm text-gray-500 mt-1">
          Aparecem na página inicial, na página do agendamento e nos e-mails aos{' '}
          {info.identidade.termos.clientes}. Campos em branco não aparecem.
        </p>
      </div>

      {dados ? (
        <section className="space-y-3" aria-labelledby="titulo-identidade">
          <h2 id="titulo-identidade" className="text-lg font-semibold text-gray-900">
            Identidade
          </h2>
          <LogoForm logo={dados.logo} nome={dados.nome} />
          <ImagemForm tipo="icone" atual={dados.icone} nome={dados.nome} />
          <ImagemForm tipo="compartilhar" atual={dados.imagemCompartilhar} nome={dados.nome} />
          <IdentidadeForm dados={dados} />
        </section>
      ) : null}

      <section className="space-y-3" aria-labelledby="titulo-contato">
        <h2 id="titulo-contato" className="text-lg font-semibold text-gray-900">
          Endereço, contato e orientações
        </h2>
        <CasaForm info={info} whatsappDisponivel={whatsappConfigurado()} />
        <TesteEmailContato destino={emailDeContato(info)} />
      </section>
    </div>
  )
}
