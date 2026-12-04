// Aviso das páginas públicas quando a agenda do negócio está suspensa
// (lib/negocio/suspensao.ts). Não diz o motivo ao cliente: só que a agenda online
// está pausada e como falar com o negócio.
import { PauseCircle } from "lucide-react";
import { InfoCasaBloco } from "@/components/shared/InfoCasaBloco";
import { emailDeContato, type InfoCasa } from "@/lib/queries/casa";

export function AgendaPausada({ info }: { info: InfoCasa }) {
  // Sem contato preenchido no painel, o bloco de informações não aparece
  const temContato = Boolean(emailDeContato(info) || info.telefoneContato);
  return (
    <div className="w-full space-y-4">
      <div
        role="status"
        className="rounded-xl border border-gray-200 bg-white p-5 text-center space-y-2"
      >
        <PauseCircle
          className="mx-auto h-8 w-8 text-brand-dark"
          aria-hidden="true"
        />
        <h1 className="font-serif text-lg font-semibold text-brand-dark">
          Agenda online indisponível
        </h1>
        <p className="text-sm text-gray-600">
          No momento, não é possível marcar horários nem se inscrever em eventos
          por aqui. Para agendar,{" "}
          {temContato
            ? "entre em contato diretamente pelos canais abaixo."
            : `fale com ${info.identidade.nome} pelos canais de costume.`}
        </p>
      </div>
      <InfoCasaBloco info={info} />
    </div>
  );
}
