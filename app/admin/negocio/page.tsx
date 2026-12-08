export const dynamic = 'force-dynamic'

import { emailDeContato, getInfoCasa } from '@/lib/queries/casa'
import { getDadosDoNegocio } from '@/lib/queries/negocio'
import { CasaForm } from './CasaForm'
import { whatsappConfigurado } from '@/lib/whatsapp/cliente'
import { IdentidadeForm, ImagemForm, LogoForm } from './IdentidadeForm'
import { TesteEmailContato } from './TesteEmailContato'
import { codigoAgendaDoNegocio } from '@/lib/queries/agenda-assinada'
import { urlDoNegocio } from '@/lib/negocio/atual'
import { linkDaAgenda } from '@/lib/agendamento/link-agenda'
import { LinkDaAgenda } from '@/components/agenda/LinkDaAgenda'
import { gerarNovoLinkAgenda } from '@/lib/actions/admin'
import { AdminCard, AdminCardBody } from '@/components/admin/AdminCard'

export const metadata = {
  title: 'Informações do negócio',
}

export default async function CasaPage() {
  const [info, dados, codigoAgenda, endereco] = await Promise.all([
    getInfoCasa(),
    getDadosDoNegocio(),
    codigoAgendaDoNegocio(),
    urlDoNegocio(),
  ])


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

      {codigoAgenda ? (
        <section className="space-y-3" aria-labelledby="titulo-agenda">
          <h2 id="titulo-agenda" className="text-lg font-semibold text-gray-900">
            Sua agenda no Google ou no celular
          </h2>
          <AdminCard>
            <AdminCardBody>
              <p className="text-sm text-gray-600 mb-3">
                Com este link, todos os atendimentos e eventos do negócio aparecem na agenda que você já usa. Cada{' '}
                {info.identidade.termos.profissional} tem um link separado, só com a própria agenda, na página de{' '}
                {info.identidade.termos.profissionais}. Para mostrar mais ou menos detalhes, use a opção &quot;Agenda no
                Google ou no celular&quot; acima.
              </p>
              <LinkDaAgenda
                link={linkDaAgenda(endereco, codigoAgenda)}
                rotulo="Link da agenda do negócio"
                gerarNovo={gerarNovoLinkAgenda}
              />
            </AdminCardBody>
          </AdminCard>
        </section>
      ) : null}
    </div>
  )
}
