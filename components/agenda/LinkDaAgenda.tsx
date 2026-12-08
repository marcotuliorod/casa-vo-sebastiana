'use client'

// Link de assinatura da agenda (Google Agenda, iPhone, Outlook), com o passo a passo.
// Usado na página do negócio (agenda inteira), em cada profissional e no portal.

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { CalendarPlus, Check, ChevronDown, Copy, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { linkAssinarNoGoogle, linkWebcal } from '@/lib/agendamento/link-agenda'

interface Props {
  /** https://.../portal/agenda/<código>.ics */
  link: string
  /** Rótulo acessível do campo com o link */
  rotulo: string
  /** Troca o código; sem isso, o botão "Gerar novo link" não aparece */
  gerarNovo?: () => Promise<{ erro?: string }>
}

export function LinkDaAgenda({ link, rotulo, gerarNovo }: Props) {
  const router = useRouter()
  const [copiado, setCopiado] = useState(false)
  const [confirmando, setConfirmando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [gerando, startTransition] = useTransition()

  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(link)
      setCopiado(true)
      setTimeout(() => setCopiado(false), 2500)
    } catch {
      setErro('Não deu para copiar. Selecione o link e copie à mão.')
    }
  }

  const trocar = () => {
    setErro(null)
    startTransition(async () => {
      const resultado = await gerarNovo!()
      if (resultado.erro) setErro(resultado.erro)
      else {
        setConfirmando(false)
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-3">
      <p
        aria-label={rotulo}
        className="break-all select-all rounded-md border border-input bg-gray-50 px-3 py-2 font-mono text-xs text-gray-700"
      >
        {link}
      </p>
      <div className="grid grid-cols-1 gap-2 sm:flex sm:flex-wrap">
        <Button type="button" size="sm" onClick={copiar} className="h-11 sm:h-9 w-full sm:w-auto bg-brand hover:bg-brand-hover">
          {copiado ? <Check className="h-4 w-4 mr-1.5" /> : <Copy className="h-4 w-4 mr-1.5" />}
          {copiado ? 'Link copiado' : 'Copiar link'}
        </Button>
        <Button asChild type="button" size="sm" variant="outline" className="h-11 sm:h-9 w-full sm:w-auto">
          <a href={linkAssinarNoGoogle(link)} target="_blank" rel="noopener noreferrer">
            <CalendarPlus className="h-4 w-4 mr-1.5" />
            Assinar no Google Agenda
          </a>
        </Button>
        <Button asChild type="button" size="sm" variant="outline" className="h-11 sm:h-9 w-full sm:w-auto">
          <a href={linkWebcal(link)}>iPhone, Mac ou Outlook</a>
        </Button>
      </div>

      <details className="group rounded-lg border bg-white px-3 py-2 text-sm text-gray-700">
        <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between font-medium text-gray-800 sm:min-h-0 sm:py-1 [&::-webkit-details-marker]:hidden">
          Como assinar
          <ChevronDown className="h-4 w-4 text-gray-500 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <ol className="mt-2 list-decimal space-y-1.5 pl-5">
          <li>
            <strong>Google Agenda:</strong> no computador, clique em &quot;Assinar no Google Agenda&quot; e confirme. Ou,
            no Google Agenda, vá em &quot;Outras agendas&quot;, &quot;+&quot;, &quot;Do URL&quot; e cole o link. Depois, a agenda
            aparece também no celular.
          </li>
          <li>
            <strong>iPhone, Mac ou Outlook:</strong> toque ou clique em &quot;iPhone, Mac ou Outlook&quot; e confirme a
            assinatura.
          </li>
          <li>
            Os horários novos aparecem sozinhos. O Google costuma atualizar em algumas horas (às vezes leva até um
            dia); o iPhone e o Outlook, em geral, mais rápido.
          </li>
          <li>
            Quem tiver este link vê a agenda. Não compartilhe com mais ninguém.{' '}
            {gerarNovo
              ? 'Se ele vazar, gere um novo: o antigo para de funcionar.'
              : 'Se ele vazar, peça um novo a quem administra a agenda: o antigo para de funcionar.'}
          </li>
        </ol>
      </details>

      {gerarNovo ? (
        confirmando ? (
          <div
            role="group"
            aria-label="Confirmar novo link"
            className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm"
          >
            <span className="w-full text-amber-900">
              O link atual vai parar de funcionar, e quem já assinou vai precisar assinar de novo. Gerar novo link?
            </span>
            <Button type="button" size="sm" variant="outline" disabled={gerando} onClick={trocar} className="h-11 sm:h-9 border-amber-400 bg-white text-amber-900 hover:bg-amber-100">
              {gerando ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}
              Sim, gerar
            </Button>
            <Button type="button" size="sm" variant="outline" className="h-11 sm:h-9 bg-white" onClick={() => setConfirmando(false)}>
              Não
            </Button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmando(true)}
            className="-mx-2 inline-flex min-h-11 items-center gap-1.5 px-2 text-xs font-medium text-gray-500 hover:text-brand sm:min-h-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Gerar novo link
          </button>
        )
      ) : null}

      {erro && (
        <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded px-3 py-2">
          {erro}
        </p>
      )}
    </div>
  )
}
