'use client'

import { useActionState, useState } from 'react'
import { FormSemReset, useFormPending } from '@/components/shared/FormSemReset'
import { salvarInfoCasa, type EstadoFormCasa } from '@/lib/actions/casa'
import type { InfoCasa } from '@/lib/queries/casa'
import type { Modalidade } from '@/lib/agendamento/sala'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { AdminCard, AdminCardBody } from '@/components/admin/AdminCard'
import { cn } from '@/lib/utils/cn'
import { CheckCircle2, Loader2 } from 'lucide-react'

export function BotaoSalvar() {
  const pending = useFormPending()
  return (
    <Button type="submit" disabled={pending} className="bg-brand hover:bg-brand-hover">
      {pending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
      Salvar
    </Button>
  )
}

const classeTextarea =
  'w-full rounded-md border border-input bg-background px-3 py-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

interface CampoProps {
  nome: string
  rotulo: string
  ajuda?: string
  valor: string | null
  estado: EstadoFormCasa
  linhas?: number
  tipo?: string
  placeholder?: string
  maxLength: number
}

export function Campo({ nome, rotulo, ajuda, valor, estado, linhas, tipo, placeholder, maxLength }: CampoProps) {
  const comErro = estado?.campo === nome
  const idAjuda = ajuda ? `${nome}-ajuda` : undefined
  const idErro = comErro ? `${nome}-erro` : undefined
  const descricao = [idAjuda, idErro].filter(Boolean).join(' ') || undefined
  return (
    <div className="space-y-1">
      <Label htmlFor={nome}>{rotulo}</Label>
      {linhas ? (
        <textarea
          id={nome}
          name={nome}
          rows={linhas}
          defaultValue={valor ?? ''}
          placeholder={placeholder}
          maxLength={maxLength}
          aria-invalid={comErro || undefined}
          aria-describedby={descricao}
          className={cn(classeTextarea, comErro && 'border-red-400')}
        />
      ) : (
        <Input
          id={nome}
          name={nome}
          type={tipo ?? 'text'}
          defaultValue={valor ?? ''}
          placeholder={placeholder}
          maxLength={maxLength}
          aria-invalid={comErro || undefined}
          aria-describedby={descricao}
          className={cn(comErro && 'border-red-400')}
        />
      )}
      {ajuda && (
        <p id={idAjuda} className="text-xs text-gray-500">
          {ajuda}
        </p>
      )}
      {comErro && (
        <p id={idErro} className="text-xs text-red-600">
          {estado?.erro}
        </p>
      )}
    </div>
  )
}

const OPCOES_MODALIDADE: { valor: Modalidade; rotulo: string }[] = [
  { valor: 'presencial', rotulo: 'Só presencial' },
  { valor: 'online', rotulo: 'Só online' },
  { valor: 'ambos', rotulo: 'Presencial e online (quem agenda escolhe)' },
]

export function CasaForm({ info, whatsappDisponivel = false }: { info: InfoCasa; whatsappDisponivel?: boolean }) {
  const [estado, action] = useActionState(salvarInfoCasa, null)
  const { termos } = info.identidade
  const [modalidade, setModalidade] = useState<Modalidade>(info.modalidade)

  return (
    <AdminCard>
      <AdminCardBody>
        <FormSemReset action={action} className="space-y-5">
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">Onde fica</legend>
            <Campo nome="endereco" rotulo="Endereço" valor={info.endereco} estado={estado} maxLength={300}
              placeholder="Rua, número, bairro, cidade" />
            <Campo nome="link_mapa" rotulo="Link do mapa" valor={info.linkMapa} estado={estado} maxLength={500}
              tipo="url" placeholder="https://maps.app.goo.gl/..."
              ajuda="No Google Maps, abra o endereço, toque em Compartilhar e copie o link." />
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">Presencial ou online</legend>
            <div role="radiogroup" aria-labelledby="modalidade-rotulo" className="space-y-2">
              <p id="modalidade-rotulo" className="text-sm font-medium">Como você atende</p>
              {OPCOES_MODALIDADE.map((opcao) => (
                <div key={opcao.valor} className="flex items-start gap-3">
                  <input
                    id={`modalidade-${opcao.valor}`}
                    name="modalidade"
                    type="radio"
                    value={opcao.valor}
                    defaultChecked={info.modalidade === opcao.valor}
                    onChange={() => setModalidade(opcao.valor)}
                    className="mt-0.5 h-5 w-5 flex-shrink-0 accent-brand-dark"
                  />
                  <Label htmlFor={`modalidade-${opcao.valor}`} className="font-normal leading-relaxed">
                    {opcao.rotulo}
                  </Label>
                </div>
              ))}
            </div>
            {/* Só presencial: o campo some, mas o link fica guardado para quando voltar a atender online */}
            <div className={cn(modalidade === 'presencial' && 'hidden')}>
              <Campo nome="link_sala" rotulo="Link da sala online" valor={info.linkSala} estado={estado}
                maxLength={500} tipo={modalidade === 'presencial' ? 'text' : 'url'} placeholder="https://meet.google.com/..."
                ajuda={`O link fixo da sua sala no Google Meet, no Zoom ou em outro serviço. Vai no e-mail de confirmação e no lembrete de quem marcou online. Cada ${termos.profissional} pode ter o próprio link na página de ${termos.profissionais}.`} />
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">Agenda no Google ou no celular</legend>
            <div className="flex items-start gap-3">
              <input
                id="agenda_detalhada"
                name="agenda_detalhada"
                type="checkbox"
                value="sim"
                defaultChecked={info.agendaDetalhada}
                className="mt-0.5 h-5 w-5 flex-shrink-0 accent-brand-dark"
              />
              <Label htmlFor="agenda_detalhada" className="font-normal leading-relaxed">
                Mostrar nome completo, telefone e observações nos compromissos da agenda do Google ou do celular
              </Label>
            </div>
            <p className="text-xs text-gray-500 -mt-2">
              {`Com a opção desmarcada, cada compromisso mostra só o horário e o primeiro nome de quem marcou. É o mais discreto, porque a agenda do celular costuma aparecer na tela de bloqueio e fica à vista de quem tem acesso ao aparelho. Os links para assinar estão no fim desta página.`}
            </p>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">Contato</legend>
            <Campo nome="email_contato" rotulo="E-mail de contato" valor={info.emailContato} estado={estado}
              maxLength={254} tipo="email" />
            <Campo nome="telefone_contato" rotulo="Telefone de contato" valor={info.telefoneContato} estado={estado}
              maxLength={30} tipo="tel" placeholder="(11) 99999-9999"
              ajuda="Se for celular com WhatsApp, a página de Privacidade mostra um link para conversar por lá." />
            <Campo nome="email_repasse" rotulo="Repassar mensagens do e-mail de contato para" valor={info.emailRepasse}
              estado={estado} maxLength={254} tipo="email" placeholder="alguem@gmail.com"
              ajuda="Só vale se o e-mail de contato for do domínio do site e o recebimento estiver ligado no Resend. As mensagens chegam neste endereço; responder vai direto para quem escreveu. Não aparece no site." />
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">Para quem agenda</legend>
            <Campo nome="orientacoes" rotulo="Orientações para o atendimento" valor={info.orientacoes} estado={estado}
              maxLength={2000} linhas={5}
              ajuda="Ex.: chegar 15 minutos antes, roupa clara, o que trazer, como funciona o atendimento." />
            <Campo nome="politica_cancelamento" rotulo="Cancelamentos e atrasos" valor={info.politicaCancelamento}
              estado={estado} maxLength={1000} linhas={3}
              ajuda="Ex.: cancele com antecedência pelo link do e-mail; atrasos acima de 15 minutos..." />
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">Avisos pelo WhatsApp</legend>
            {!whatsappDisponivel && (
              <p className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded px-3 py-2">
                O envio pelo WhatsApp ainda está sendo ativado na plataforma. Você já pode deixar tudo
                configurado: os avisos começam a sair assim que ele estiver pronto.
              </p>
            )}
            <div className="flex items-start gap-3">
              <input
                id="whatsapp_avisos"
                name="whatsapp_avisos"
                type="checkbox"
                value="sim"
                defaultChecked={info.whatsappAvisos}
                className="mt-0.5 h-5 w-5 flex-shrink-0 accent-brand-dark"
              />
              <Label htmlFor="whatsapp_avisos" className="font-normal leading-relaxed">
                Enviar os avisos de agendamento também pelo WhatsApp
              </Label>
            </div>
            <p className="text-xs text-gray-500 -mt-2">
              {`O formulário passa a perguntar se a pessoa quer receber pelo WhatsApp. Quem marcar recebe confirmação, lembrete da véspera, mudança de horário e cancelamento. Os e-mails continuam iguais.`}
            </p>
            <Campo nome="whatsapp_dono" rotulo="Celular que recebe os avisos do negócio" valor={info.whatsappDono}
              estado={estado} maxLength={30} tipo="tel" placeholder="(11) 99999-9999"
              ajuda="Recebe pelo WhatsApp os avisos de novo pedido, remarcação e cancelamento. Vazio = só por e-mail. Não aparece no site." />
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">Privacidade (LGPD)</legend>
            <Campo nome="responsavel_dados" rotulo="Responsável pelos dados" valor={info.responsavelDados} estado={estado}
              maxLength={200}
              ajuda={`Nome (e CNPJ, se houver) de quem responde pelos dados dos ${termos.clientes}. Aparece na página de Privacidade.`} />
          </fieldset>

          {estado?.erro && !estado.campo && (
            <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
              {estado.erro}
            </p>
          )}
          {estado?.ok && (
            <p role="status" className="flex items-center gap-2 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4" /> Informações salvas.
            </p>
          )}

          <BotaoSalvar />
        </FormSemReset>
      </AdminCardBody>
    </AdminCard>
  )
}
