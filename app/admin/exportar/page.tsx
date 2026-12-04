// Exportar os dados do negócio em planilhas (prometido nos termos de uso)
import { Download } from 'lucide-react'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { maiuscula } from '@/lib/negocio/identidade'

export const metadata = {
  title: 'Exportar dados',
}

export default async function ExportarPage() {
  const { termos } = await getIdentidade()
  const itens = [
    { planilha: 'agendamentos', titulo: 'Agendamentos', descricao: `Todos os agendamentos e inscrições, com ${termos.cliente}, situação e ${termos.profissional}.` },
    { planilha: 'clientes', titulo: maiuscula(termos.clientes), descricao: 'Nome, telefone, e-mail, anotações e data da autorização de uso dos dados.' },
    { planilha: 'profissionais', titulo: maiuscula(termos.profissionais), descricao: `Cadastro de quem atende.` },
    { planilha: 'eventos', titulo: 'Eventos', descricao: 'Eventos cadastrados, com datas, vagas e repetição.' },
  ]

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Exportar dados</h1>
        <p className="text-sm text-gray-500 mt-1">
          Baixe os dados do seu negócio em planilha, para guardar uma cópia ou levar para outro sistema. Os arquivos
          abrem no Excel e no Google Planilhas.
        </p>
      </div>

      <ul className="space-y-3">
        {itens.map((item) => (
          <li key={item.planilha} className="flex items-center justify-between gap-4 rounded-xl border bg-white p-4">
            <div>
              <p className="font-semibold text-gray-800">{item.titulo}</p>
              <p className="text-sm text-gray-500">{item.descricao}</p>
            </div>
            {/* Link comum (não next/link): o navegador baixa o arquivo */}
            <a
              href={`/admin/exportar/${item.planilha}`}
              download
              className="inline-flex flex-shrink-0 items-center gap-2 rounded-md border border-brand px-3 py-2 text-sm font-medium text-brand hover:bg-brand-light"
            >
              <Download className="h-4 w-4" aria-hidden="true" />
              Baixar
            </a>
          </li>
        ))}
      </ul>

      <p className="text-xs text-gray-500">
        As planilhas têm dados pessoais dos seus {termos.clientes}. Guarde os arquivos em lugar seguro e não os
        compartilhe sem necessidade (LGPD).
      </p>
    </div>
  )
}
