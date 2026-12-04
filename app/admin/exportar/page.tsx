// Exportar os dados do negócio em planilhas (prometido nos termos de uso)
import { Download } from 'lucide-react'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { maiuscula } from '@/lib/negocio/identidade'
import { acessoDaSessao, negocioDoPainel } from '@/lib/negocio/painel'
import { formatInTimeZone } from 'date-fns-tz'
import { FUSO_HORARIO_BR } from '@/lib/utils/date'

export const metadata = {
  title: 'Exportar dados',
}

export default async function ExportarPage() {
  const [{ termos }, acesso, abertoId] = await Promise.all([getIdentidade(), acessoDaSessao(), negocioDoPainel()])
  // Negócio desligado: o dono só tem esta tela, até o fim do prazo (lib/negocio/encerramento.ts)
  const exportarAte = acesso.negocios.find((n) => n.id === abertoId)?.exportarAte ?? null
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

      {exportarAte ? (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">Este negócio foi desligado.</p>
          <p className="mt-1">
            A página de agendamento já não está no ar. Você pode baixar os dados aqui até{' '}
            <strong>{formatInTimeZone(exportarAte, FUSO_HORARIO_BR, 'dd/MM/yyyy')}</strong>. Depois dessa data, o acesso ao painel termina e, 90 dias depois do desligamento, os dados são apagados de vez.
          </p>
        </div>
      ) : null}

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
