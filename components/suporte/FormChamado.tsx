'use client'

// Formulário "Relatar problema": no painel (e-mail vem da sessão) e nas páginas
// públicas (nome e e-mail opcionais). A imagem da tela é opcional e é reduzida no
// navegador antes do envio (components/suporte/reduzirImagem.ts).

import { useActionState, useEffect, useRef, useState, useTransition, type FormEvent } from 'react'
import { CheckCircle2, ImagePlus, Loader2, X } from 'lucide-react'
import { abrirChamadoPagina, abrirChamadoPainel, type EstadoFormChamado } from '@/lib/actions/chamados'
import { CampoIsca } from '@/components/shared/CampoIsca'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { PRAZO_RESPOSTA } from '@/lib/suporte/chamados'
import { reduzirImagem } from './reduzirImagem'

type Props =
  | { origem: 'painel'; emailDaSessao: string; pagina?: string | null }
  | { origem: 'pagina'; negocio?: string | null; pagina?: string | null }

export function FormChamado(props: Props) {
  const [estado, despachar] = useActionState<EstadoFormChamado, FormData>(
    props.origem === 'painel' ? abrirChamadoPainel : abrirChamadoPagina,
    null
  )
  const [enviando, iniciar] = useTransition()
  const [preparando, setPreparando] = useState(false)
  const [erroImagem, setErroImagem] = useState<string | null>(null)
  const [imagem, setImagem] = useState<{ arquivo: File; url: string } | null>(null)
  const arquivoRef = useRef<HTMLInputElement>(null)

  useEffect(() => () => {
    if (imagem) URL.revokeObjectURL(imagem.url)
  }, [imagem])

  async function escolherImagem(arquivo: File | undefined) {
    setErroImagem(null)
    if (!arquivo) return
    setPreparando(true)
    const reduzida = await reduzirImagem(arquivo)
    setPreparando(false)
    if (arquivoRef.current) arquivoRef.current.value = ''
    if (!reduzida) {
      setErroImagem('Não conseguimos abrir essa imagem. Tente outra, em JPG, PNG ou WebP.')
      return
    }
    setImagem({ arquivo: reduzida, url: URL.createObjectURL(reduzida) })
  }

  function enviar(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const dados = new FormData(e.currentTarget)
    dados.delete('arquivo')
    // No painel, a página onde o problema apareceu é a anterior (se for do próprio site)
    if (props.origem === 'painel' && !props.pagina && document.referrer) {
      try {
        const anterior = new URL(document.referrer)
        if (anterior.origin === window.location.origin) dados.set('pagina', anterior.pathname)
      } catch {
        // endereço anterior inválido: fica sem página
      }
    }
    if (imagem) dados.set('print', imagem.arquivo)
    iniciar(() => despachar(dados))
  }

  if (estado && 'ok' in estado) {
    return (
      <div role="status" className="space-y-2 rounded-lg border border-brand-muted/30 bg-brand-light p-4 text-sm text-brand-dark">
        <p className="flex items-center gap-2 font-semibold">
          <CheckCircle2 className="h-5 w-5" aria-hidden="true" /> Chamado {estado.numero} aberto
        </p>
        <p>
          {estado.comEmail
            ? `Enviamos a confirmação para o seu e\u2011mail. A resposta chega em ${PRAZO_RESPOSTA}.`
            : 'Agradecemos o aviso. Como você não deixou e\u2011mail, não teremos como responder, mas vamos verificar o problema.'}
        </p>
        {props.origem === 'pagina' && props.pagina ? (
          <p>
            <a href={props.pagina} className="inline-flex min-h-11 items-center font-medium underline underline-offset-2">
              Voltar para a página de onde você veio
            </a>
          </p>
        ) : null}
      </div>
    )
  }

  const valores = estado && 'erro' in estado ? estado.valores : null
  // Erro da descrição aparece junto do campo; os outros, no fim do formulário
  const erroDescricao = estado && 'erro' in estado && estado.campo === 'descricao' ? estado.erro : null
  const ocupado = enviando || preparando

  return (
    <form onSubmit={enviar} className="space-y-4" noValidate>
      <CampoIsca />
      <input type="hidden" hidden name="pagina" value={props.pagina ?? ''} />
      {props.origem === 'pagina' ? <input type="hidden" hidden name="negocio" value={props.negocio ?? ''} /> : null}

      <div className="space-y-1.5">
        <Label htmlFor="descricao">O que aconteceu?</Label>
        <Textarea
          id="descricao"
          name="descricao"
          required
          minLength={10}
          maxLength={3000}
          rows={5}
          defaultValue={valores?.descricao}
          autoFocus={Boolean(erroDescricao)}
          aria-invalid={erroDescricao ? true : undefined}
          className={erroDescricao ? 'border-red-600 focus-visible:ring-red-600' : undefined}
          aria-describedby={erroDescricao ? 'erro-descricao ajuda-descricao' : 'ajuda-descricao'}
          placeholder="Ex.: cliquei em “Confirmar horário” e a página não parou de carregar."
        />
        <p id="ajuda-descricao" className="text-xs text-gray-600">
          Conte o que você tentou fazer e o que apareceu na tela (mínimo de 10 caracteres). Não inclua dados de saúde
          nem informações de outras pessoas.
        </p>
        {erroDescricao ? (
          <p id="erro-descricao" role="alert" className="text-sm text-red-700">
            {erroDescricao}
          </p>
        ) : null}
      </div>

      {props.origem === 'pagina' ? (
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="nome">Seu nome (opcional)</Label>
            <Input id="nome" name="nome" maxLength={120} autoComplete="name" defaultValue={valores?.nome} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="email">Seu e-mail (opcional)</Label>
            <Input
              id="email"
              name="email"
              type="email"
              maxLength={200}
              autoComplete="email"
              inputMode="email"
              defaultValue={valores?.email}
              aria-describedby="ajuda-email"
            />
            <p id="ajuda-email" className="text-xs text-gray-600">
              Usamos só para responder a você.
            </p>
          </div>
        </div>
      ) : (
        <p className="text-sm text-gray-600">
          A resposta vai para <strong className="font-medium text-gray-900">{props.emailDaSessao}</strong>.
        </p>
      )}

      <div className="space-y-2">
        <p className="text-sm font-medium text-gray-900">Imagem da tela (opcional)</p>
        {imagem ? (
          <div className="flex items-start gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={imagem.url} alt="Imagem da tela escolhida" className="h-24 w-auto rounded border object-contain" />
            <Button type="button" variant="outline" className="min-h-11" onClick={() => setImagem(null)}>
              <X className="mr-1 h-4 w-4" aria-hidden="true" /> Remover imagem
            </Button>
          </div>
        ) : (
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md border border-dashed border-brand-muted/60 px-4 py-2 text-sm text-brand-dark hover:bg-brand-light focus-within:ring-2 focus-within:ring-ring">
            {preparando ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <ImagePlus className="h-4 w-4" aria-hidden="true" />
            )}
            {preparando ? 'Preparando a imagem…' : 'Escolher imagem'}
            <input
              ref={arquivoRef}
              type="file"
              name="arquivo"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(e) => escolherImagem(e.target.files?.[0])}
            />
          </label>
        )}
        <p className="text-xs text-gray-600">
          Antes de enviar, confira se a imagem não mostra nomes, telefones ou outros dados pessoais.
        </p>
        {erroImagem ? (
          <p role="alert" className="text-sm text-red-700">
            {erroImagem}
          </p>
        ) : null}
      </div>

      {estado && 'erro' in estado && !erroDescricao ? (
        <p role="alert" className="text-sm text-red-700">
          {estado.erro}
        </p>
      ) : null}

      <Button type="submit" disabled={ocupado} className="bg-brand hover:bg-brand-hover">
        {enviando ? <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> : null}
        Enviar chamado
      </Button>
    </form>
  )
}
