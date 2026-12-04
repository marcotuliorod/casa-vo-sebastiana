// Peças de texto das páginas legais da Calmarca (/termos e /termos/privacidade).
import { formatarData } from "@/lib/utils/date";
import {
  DATA_TERMOS,
  TERMOS_PROVISORIOS,
  VERSAO_TERMOS,
} from "@/lib/termos/versao";

export function Titulo({ children }: { children: React.ReactNode }) {
  return (
    <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#1E3833]">
      {children}
    </h1>
  );
}

/** Versão e data do texto; na versão provisória, avisa que ainda passa por revisão jurídica. */
export function Versao() {
  return (
    <div className="mt-3 space-y-3 text-sm text-[#4A6660]">
      <p>
        Versão {VERSAO_TERMOS}, de {formatarData(DATA_TERMOS)}.
      </p>
      {TERMOS_PROVISORIOS ? (
        <p
          role="note"
          className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900"
        >
          Versão provisória, em revisão jurídica. Quando a versão definitiva for
          publicada, avisaremos por e-mail e no painel, e pediremos que você
          confirme o aceite de novo.
        </p>
      ) : null}
    </div>
  );
}

export function Secao({
  titulo,
  children,
  id,
}: {
  titulo: string;
  children: React.ReactNode;
  /** Âncora para links diretos (ex.: /termos/privacidade#cookies) */
  id?: string;
}) {
  return (
    <section id={id} className="space-y-3 scroll-mt-6">
      <h2 className="font-serif text-xl font-semibold text-[#2F5D55]">
        {titulo}
      </h2>
      <div className="space-y-3 text-[15px] leading-relaxed text-[#2E4A44]">
        {children}
      </div>
    </section>
  );
}

export function Lista({
  children,
  numerada = false,
}: {
  children: React.ReactNode;
  numerada?: boolean;
}) {
  const Tag = numerada ? "ol" : "ul";
  return (
    <Tag
      className={`${numerada ? "list-decimal" : "list-disc"} space-y-1.5 pl-5`}
    >
      {children}
    </Tag>
  );
}

/** Tabela simples que rola para o lado no celular. */
export function Tabela({
  colunas,
  linhas,
}: {
  colunas: string[];
  linhas: React.ReactNode[][];
}) {
  return (
    <div className="space-y-1">
      <p className="text-xs text-[#4A6660] sm:hidden" aria-hidden="true">
        Deslize a tabela para o lado →
      </p>
      <div className="overflow-x-auto rounded-lg border border-[#E3E9E4] bg-white">
        <table className="w-full min-w-[28rem] text-left text-sm">
          <thead className="bg-[#EEF4F1] text-[#1E3833]">
            <tr>
              {colunas.map((c) => (
                <th key={c} scope="col" className="px-2.5 py-2 font-semibold">
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {linhas.map((linha, i) => (
              <tr key={i} className="border-t border-[#E3E9E4] align-top">
                {linha.map((celula, j) => (
                  <td key={j} className="px-2.5 py-2">
                    {celula}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function LinkEmail({ email }: { email: string }) {
  return (
    <a
      href={`mailto:${email}`}
      className="break-all text-[#2F5D55] underline underline-offset-2"
    >
      {email}
    </a>
  );
}
