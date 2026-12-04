'use client'

// Campos de data e hora sempre no formato brasileiro (dd/mm/aaaa e 24 horas).
// O <input type="date"> do navegador segue o idioma do aparelho: num navegador em
// inglês ele mostra mm/dd/yyyy e AM/PM. Aqui a pessoa digita (ou escolhe no
// calendário do navegador, pelo botão) e o formulário recebe o mesmo valor do campo
// nativo: data em aaaa-mm-dd e hora em hh:mm.

import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import { CalendarDays } from 'lucide-react'
import { cn } from '@/lib/utils/cn'

const CLASSE_CAMPO =
  'flex h-11 w-full rounded-md border border-input bg-background px-3 py-2 text-base md:text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50'

/** "2026-12-09" vira "09/12/2026"; o que não for data vira "". */
export function isoParaBr(iso: string | null | undefined): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '')
  return m ? `${m[3]}/${m[2]}/${m[1]}` : ''
}

/** "09/12/2026" vira "2026-12-09"; data incompleta ou inexistente (31/02) vira "". */
export function brParaIso(br: string): string {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(br)
  if (!m) return ''
  const [dia, mes, ano] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const data = new Date(Date.UTC(ano, mes - 1, dia))
  if (data.getUTCFullYear() !== ano || data.getUTCMonth() !== mes - 1 || data.getUTCDate() !== dia) return ''
  return `${m[3]}-${m[2]}-${m[1]}`
}

/**
 * Completa com zero o grupo de um dígito que a pessoa fechou com o separador:
 * "9/12" vira "0912" e "9:30" vira "0930". Sobram só os dígitos.
 */
function digitosComZero(texto: string, separador: string): string {
  const grupos = texto.split(separador)
  return grupos
    .map((g, i) => {
      const d = g.replace(/\D/g, '')
      return i < grupos.length - 1 && d.length === 1 ? `0${d}` : d
    })
    .join('')
}

/** Põe as barras enquanto a pessoa digita: "0912" vira "09/12" e "9/12" vira "09/12". */
export function mascaraData(texto: string): string {
  const d = digitosComZero(texto, '/').slice(0, 8)
  if (d.length <= 2) return d
  if (d.length <= 4) return `${d.slice(0, 2)}/${d.slice(2)}`
  return `${d.slice(0, 2)}/${d.slice(2, 4)}/${d.slice(4)}`
}

/** Põe os dois-pontos enquanto a pessoa digita: "0930" e "9:30" viram "09:30". */
export function mascaraHora(texto: string): string {
  const d = digitosComZero(texto, ':').slice(0, 4)
  if (d.length <= 2) return d
  return `${d.slice(0, 2)}:${d.slice(2)}`
}

/** Limpa o campo quando o formulário em volta é limpo (form.reset()). */
function useAoLimparFormulario(ref: React.RefObject<HTMLInputElement | null>, limpar: () => void) {
  const limparRef = useRef(limpar)
  useEffect(() => {
    limparRef.current = limpar
  })
  useEffect(() => {
    const form = ref.current?.form
    if (!form) return
    const aoLimpar = () => limparRef.current()
    form.addEventListener('reset', aoLimpar)
    return () => form.removeEventListener('reset', aoLimpar)
  }, [ref])
}

interface CampoDataProps {
  id?: string
  /** Nome enviado no formulário, com a data em aaaa-mm-dd */
  name?: string
  defaultValue?: string | null
  /** Valor controlado (aaaa-mm-dd); use com onChange */
  value?: string
  /** Recebe a data em aaaa-mm-dd quando fica completa, ou "" quando o campo é apagado */
  onChange?: (iso: string) => void
  required?: boolean
  className?: string
  'aria-label'?: string
}

export function CampoData({ id, name, defaultValue, value, onChange, required, className, ...aria }: CampoDataProps) {
  const controlado = value !== undefined
  const [texto, setTexto] = useState(() => isoParaBr(controlado ? value : defaultValue))
  const campoRef = useRef<HTMLInputElement>(null)
  const seletorRef = useRef<HTMLInputElement>(null)

  // Valor controlado mudou por fora (ex.: filtros limpos)
  const [ultimoValor, setUltimoValor] = useState(value)
  if (controlado && value !== ultimoValor) {
    setUltimoValor(value)
    setTexto(isoParaBr(value))
  }

  useAoLimparFormulario(campoRef, () => setTexto(isoParaBr(defaultValue)))

  const iso = brParaIso(texto)

  // Data digitada que não existe (ex.: 31/02): o navegador avisa ao enviar
  useEffect(() => {
    campoRef.current?.setCustomValidity(texto.length === 10 && !iso ? 'Essa data não existe. Confira o dia e o mês.' : '')
  }, [texto, iso])

  function mudar(novo: string) {
    setTexto(novo)
    const novoIso = brParaIso(novo)
    if (novoIso || novo === '') onChange?.(novoIso)
  }

  function abrirCalendario() {
    const seletor = seletorRef.current
    if (!seletor) return
    seletor.value = iso
    try {
      seletor.showPicker()
    } catch {
      seletor.click()
    }
  }

  return (
    <div className={cn('relative h-11', className)}>
      <input
        ref={campoRef}
        id={id}
        type="text"
        inputMode="numeric"
        autoComplete="off"
        placeholder="dd/mm/aaaa"
        maxLength={10}
        pattern="\d{2}/\d{2}/\d{4}"
        title="Data no formato dd/mm/aaaa (ex.: 09/12/2026)"
        required={required}
        value={texto}
        onChange={(e: ChangeEvent<HTMLInputElement>) => mudar(mascaraData(e.target.value))}
        className={cn(CLASSE_CAMPO, 'h-full pr-10')}
        {...aria}
      />
      {name ? <input type="hidden" name={name} value={iso} /> : null}
      <button
        type="button"
        onClick={abrirCalendario}
        className="absolute inset-y-0 right-0 flex w-10 items-center justify-center text-gray-400 hover:text-brand"
        aria-label="Escolher a data no calendário"
      >
        <CalendarDays className="h-4 w-4" aria-hidden="true" />
      </button>
      {/* Só abre o calendário do navegador; o valor escolhido volta para o campo de texto */}
      <input
        ref={seletorRef}
        type="date"
        tabIndex={-1}
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 right-0 h-0 w-0 opacity-0"
        onChange={(e) => mudar(isoParaBr(e.target.value))}
      />
    </div>
  )
}

interface CampoHoraProps {
  id?: string
  name: string
  defaultValue?: string | null
  required?: boolean
  className?: string
}

/** Hora em 24 horas (hh:mm), igual em qualquer idioma do navegador. */
export function CampoHora({ id, name, defaultValue, required, className }: CampoHoraProps) {
  const inicial = defaultValue?.slice(0, 5) ?? ''
  const [texto, setTexto] = useState(inicial)
  const campoRef = useRef<HTMLInputElement>(null)
  useAoLimparFormulario(campoRef, () => setTexto(inicial))

  return (
    <input
      ref={campoRef}
      id={id}
      name={name}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      placeholder="hh:mm"
      maxLength={5}
      pattern="([01]\d|2[0-3]):[0-5]\d"
      title="Hora no formato hh:mm, de 00:00 a 23:59 (ex.: 14:30)"
      required={required}
      value={texto}
      onChange={(e) => setTexto(mascaraHora(e.target.value))}
      className={cn(CLASSE_CAMPO, className)}
    />
  )
}
