// Aviso no topo do painel quando a mensalidade está atrasada: antes do prazo, diz
// quando o negócio será suspenso; depois, explica a suspensão e como voltar.
// Regras em lib/negocio/suspensao.ts.
import Link from "next/link";
import { AlertTriangle, PauseCircle } from "lucide-react";
import {
  PRAZO_SUSPENSAO_DIAS,
  type SituacaoDaCobranca,
} from "@/lib/negocio/suspensao";
import { formatarData } from "@/lib/utils/date";

export function AvisoCobranca({
  cobranca,
  naAssinatura,
}: {
  cobranca: SituacaoDaCobranca;
  naAssinatura: boolean;
}) {
  if (cobranca.tipo === "em-dia") return null;

  const linkAssinatura = naAssinatura ? null : (
    <Link
      href="/admin/assinatura"
      className="font-medium underline underline-offset-2"
    >
      Ir para Assinatura
    </Link>
  );

  if (cobranca.tipo === "atrasada") {
    return (
      <div
        role="status"
        className="mb-6 flex items-start gap-3 rounded-lg border border-amber-200 border-l-4 border-l-amber-400 bg-amber-50 px-4 py-3 text-sm text-amber-800"
      >
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div className="space-y-1">
          <p className="font-semibold">Mensalidade em aberto</p>
          <p>
            A mensalidade que venceu em {formatarData(cobranca.vencidaEm)} ainda
            não foi paga. Se o pagamento não for feito, a partir de{" "}
            {formatarData(cobranca.suspendeEm)} a página de agendamento sai do
            ar e o painel fica limitado à assinatura, à exportação de dados e ao
            canal para relatar problemas até que o pagamento seja confirmado. {linkAssinatura}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="mb-6 flex items-start gap-3 rounded-lg border border-red-200 border-l-4 border-l-red-500 bg-red-50 px-4 py-3 text-sm text-red-900"
    >
      <PauseCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="space-y-1">
        <p className="font-semibold">Conta suspensa por falta de pagamento</p>
        <p className="font-medium">
          Nenhum dado foi apagado. Assim que o pagamento for confirmado, tudo
          volta sozinho.
        </p>
        <p>
          A mensalidade que venceu em {formatarData(cobranca.vencidaEm)} está
          com mais de {PRAZO_SUSPENSAO_DIAS} dias de atraso. Até o pagamento, a
          página de agendamento fica fora do ar e o painel mostra só a
          assinatura, a exportação de dados e o canal para relatar problemas. {linkAssinatura}
        </p>
      </div>
    </div>
  );
}
