// Cartão "Primeiros passos" da Visão geral: some quando os três passos estão feitos.
import Link from 'next/link'
import { Check, ChevronRight } from 'lucide-react'
import type { Passo } from '@/lib/queries/primeiros-passos'
import { cn } from '@/lib/utils/cn'

export function PrimeirosPassos({ passos }: { passos: Passo[] }) {
  const feitos = passos.filter((p) => p.feito).length
  if (feitos === passos.length) return null
  return (
    <section aria-labelledby="primeiros-passos" className="rounded-xl border border-brand/20 bg-white p-4">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="primeiros-passos" className="font-serif text-lg font-bold text-brand-dark">
          Primeiros passos
        </h2>
        <p className="text-sm text-gray-600">
          {feitos} de {passos.length} feitos
        </p>
      </div>
      <div
        className="mt-2 h-1.5 overflow-hidden rounded-full bg-gray-100"
        role="progressbar"
        aria-label="Primeiros passos feitos"
        aria-valuemin={0}
        aria-valuemax={passos.length}
        aria-valuenow={feitos}
      >
        <div className="h-full rounded-full bg-brand" style={{ width: `${(feitos / passos.length) * 100}%` }} />
      </div>
      <ol className="mt-3 space-y-1">
        {passos.map((p, i) => (
          <li key={p.id}>
            <Link
              href={p.href}
              className={cn(
                'flex min-h-11 items-center gap-3 rounded-lg px-2 py-2 hover:bg-brand-light',
                p.feito && 'text-gray-500'
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full border text-sm font-semibold',
                  p.feito ? 'border-brand bg-brand text-white' : 'border-brand/40 text-brand-dark'
                )}
                aria-hidden="true"
              >
                {p.feito ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className={cn('block text-sm font-medium', p.feito ? 'line-through' : 'text-gray-900')}>
                  {p.titulo}
                  <span className="sr-only">{p.feito ? ' (feito)' : ' (a fazer)'}</span>
                </span>
                {!p.feito && <span className="block text-sm text-gray-600">{p.descricao}</span>}
              </span>
              {!p.feito && <ChevronRight className="h-4 w-4 flex-shrink-0 text-gray-400" aria-hidden="true" />}
            </Link>
          </li>
        ))}
      </ol>
    </section>
  )
}
