// Mostra qual negócio está aberto no painel e, para quem administra mais de um
// (ou é da plataforma), deixa trocar. Funciona sem JavaScript (form comum).

import { abrirNoPainel } from '@/lib/actions/negocios'
import type { NegocioDoPainel } from '@/lib/negocio/membros'

interface Props {
  negocios: NegocioDoPainel[]
  abertoId: string
  className?: string
}

export function TrocaNegocio({ negocios, abertoId, className }: Props) {
  const aberto = negocios.find((n) => n.id === abertoId)
  if (negocios.length <= 1) {
    return aberto ? (
      <p className={`min-w-0 text-xs text-gray-500 ${className ?? ''}`}>
        <span className="sr-only">Negócio aberto no painel: </span>
        <span className="block truncate text-sm font-medium text-[#1E3833]/80" title={aberto.nome}>
          {aberto.nome}
        </span>
      </p>
    ) : null
  }
  return (
    <form action={abrirNoPainel} className={`flex items-center gap-2 ${className ?? ''}`}>
      <label htmlFor="troca-negocio" className="sr-only">
        Negócio aberto no painel
      </label>
      <select
        id="troca-negocio"
        name="negocio_id"
        key={abertoId}
        defaultValue={abertoId}
        className="min-w-0 flex-1 h-8 rounded-md border border-input bg-background px-2 text-sm"
      >
        {negocios.map((n) => (
          <option key={n.id} value={n.id}>
            {n.nome}
            {n.exportarAte ? ' (só exportação)' : n.ativo ? '' : ' (desligado)'}
          </option>
        ))}
      </select>
      <button type="submit" className="shrink-0 text-xs font-medium text-brand hover:underline">
        Abrir
      </button>
    </form>
  )
}
