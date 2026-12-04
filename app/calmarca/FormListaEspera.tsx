'use client'

import { useActionState } from 'react'
import { CheckCircle2, Loader2 } from 'lucide-react'
import { entrarNaListaDeEspera, type EstadoListaEspera } from '@/lib/actions/lista-espera'
import { EMAIL_LGPD } from '@/lib/termos/versao'

const campo =
  'w-full rounded-lg border border-[#C9D8D1] bg-white px-3.5 py-2.5 text-[15px] text-[#1E3833] placeholder:text-[#6B857D] focus:border-[#2F5D55] focus:outline-none focus:ring-2 focus:ring-[#2F5D55]/20'
const rotulo = 'block text-sm font-medium text-[#1E3833] mb-1.5'

/** Campos que voltam preenchidos quando o envio falha. */
const CAMPOS = ['nome', 'email', 'whatsapp', 'atividade', 'cidade', 'formato', 'consentimento', 'novidades'] as const

export const MENSAGEM_PAGINA_DESATUALIZADA =
  'O site foi atualizado enquanto esta página estava aberta. Recarregue a página e envie de novo.'

/**
 * Chama a inscrição no servidor. Se o site foi atualizado depois que a página
 * abriu, o servidor não reconhece mais o envio e a chamada falha: em vez da
 * página de erro, a pessoa vê o aviso para recarregar, com o que digitou.
 */
async function enviarInscricao(estado: EstadoListaEspera, formData: FormData): Promise<EstadoListaEspera> {
  try {
    return await entrarNaListaDeEspera(estado, formData)
  } catch {
    const valores = Object.fromEntries(CAMPOS.map((c) => [c, String(formData.get(c) ?? '')]))
    return { erro: MENSAGEM_PAGINA_DESATUALIZADA, valores, recarregar: true }
  }
}

export function FormListaEspera() {
  const [estado, enviar, enviando] = useActionState<EstadoListaEspera, FormData>(enviarInscricao, null)

  if (estado && 'ok' in estado) {
    return (
      <div role="status" className="rounded-2xl bg-white p-8 text-center shadow-sm ring-1 ring-[#C9D8D1]">
        <CheckCircle2 className="mx-auto h-10 w-10 text-[#2F5D55]" aria-hidden />
        <p className="mt-4 font-serif text-2xl text-[#1E3833]">
          {estado.nome ? `Obrigado, ${estado.nome}!` : 'Obrigado!'}
        </p>
        <p className="mt-2 text-[#4A6660]">
          Você está na lista. Vamos falar com você por e-mail ou WhatsApp quando o seu convite estiver pronto.
        </p>
      </div>
    )
  }

  const v = estado && 'erro' in estado ? estado.valores : {}

  return (
    // A chave nova remonta o formulário com o que a pessoa digitou (o React limpa o form ao enviar)
    <form key={JSON.stringify(estado)} action={enviar} className="space-y-4 rounded-2xl bg-white p-6 shadow-sm ring-1 ring-[#C9D8D1] sm:p-8" noValidate>
      {/* Só robôs preenchem este campo */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Site
          <input type="text" name="site" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <div>
        <label htmlFor="le-nome" className={rotulo}>Seu nome</label>
        <input id="le-nome" name="nome" defaultValue={v.nome} required autoComplete="name" className={campo} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="le-email" className={rotulo}>E-mail</label>
          <input id="le-email" name="email" defaultValue={v.email} type="email" required autoComplete="email" className={campo} />
        </div>
        <div>
          <label htmlFor="le-whatsapp" className={rotulo}>
            WhatsApp <span className="font-normal text-[#4F6B64]">(opcional)</span>
          </label>
          <input
            id="le-whatsapp"
            name="whatsapp" defaultValue={v.whatsapp}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="(31) 99999-9999"
            className={campo}
          />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="le-atividade" className={rotulo}>O que você faz</label>
          <input
            id="le-atividade"
            name="atividade" defaultValue={v.atividade}
            required
            placeholder="Ex.: psicóloga, reikiano"
            className={campo}
          />
        </div>
        <div>
          <label htmlFor="le-cidade" className={rotulo}>
            Cidade <span className="font-normal text-[#4F6B64]">(opcional)</span>
          </label>
          <input id="le-cidade" name="cidade" defaultValue={v.cidade} autoComplete="address-level2" className={campo} />
        </div>
      </div>

      <fieldset>
        <legend className={rotulo}>Como você atende</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          {[
            { valor: 'sozinho', texto: 'Atendo sozinho(a)' },
            { valor: 'espaco', texto: 'Tenho um espaço com mais gente' },
          ].map((o) => (
            <label
              key={o.valor}
              className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#C9D8D1] px-3.5 py-2.5 text-[15px] text-[#1E3833] has-[:checked]:border-[#2F5D55] has-[:checked]:bg-[#EEF4F1]"
            >
              <input type="radio" name="formato" value={o.valor} defaultChecked={v.formato === o.valor} required className="accent-[#2F5D55]" />
              {o.texto}
            </label>
          ))}
        </div>
      </fieldset>

      <label className="flex items-start gap-3 text-sm text-[#4A6660]">
        <input type="checkbox" name="consentimento" value="sim" defaultChecked={v.consentimento === 'sim'} required className="mt-0.5 h-5 w-5 shrink-0 accent-[#2F5D55]" />
        <span>
          Autorizo a Calmarca a guardar estes dados e entrar em contato comigo sobre o convite. Para pedir a exclusão,
          é só escrever para{' '}
          <a href={`mailto:${EMAIL_LGPD}`} className="underline underline-offset-2">{EMAIL_LGPD}</a>.
        </span>
      </label>

      <label className="flex items-start gap-3 text-sm text-[#4A6660]">
        <input
          type="checkbox"
          name="novidades"
          value="sim"
          defaultChecked={v.novidades === 'sim'}
          className="mt-0.5 h-5 w-5 shrink-0 accent-[#2F5D55]"
        />
        <span>
          Quero receber novidades da Calmarca por e-mail <span className="text-[#4F6B64]">(opcional)</span>. Posso
          deixar de receber quando quiser, pelo link no rodapé de cada mensagem.
        </span>
      </label>

      {estado && 'erro' in estado ? (
        <p role="alert" className="rounded-lg bg-[#FBEDE8] px-3.5 py-2.5 text-sm text-[#8A3B22]">
          {estado.erro}
          {'recarregar' in estado && estado.recarregar ? (
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 block font-semibold underline underline-offset-2"
            >
              Recarregar a página
            </button>
          ) : null}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={enviando}
        className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#2F5D55] px-5 py-3.5 font-semibold text-white transition-colors hover:bg-[#244A43] disabled:opacity-70"
      >
        {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : null}
        Quero meu convite
      </button>
    </form>
  )
}
