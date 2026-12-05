export const dynamic = "force-dynamic";

// Painel de produto da Calmarca: só a plataforma (ADMIN_EMAILS) vê.
// Cálculos em lib/metricas/calculo.ts; dados em lib/metricas/dados.ts; números do
// PostHog em lib/analise/posthog-servidor.ts (carregam à parte, sem segurar a página).
import { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  ExternalLink,
  MinusCircle,
} from "lucide-react";
import { getUsuarioPlataforma } from "@/lib/auth/admin";
import { dadosDasMetricas } from "@/lib/metricas/dados";
import {
  calcularMetricas,
  SEMANAS_DE_RETENCAO,
  type Coorte,
  type Formato,
  type Indicador,
  type Situacao,
} from "@/lib/metricas/calculo";
import {
  dadosDoPostHog,
  linksDoPostHog,
  type DadosPostHog,
} from "@/lib/analise/posthog-servidor";
import { PLANOS, reais, type Plano } from "@/lib/cobranca/planos";
import { AdminCard, AdminCardBody } from "@/components/admin/AdminCard";
import { cn } from "@/lib/utils/cn";

export const metadata = {
  title: "Painel de produto",
};

function formatar(valor: number | null, formato: Formato): string {
  if (valor === null) return "—";
  switch (formato) {
    case "pct":
      return `${valor}%`;
    case "reais":
      return reais(valor);
    case "dias":
      return `${valor.toLocaleString("pt-BR")} ${valor === 1 ? "dia" : "dias"}`;
    case "decimal":
      return valor.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
    default:
      return valor.toLocaleString("pt-BR");
  }
}

const SITUACOES: Record<
  Situacao,
  { rotulo: string; icone: typeof CheckCircle2; classe: string }
> = {
  na_meta: {
    rotulo: "Na meta",
    icone: CheckCircle2,
    classe: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  abaixo: {
    rotulo: "Abaixo da meta",
    icone: MinusCircle,
    classe: "bg-amber-50 text-amber-900 border-amber-200",
  },
  alerta: {
    rotulo: "Alerta",
    icone: AlertTriangle,
    classe: "bg-red-50 text-red-800 border-red-200",
  },
  sem_dados: {
    rotulo: "Sem dados ainda",
    icone: CircleDashed,
    classe: "bg-gray-50 text-gray-600 border-gray-200",
  },
};

function CartaoIndicador({ indicador }: { indicador: Indicador }) {
  const situacao = SITUACOES[indicador.situacao];
  const Icone = situacao.icone;
  return (
    <AdminCard>
      <AdminCardBody className="space-y-2">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold text-gray-900">{indicador.titulo}</h3>
          <span
            className={cn(
              "inline-flex flex-shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-medium",
              situacao.classe,
            )}
          >
            <Icone className="h-3.5 w-3.5" aria-hidden="true" />
            {situacao.rotulo}
          </span>
        </div>
        <p className="text-3xl font-semibold tabular-nums text-gray-900">
          {formatar(indicador.valor, indicador.formato)}
        </p>
        <p className="text-sm text-gray-600">{indicador.explicacao}.</p>
        <p className="text-xs text-gray-600">
          Meta: {indicador.metaTexto} · Alerta: {indicador.alertaTexto}
        </p>
      </AdminCardBody>
    </AdminCard>
  );
}

function dataCurta(dia: string): string {
  const [, mes, d] = dia.split("-");
  return `${d}/${mes}`;
}

const PERIODOS = [4, 8, 12] as const;

function Secao({
  numero,
  titulo,
  descricao,
  children,
}: {
  numero: number;
  titulo: string;
  descricao: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={`secao-${numero}`}
      className={cn("space-y-3", numero > 1 && "border-t border-gray-200 pt-8")}
    >
      <div>
        <h2
          id={`secao-${numero}`}
          className="text-xl font-serif font-semibold text-gray-900"
        >
          {numero}. {titulo}
        </h2>
        <p className="text-sm text-gray-600">{descricao}</p>
      </div>
      {children}
    </section>
  );
}

function pct(parte: number, total: number): string {
  return total === 0 ? "—" : `${Math.round((parte / total) * 100)}%`;
}

/** Funil em barras horizontais: cada passo com o total, a parte do 1º passo e a perda em relação ao anterior. */
function Funil({
  passos,
  rotulo,
}: {
  passos: { rotulo: string; total: number }[];
  rotulo: string;
}) {
  const primeiro = passos[0]?.total ?? 0;
  return (
    <ol className="space-y-3" aria-label={rotulo}>
      {passos.map((p, i) => {
        const anterior = i > 0 ? passos[i - 1].total : null;
        const perda =
          anterior !== null && anterior > 0
            ? Math.round(((anterior - p.total) / anterior) * 100)
            : null;
        const largura =
          primeiro === 0 ? 0 : Math.max(1, (p.total / primeiro) * 100);
        return (
          <li key={p.rotulo} className="space-y-1">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="text-gray-800">{p.rotulo}</span>
              <span className="tabular-nums text-gray-900">
                <strong>{p.total.toLocaleString("pt-BR")}</strong>{" "}
                <span className="text-gray-600">
                  ({pct(p.total, primeiro)})
                </span>
              </span>
            </div>
            <div className="h-3 rounded bg-gray-200" aria-hidden="true">
              <div
                className="h-3 rounded bg-brand"
                style={{ width: `${largura}%` }}
              />
            </div>
            {perda !== null && perda > 0 ? (
              <p className="text-xs text-gray-600">
                {perda}% pararam no passo anterior
              </p>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}

/** Cor da célula de retenção: um só tom, mais escuro quanto maior a porcentagem. */
function corDaCelula(valor: number): string {
  if (valor >= 60) return "bg-brand text-white";
  if (valor >= 40) return "bg-brand/40 text-gray-900";
  if (valor >= 20) return "bg-brand/20 text-gray-900";
  if (valor > 0)
    return "bg-brand/10 text-gray-900 ring-1 ring-inset ring-gray-200";
  return "bg-white text-gray-600 ring-1 ring-inset ring-gray-200";
}

function TabelaRetencao({ coortes }: { coortes: Coorte[] }) {
  if (coortes.length === 0) {
    return (
      <p className="text-sm text-gray-600">
        Ainda não há negócios cadastrados no período.
      </p>
    );
  }
  return (
    <div className="space-y-2">
      <p className="text-xs text-gray-600 sm:hidden">
        Arraste a tabela para o lado para ver as outras semanas.
      </p>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[40rem] border-separate border-spacing-0.5 text-center text-xs tabular-nums">
          <caption className="sr-only">
            Porcentagem dos negócios de cada semana de entrada que receberam
            agendamento em cada semana depois do cadastro
          </caption>
          <thead>
            <tr className="text-gray-600">
              <th
                scope="col"
                rowSpan={2}
                className="sticky left-0 z-10 bg-white px-2 py-1 text-left align-bottom font-medium"
              >
                Entrada
              </th>
              <th
                scope="col"
                rowSpan={2}
                className="px-2 py-1 align-bottom font-medium"
              >
                Negócios
              </th>
              <th
                scope="colgroup"
                colSpan={SEMANAS_DE_RETENCAO}
                className="px-2 py-1 font-medium"
              >
                Semana depois do cadastro
              </th>
            </tr>
            <tr className="text-gray-600">
              {Array.from({ length: SEMANAS_DE_RETENCAO }, (_, k) => (
                <th
                  key={k}
                  scope="col"
                  className="whitespace-nowrap px-2 py-1 font-medium"
                >
                  {k + 1}ª
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {coortes.map((c) => (
              <tr key={c.semana}>
                <th
                  scope="row"
                  className="sticky left-0 z-10 bg-white px-2 py-1.5 text-left font-medium text-gray-800"
                >
                  {dataCurta(c.semana)}
                </th>
                <td className="px-2 py-1.5 text-gray-800">{c.negocios}</td>
                {c.semanas.map((v, k) =>
                  v === null ? (
                    <td key={k} className="px-2 py-1.5 text-gray-500">
                      <span aria-hidden="true">·</span>
                      <span className="sr-only">semana ainda não terminou</span>
                    </td>
                  ) : (
                    <td
                      key={k}
                      className={cn("rounded px-2 py-1.5", corDaCelula(v))}
                    >
                      {v}%
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-gray-600">· = semana que ainda não terminou</p>
    </div>
  );
}

function LinkExterno({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-brand px-3 py-2 text-sm font-medium text-brand hover:bg-brand-light focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40"
    >
      {children}
      <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
      <span className="sr-only">(abre em outra aba)</span>
    </a>
  );
}

function SemPostHog() {
  return (
    <p className="rounded-lg border border-dashed p-4 text-sm text-gray-600">
      Os números do PostHog aparecem aqui assim que a chave de leitura estiver
      no servidor. Enquanto isso, veja direto no PostHog pelos links abaixo.
    </p>
  );
}

function Carregando() {
  return (
    <p
      className="rounded-lg border border-dashed p-4 text-sm text-gray-600"
      role="status"
    >
      Carregando os números do PostHog…
    </p>
  );
}

async function SecaoFunilClientes({ dias }: { dias: number }) {
  return <FunilClientes dados={await dadosDoPostHog(dias)} />;
}

async function SecaoPaginas({ dias }: { dias: number }) {
  const posthog = await dadosDoPostHog(dias);
  if (!posthog) return <SemPostHog />;
  return (
    <AdminCard>
      <AdminCardBody className="space-y-3">
        <p className="text-sm text-gray-700">
          <strong className="tabular-nums">
            {posthog.visitas.toLocaleString("pt-BR")}
          </strong>{" "}
          visitas no período.
        </p>
        {posthog.paginas.length === 0 ? (
          <p className="text-sm text-gray-600">
            Nenhuma visita registrada ainda.
          </p>
        ) : (
          <ol className="divide-y text-sm">
            {posthog.paginas.map((p) => (
              <li
                key={p.caminho}
                className="flex items-center justify-between gap-3 py-2"
              >
                <span className="break-all text-gray-800">{p.caminho}</span>
                <span className="tabular-nums text-gray-900">
                  {p.visitas.toLocaleString("pt-BR")}
                </span>
              </li>
            ))}
          </ol>
        )}
      </AdminCardBody>
    </AdminCard>
  );
}

function FunilClientes({ dados }: { dados: DadosPostHog | null }) {
  if (!dados) return <SemPostHog />;
  const passos = dados.funil.map((e) => ({ rotulo: e.rotulo, total: e.total }));
  const inicio = passos[0]?.total ?? 0;
  const fim = passos[passos.length - 1]?.total ?? 0;
  return (
    <AdminCard>
      <AdminCardBody className="space-y-4">
        <p className="text-sm text-gray-700">
          De cada 100 visitas que chegam à escolha da data,{" "}
          <strong>
            {inicio === 0 ? "—" : Math.round((fim / inicio) * 100)}
          </strong>{" "}
          terminam o agendamento. Meta: 40 ou mais. Alerta: menos de 25.
        </p>
        <Funil passos={passos} rotulo="Etapas do agendamento dos clientes" />
        <p className="text-xs text-gray-600">
          Cada visita conta uma vez por tela, sem identificar ninguém.
          Inscrições em eventos ficam de fora.
        </p>
      </AdminCardBody>
    </AdminCard>
  );
}

export default async function IndicadoresPage({
  searchParams,
}: {
  searchParams: Promise<{ semanas?: string }>;
}) {
  if (!(await getUsuarioPlataforma())) notFound();

  const pedido = Number((await searchParams).semanas);
  const semanasDoPeriodo = (PERIODOS as readonly number[]).includes(pedido)
    ? pedido
    : 8;
  const dados = await dadosDasMetricas();
  const resumo = calcularMetricas(dados, new Date(), semanasDoPeriodo);
  const variacao = resumo.agendamentos7d - resumo.agendamentos7dAnteriores;
  const maiorSemana = Math.max(1, ...resumo.semanas.map((s) => s.total));
  const contagem = resumo.indicadores.reduce(
    (acc, i) => ({ ...acc, [i.situacao]: (acc[i.situacao] ?? 0) + 1 }),
    {} as Partial<Record<Situacao, number>>,
  );
  const links = linksDoPostHog();

  return (
    <div className="space-y-10 max-w-4xl">
      <div className="space-y-3">
        <div>
          <h1 className="text-2xl font-serif font-bold text-gray-900">
            Painel de produto
          </h1>
          <p className="text-sm text-gray-600 mt-1">
            Fase atual:{" "}
            <strong className="text-gray-700">{resumo.fase.nome}</strong> (
            {resumo.fase.periodo}). Os números não incluem a Casa, o Espaço
            Respiro (demonstração) nem a agenda de conversas da Calmarca. Agendamentos cancelados depois
            também contam, porque a marcação pelo link aconteceu.
          </p>
        </div>
        <nav aria-label="Período" className="space-y-1 text-sm">
          <p className="text-gray-600">Período</p>
          <div className="grid max-w-md grid-cols-3 gap-2">
            {PERIODOS.map((p) => (
              <Link
                key={p}
                href={`/admin/indicadores?semanas=${p}`}
                aria-current={p === semanasDoPeriodo ? "page" : undefined}
                className={cn(
                  "inline-flex min-h-11 items-center justify-center rounded-lg border px-3 py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40",
                  p === semanasDoPeriodo
                    ? "border-brand bg-brand text-white"
                    : "border-border text-gray-700 hover:bg-gray-50",
                )}
              >
                {p} semanas
              </Link>
            ))}
          </div>
        </nav>
      </div>

      <Secao
        numero={1}
        titulo="Resumo da semana"
        descricao="O indicador principal e como estão as metas da fase."
      >
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-700">
          {(["na_meta", "abaixo", "alerta", "sem_dados"] as Situacao[]).map(
            (sit) => {
              const Icone = SITUACOES[sit].icone;
              return (
                <span key={sit} className="inline-flex items-center gap-1">
                  <Icone className="h-4 w-4" aria-hidden="true" />
                  {SITUACOES[sit].rotulo}: <strong>{contagem[sit] ?? 0}</strong>
                </span>
              );
            },
          )}
        </p>
        {/* Indicador principal */}
        <AdminCard>
          <AdminCardBody className="space-y-4">
            <div>
              <h3 className="font-semibold text-gray-900">
                Agendamentos feitos pelos clientes
              </h3>
              <p className="text-sm text-gray-600">
                O indicador principal: marcações feitas pelo link dos negócios.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
              <p>
                <span className="text-4xl font-semibold tabular-nums text-gray-900">
                  {resumo.agendamentos7d}
                </span>{" "}
                <span className="text-sm text-gray-600">
                  nos últimos 7 dias
                </span>
              </p>
              <p className="text-sm text-gray-600">
                {variacao === 0
                  ? "Igual aos 7 dias anteriores"
                  : `${variacao > 0 ? "+" : "−"}${Math.abs(variacao)} em relação aos 7 dias anteriores (${resumo.agendamentos7dAnteriores})`}
              </p>
            </div>

            <figure>
              <figcaption className="text-xs font-medium text-gray-600 mb-2">
                Por semana, de segunda a domingo, nas últimas {semanasDoPeriodo}{" "}
                semanas. A barra tracejada é a semana atual, ainda em curso.
              </figcaption>
              <ol
                className="flex h-40 items-end gap-1 sm:gap-2"
                aria-label="Agendamentos por semana"
              >
                {resumo.semanas.map((s, i) => {
                  const atual = i === resumo.semanas.length - 1;
                  return (
                    <li
                      key={s.inicio}
                      className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1"
                      title={`Semana de ${dataCurta(s.inicio)}: ${s.total} agendamento${s.total === 1 ? "" : "s"}`}
                    >
                      <span className="sr-only">
                        Semana de {dataCurta(s.inicio)}: {s.total} agendamento
                        {s.total === 1 ? "" : "s"}
                        {atual ? " (semana atual, ainda em curso)" : ""}
                      </span>
                      <span
                        className="text-xs tabular-nums text-gray-700"
                        aria-hidden="true"
                      >
                        {s.total}
                      </span>
                      <span
                        className={cn(
                          "w-full max-w-10 rounded-t",
                          atual
                            ? "border-2 border-b-0 border-dashed border-brand bg-brand/25"
                            : "bg-brand",
                        )}
                        style={{
                          height: `${Math.max(2, (s.total / maiorSemana) * 100)}%`,
                        }}
                        aria-hidden="true"
                      />
                      <span
                        className="text-[11px] tabular-nums text-gray-600 sm:text-xs"
                        aria-hidden="true"
                      >
                        {dataCurta(s.inicio)}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </figure>
          </AdminCardBody>
        </AdminCard>

        <div className="grid gap-3 sm:grid-cols-2">
          {resumo.indicadores.map((i) => (
            <CartaoIndicador key={i.id} indicador={i} />
          ))}
        </div>
      </Secao>

      <Secao
        numero={2}
        titulo="Ativação das terapeutas"
        descricao="Do cadastro ao uso frequente: onde as terapeutas param antes de a Calmarca virar rotina."
      >
        <AdminCard>
          <AdminCardBody>
            <Funil
              passos={resumo.funilAtivacao.map((p) => ({
                rotulo: p.passo,
                total: p.total,
              }))}
              rotulo="Passos da ativação das terapeutas"
            />
          </AdminCardBody>
        </AdminCard>
      </Secao>

      <Secao
        numero={3}
        titulo="Agendamento dos clientes"
        descricao={`Quantas visitas passam por cada tela da marcação nos últimos ${semanasDoPeriodo * 7} dias (PostHog).`}
      >
        <Suspense fallback={<Carregando />}>
          <SecaoFunilClientes dias={semanasDoPeriodo * 7} />
        </Suspense>
      </Secao>

      <Secao
        numero={4}
        titulo="Retenção"
        descricao="Cada linha é a semana em que os negócios entraram. Cada coluna mostra quantos deles receberam agendamento naquela semana depois do cadastro. Meta: 60% ou mais na semana 8."
      >
        <AdminCard>
          <AdminCardBody>
            <TabelaRetencao coortes={resumo.coortes} />
          </AdminCardBody>
        </AdminCard>
      </Secao>

      <Secao
        numero={5}
        titulo="Receita"
        descricao="Assinaturas em dia, receita mensal recorrente e a mistura de planos."
      >
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { rotulo: "Assinaturas pagas", valor: String(resumo.pagantes) },
            {
              rotulo: "Receita mensal",
              valor: reais(resumo.receitaMensalCentavos),
            },
            ...resumo.planos.map((p) => ({
              rotulo:
                p.plano === "outros"
                  ? "Outros valores"
                  : `Plano ${PLANOS[p.plano as Plano]?.nome ?? p.plano}`,
              valor: `${p.total} ${p.total === 1 ? "assinatura" : "assinaturas"} · ${reais(p.receitaCentavos)}`,
            })),
          ].map((n) => (
            <div
              key={n.rotulo}
              className="flex flex-col justify-between gap-1 rounded-lg border p-3"
            >
              <dt className="text-xs text-gray-600">{n.rotulo}</dt>
              <dd className="text-lg font-semibold tabular-nums text-gray-900">
                {n.valor}
              </dd>
            </div>
          ))}
        </dl>
      </Secao>

      <Secao
        numero={6}
        titulo="Uso do site e do painel"
        descricao={`Páginas mais visitadas em calmarca.com e no painel nos últimos ${semanasDoPeriodo * 7} dias (PostHog). Lista de espera: ${resumo.listaEsperaTotal} ${resumo.listaEsperaTotal === 1 ? "pessoa" : "pessoas"}, ${resumo.listaEspera7d} nos últimos 7 dias.`}
      >
        <Suspense fallback={<Carregando />}>
          <SecaoPaginas dias={semanasDoPeriodo * 7} />
        </Suspense>
        <div className="flex flex-wrap gap-2">
          <LinkExterno href={links.mapas}>Mapas de cliques</LinkExterno>
          <LinkExterno href={links.gravacoes}>Gravações de tela</LinkExterno>
          <LinkExterno href={links.site}>Visitas do site</LinkExterno>
        </div>
      </Secao>
    </div>
  );
}
