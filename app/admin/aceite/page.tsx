// Aceite dos termos de uso e da política de privacidade no primeiro acesso ao painel
// (e a cada nova versão dos textos). O layout do painel manda para cá quem ainda não
// aceitou a versão atual (lib/auth/admin.ts, precisaAceitar).
import { formatarData } from '@/lib/utils/date'
import { DATA_TERMOS, TERMOS_PROVISORIOS, VERSAO_TERMOS } from '@/lib/termos/versao'
import { PRAZO_SUSPENSAO_DIAS } from '@/lib/negocio/suspensao'
import { PRAZO_EXCLUSAO_DIAS, PRAZO_EXPORTACAO_DIAS } from '@/lib/negocio/encerramento'
import { FormAceite } from './FormAceite'

export const metadata = {
  title: 'Aceite dos termos',
}

export default function AceitePage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-serif font-bold text-brand-dark">Antes de começar</h1>
        <p className="text-sm text-gray-600 mt-1">
          Para usar o painel, leia e aceite os termos de uso e a política de privacidade da Calmarca.
        </p>
      </div>

      <div className="rounded-xl border border-[#E3E9E4] bg-white p-4 text-sm text-gray-700 space-y-3">
        <p className="font-semibold text-gray-900">Os pontos principais</p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            A Calmarca é a ferramenta: os dados dos seus clientes são seus, e nós só os guardamos para a agenda
            funcionar.
          </li>
          <li>Não use a Calmarca para guardar prontuário, diagnóstico ou outras anotações clínicas.</li>
          <li>
            A assinatura é mensal, sem fidelidade. Com mais de {PRAZO_SUSPENSAO_DIAS} dias de atraso, a conta é
            suspensa até o pagamento: a página de agendamento sai do ar e o painel fica só com a assinatura e a
            exportação de dados, mas nenhum dado é apagado.
          </li>
          <li>
            Se a conta for encerrada, você tem {PRAZO_EXPORTACAO_DIAS} dias para baixar seus dados.{' '}
            {PRAZO_EXCLUSAO_DIAS} dias depois do encerramento, eles são apagados.
          </li>
        </ul>
        <p className="text-xs text-gray-500">
          Versão {VERSAO_TERMOS}, de {formatarData(DATA_TERMOS)}.
          {TERMOS_PROVISORIOS
            ? ' Versão provisória, em revisão jurídica. Quando a versão definitiva sair, você recebe um aviso e confirma o aceite de novo.'
            : null}
        </p>
      </div>

      <FormAceite />
    </div>
  )
}
