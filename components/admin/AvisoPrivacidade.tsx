// Aviso no painel enquanto faltar o responsável pelos dados ou o e-mail de contato
// (tela "Informações do negócio"). Sem eles, a página de Privacidade fica com o texto genérico.
import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import type { InfoCasa } from '@/lib/queries/casa'

interface Pendencia {
  campo: 'responsavel_dados' | 'email_contato'
  rotulo: string
}

/** Campos da Privacidade (LGPD) ainda em branco, na ordem em que aparecem no formulário. */
export function pendenciasPrivacidade(info: InfoCasa): Pendencia[] {
  const pendencias: Pendencia[] = []
  if (!info.emailContato?.trim()) pendencias.push({ campo: 'email_contato', rotulo: 'o e-mail de contato' })
  if (!info.responsavelDados?.trim()) pendencias.push({ campo: 'responsavel_dados', rotulo: 'o responsável pelos dados' })
  return pendencias
}

export function AvisoPrivacidade({ info }: { info: InfoCasa }) {
  const pendencias = pendenciasPrivacidade(info)
  if (pendencias.length === 0) return null

  const faltam = pendencias.map((p) => p.rotulo).join(' e ')
  return (
    <div
      role="alert"
      className="mb-6 flex items-start gap-3 rounded-lg border border-amber-200 border-l-4 border-l-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-800"
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <p>
        A página de Privacidade está incompleta: falta preencher {faltam}.{' '}
        <Link href={`/admin/negocio#${pendencias[0].campo}`} className="font-medium underline underline-offset-2">
          Preencher em Informações do negócio
        </Link>
      </p>
    </div>
  )
}
