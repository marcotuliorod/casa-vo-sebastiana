'use client'

import { useActionState, useState } from 'react'
import { FormSemReset, useFormPending } from '@/components/shared/FormSemReset'
import {
  enviarIcone,
  enviarImagemCompartilhar,
  enviarLogo,
  removerIcone,
  removerImagemCompartilhar,
  removerLogo,
  salvarIdentidade,
  type EstadoFormLogo,
} from '@/lib/actions/identidade'
import type { DadosDoNegocio } from '@/lib/queries/negocio'
import { TERMOS_PADRAO } from '@/lib/negocio/identidade'
import { COR_CALMARCA, normalizarCor } from '@/lib/negocio/cores'
import { Input } from '@/components/ui/input'
import type { EstadoFormIdentidade } from '@/lib/actions/identidade'
import { cn } from '@/lib/utils/cn'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { AdminCard, AdminCardBody } from '@/components/admin/AdminCard'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { BotaoSalvar, Campo } from './CasaForm'

const classeSelect =
  'w-full h-9 rounded-md border border-input bg-background px-3 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring'

export function IdentidadeForm({ dados }: { dados: DadosDoNegocio }) {
  const [estado, action] = useActionState(salvarIdentidade, null)

  return (
    <AdminCard>
      <AdminCardBody>
        <FormSemReset action={action} className="space-y-5">
          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">Nome e apresentação</legend>
            <Campo nome="nome" rotulo="Nome do negócio" valor={dados.nome} estado={estado} maxLength={120} />
            <Campo nome="apelido" rotulo="Forma curta (opcional)" valor={dados.apelido} estado={estado} maxLength={60}
              placeholder="Ex.: Casa, Estúdio"
              ajuda="Usada no meio das frases dos e-mails, como em &quot;confirmado pela Casa&quot;. Vazio: usa o nome inteiro." />
            <div className="space-y-1">
              <Label htmlFor="genero">Como o nome entra nas frases</Label>
              <select id="genero" name="genero" defaultValue={dados.genero} className={classeSelect}>
                <option value="f">Feminino (&quot;agendado na Clínica&quot;)</option>
                <option value="m">Masculino (&quot;agendado no Espaço&quot;)</option>
                <option value="n">Sem artigo (&quot;agendado com Ana Souza Terapias&quot;)</option>
              </select>
            </div>
            <Campo nome="descricao" rotulo="Apresentação" valor={dados.descricao} estado={estado} maxLength={300} linhas={2}
              ajuda="Frase da página inicial e do resultado em buscadores como o Google." />
            <Campo nome="segmento" rotulo="Segmento" valor={dados.segmento} estado={estado} maxLength={60}
              placeholder="Ex.: Terapias integrativas" ajuda="Aparece no rodapé das páginas." />
            <Campo nome="titulo_site" rotulo="Título da aba do navegador" valor={dados.tituloSite} estado={estado}
              maxLength={120} ajuda={`Vazio: "${dados.nome} — Agendamento online".`} />
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">Como vocês chamam as pessoas</legend>
            <p className="text-xs text-gray-500">
              Aparecem no painel, nas páginas e nos e-mails. Vazio: &quot;{TERMOS_PADRAO.profissional}&quot; e
              &quot;{TERMOS_PADRAO.cliente}&quot;.
            </p>
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo nome="termo_profissional" rotulo="Quem atende (uma pessoa)" valor={dados.termoProfissional}
                estado={estado} maxLength={40} placeholder="Ex.: terapeuta" />
              <Campo nome="termo_profissionais" rotulo="Quem atende (várias)" valor={dados.termoProfissionais}
                estado={estado} maxLength={40} placeholder="Ex.: terapeutas" />
              <Campo nome="termo_cliente" rotulo="Quem é atendido (uma pessoa)" valor={dados.termoCliente}
                estado={estado} maxLength={40} placeholder="Ex.: paciente" />
              <Campo nome="termo_clientes" rotulo="Quem é atendido (várias)" valor={dados.termoClientes}
                estado={estado} maxLength={40} placeholder="Ex.: pacientes" />
            </div>
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">Cor</legend>
            <CampoCor valor={dados.corPrincipal} estado={estado} />
          </fieldset>

          <fieldset className="space-y-4">
            <legend className="text-sm font-semibold text-gray-800">E-mails e privacidade</legend>
            <Campo nome="despedida" rotulo="Despedida dos e-mails (opcional)" valor={dados.despedida} estado={estado}
              maxLength={150} placeholder="Ex.: Até breve!" />
            <Campo nome="despedida_profissional" rotulo={`Despedida dos e-mails aos ${dados.termoProfissionais?.trim() || TERMOS_PADRAO.profissionais} (opcional)`}
              valor={dados.despedidaProfissional} estado={estado} maxLength={150} placeholder="Bom trabalho!"
              ajuda="Fecha o aviso de novo atendimento. Vazio: &quot;Bom trabalho!&quot;." />
            <Campo nome="servico_sensivel" rotulo="O agendamento revela algo sensível? (opcional)"
              valor={dados.servicoSensivel} estado={estado} maxLength={150} placeholder="Ex.: acompanhamento psicológico"
              ajuda="Complete a frase &quot;o pedido mostra que você procura ...&quot;. Preencha quando o atendimento revela saúde, religião ou algo parecido: a pessoa confirma que está ciente antes de agendar (LGPD). Vazio: não revela." />
          </fieldset>

          {estado?.erro && !estado.campo && (
            <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
              {estado.erro}
            </p>
          )}
          {estado?.ok && (
            <p role="status" className="flex items-center gap-2 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4" /> Identidade salva.
            </p>
          )}

          <BotaoSalvar />
        </FormSemReset>
      </AdminCardBody>
    </AdminCard>
  )
}

function BotaoEnviar({ texto }: { texto: string }) {
  const pending = useFormPending()
  return (
    <Button type="submit" disabled={pending} className="bg-brand hover:bg-brand-hover">
      {pending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
      {texto}
    </Button>
  )
}

type AcaoImagem = (estado: EstadoFormLogo, formData: FormData) => Promise<EstadoFormLogo>

const IMAGENS = {
  logo: {
    titulo: 'Logo',
    enviar: enviarLogo as AcaoImagem,
    remover: removerLogo,
    vazio: 'Sem logo: as páginas mostram o nome em texto.',
    ajuda: 'PNG, JPG ou WebP de até 300 KB. Fundo transparente e formato mais largo do que alto ficam melhores.',
    ok: 'Logo atualizado.',
    botao: 'Enviar logo',
    tirar: 'Tirar o logo',
    altura: 'h-16',
  },
  icone: {
    titulo: 'Ícone da aba e do celular',
    enviar: enviarIcone as AcaoImagem,
    remover: removerIcone,
    vazio: 'Sem ícone próprio: sai do logo (PNG ou JPG) ou, sem logo, fica o da Calmarca.',
    ajuda: 'PNG ou JPG quadrado, de preferência 512 x 512 pixels, até 300 KB.',
    ok: 'Ícone atualizado. Celulares podem levar alguns dias para trocar o ícone guardado.',
    botao: 'Enviar ícone',
    tirar: 'Tirar o ícone',
    altura: 'h-16 w-16 rounded-lg border',
  },
  compartilhar: {
    titulo: 'Imagem ao compartilhar o link (WhatsApp, redes)',
    enviar: enviarImagemCompartilhar as AcaoImagem,
    remover: removerImagemCompartilhar,
    vazio: 'Sem imagem própria: o sistema monta uma com o logo, o nome e a apresentação.',
    ajuda: 'PNG ou JPG de 1200 x 630 pixels, até 600 KB.',
    ok: 'Imagem atualizada. O WhatsApp pode levar alguns dias para mostrar a nova em links já enviados.',
    botao: 'Enviar imagem',
    tirar: 'Tirar a imagem',
    altura: 'h-24 rounded border',
  },
} as const

/** Envio e troca de uma imagem do negócio (logo, ícone ou imagem de compartilhamento). */
export function ImagemForm({
  tipo,
  atual,
  nome,
}: {
  tipo: keyof typeof IMAGENS
  atual: string | null
  nome: string
}) {
  const t = IMAGENS[tipo]
  const [estado, action] = useActionState(t.enviar, null)

  return (
    <AdminCard>
      <AdminCardBody className="space-y-4">
        <h2 className="text-sm font-semibold text-gray-800">{t.titulo}</h2>
        {atual ? (
          // eslint-disable-next-line @next/next/no-img-element -- prévia simples do arquivo enviado
          <img src={atual} alt={`${t.titulo} atual de ${nome}`} className={cn('w-auto object-contain', t.altura)} />
        ) : (
          <p className="text-sm text-gray-500">{t.vazio}</p>
        )}
        <FormSemReset action={action} limparApos={estado?.ok ? estado : null} className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor={tipo}>Nova imagem</Label>
            <input
              id={tipo}
              name={tipo}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              required
              aria-describedby={`${tipo}-ajuda`}
              className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-md file:border-0 file:bg-gray-100 file:px-3 file:py-2 file:text-sm file:font-medium"
            />
            <p id={`${tipo}-ajuda`} className="text-xs text-gray-500">
              {t.ajuda}
            </p>
          </div>
          {estado?.erro && (
            <p role="alert" className="text-sm text-red-600">
              {estado.erro}
            </p>
          )}
          {estado?.ok && (
            <p role="status" className="flex items-center gap-2 text-sm text-green-700">
              <CheckCircle2 className="h-4 w-4" /> {t.ok}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <BotaoEnviar texto={t.botao} />
          </div>
        </FormSemReset>
        {atual ? (
          <form action={t.remover}>
            <button type="submit" className="text-xs text-red-600 hover:underline">
              {t.tirar}
            </button>
          </form>
        ) : null}
      </AdminCardBody>
    </AdminCard>
  )
}

/** Logo do negócio (mantido com este nome para a tela de identidade). */
export function LogoForm({ logo, nome }: { logo: string | null; nome: string }) {
  return <ImagemForm tipo="logo" atual={logo} nome={nome} />
}

/** Cor principal: o seletor do navegador e o código (#2D69AA) andam juntos. */
function CampoCor({ valor, estado }: { valor: string | null; estado: EstadoFormIdentidade }) {
  const [cor, setCor] = useState(valor ?? '')
  const comErro = estado?.campo === 'cor_principal'
  const amostra = normalizarCor(cor) ?? COR_CALMARCA
  return (
    <div className="space-y-1">
      <Label htmlFor="cor_principal">Cor principal (opcional)</Label>
      <div className="flex items-center gap-3">
        <input
          type="color"
          aria-label="Escolher a cor no seletor"
          value={amostra.toLowerCase()}
          onChange={(e) => setCor(e.target.value.toUpperCase())}
          className="h-9 w-12 cursor-pointer rounded-md border border-input bg-background p-1"
        />
        <Input
          id="cor_principal"
          name="cor_principal"
          value={cor}
          onChange={(e) => setCor(e.target.value)}
          placeholder={COR_CALMARCA}
          maxLength={7}
          aria-invalid={comErro || undefined}
          aria-describedby={comErro ? 'cor_principal-ajuda cor_principal-erro' : 'cor_principal-ajuda'}
          className={cn('max-w-[9rem] font-mono uppercase', comErro && 'border-red-400')}
        />
        <span
          className="rounded-md px-3 py-1.5 text-sm font-medium text-white"
          style={{ backgroundColor: amostra }}
          aria-hidden="true"
        >
          Agendar
        </span>
      </div>
      <p id="cor_principal-ajuda" className="text-xs text-gray-500">
        Botões, links e destaques das páginas de agendamento e dos e-mails. Os tons claros e escuros saem dela. Vazio:
        o verde da Calmarca.
      </p>
      {comErro && (
        <p id="cor_principal-erro" className="text-xs text-red-600">
          {estado?.erro}
        </p>
      )}
    </div>
  )
}
