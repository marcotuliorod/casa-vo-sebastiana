// Símbolo da Calmarca (a "folha que confirma"), desenhado direto na página para
// acompanhar o tamanho do texto. O mesmo desenho está em public/icones/calmarca-simbolo.svg.
import { cn } from '@/lib/utils/cn'

export function SimboloCalmarca({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true" focusable="false" className={cn('h-[1em] w-[1em] shrink-0', className)}>
      <path d="M10 54C10 27 27 10 54 10C54 37 37 54 10 54Z" fill="#2F5D55" />
      <path
        d="M21 33l8 8 15-17"
        fill="none"
        stroke="#F7F4EE"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
