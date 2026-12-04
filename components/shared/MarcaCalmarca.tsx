// Nome da Calmarca com o símbolo, como na página de apresentação e nas páginas legais.
import { SimboloCalmarca } from '@/components/shared/SimboloCalmarca'

/** "Calma" em destaque e "rca" mais leve: ajuda a ler "calma + marca", não "cal-marca". */
export function MarcaCalmarca({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-[0.3em] font-serif tracking-tight ${className}`}>
      <SimboloCalmarca className="h-[1.15em] w-[1.15em]" />
      <span>
        <span className="font-semibold">calma</span>
        <span className="font-normal opacity-60">rca</span>
      </span>
    </span>
  )
}
