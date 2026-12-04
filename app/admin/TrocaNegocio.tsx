// Mostra qual negócio está aberto no painel e, para quem administra mais de um
// (ou é da plataforma), deixa trocar. Funciona sem JavaScript (form comum).

import { abrirNoPainel } from '@/lib/actions/negocios'
import type { NegocioDoPainel } from '@/lib/negocio/membros'

interface Props {
  negocios: NegocioDoPainel[]
  abertoId: string
  className?: string
  /** Seletor numa linha e o botão embaixo: no menu lateral, para o nome não ficar cortado */
  empilhado?: boolean
}

export function TrocaNegocio({ negocios, abertoId, className, empilhado = false }: Props) {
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
  // O painel desenha o seletor duas vezes (menu lateral e topo do celular): ids diferentes
  const idSeletor = empilhado ? 'troca-negocio-menu' : 'troca-negocio'
  return (
    <form
      action={abrirNoPainel}
      className={`flex min-w-0 gap-2 ${empilhado ? 'flex-col items-start' : 'items-center'} ${className ?? ''}`}
    >
      <label htmlFor={idSeletor} className="sr-only">
        Negócio aberto no painel
      </label>
      <select
        id={idSeletor}
        name="negocio_id"
        key={abertoId}
        defaultValue={abertoId}
        className={`${empilhado ? 'w-full' : 'min-w-0 flex-1'} h-11 md:h-9 truncate rounded-md border border-input bg-white px-2 text-sm font-medium text-[#1E3833]`}
      >
        {negocios.map((n) => (
          <option key={n.id} value={n.id}>
            {n.nome}
            {n.exportarAte ? ' (só exportação)' : n.ativo ? '' : ' (desligado)'}
          </option>
        ))}
      </select>
      <button type="submit" className="shrink-0 min-h-11 px-2 text-sm font-medium text-brand hover:underline md:min-h-0 md:py-1 md:text-xs">
        {empilhado ? 'Abrir este negócio' : 'Trocar'}
      </button>
    </form>
  )
}
