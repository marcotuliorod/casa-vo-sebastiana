// Leitura dos números do PostHog para o painel de produto (/admin/indicadores).
// Usa a chave pessoal de leitura (POSTHOG_LEITURA_KEY, escopo "Query: Read"), que só
// fica no servidor. Sem a chave, ou com o PostHog fora do ar, o painel mostra só o link.
// Os resultados ficam guardados por 15 minutos para não consultar a cada visita.

export const POSTHOG_APP = "https://eu.posthog.com";
const ESPERA_MS = 4000;
const GUARDA_MS = 15 * 60 * 1000;

export type EtapaFunil = { etapa: string; rotulo: string; total: number };
export type DadosPostHog = {
  dias: number;
  funil: EtapaFunil[];
  paginas: { caminho: string; visitas: number }[];
  visitas: number;
};

export const ETAPAS_DO_FUNIL: { etapa: string; rotulo: string }[] = [
  { etapa: "data", rotulo: "Escolheram a data" },
  { etapa: "horario", rotulo: "Escolheram o horário" },
  { etapa: "confirmar", rotulo: "Chegaram à confirmação" },
  { etapa: "concluido", rotulo: "Concluíram o agendamento" },
];

export function configuracaoLeitura(): {
  chave: string;
  projeto: string;
} | null {
  const chave = process.env.POSTHOG_LEITURA_KEY?.trim();
  const projeto = process.env.POSTHOG_PROJETO_ID?.trim() || "383603";
  if (!chave || !/^phx_[A-Za-z0-9]+$/.test(chave) || !/^\d+$/.test(projeto))
    return null;
  return { chave, projeto };
}

/** Endereços do PostHog para abrir direto do painel. */
export function linksDoPostHog() {
  const projeto = process.env.POSTHOG_PROJETO_ID?.trim() || "383603";
  const base = `${POSTHOG_APP}/project/${projeto}`;
  return {
    mapas: `${base}/heatmaps`,
    gravacoes: `${base}/replay/home`,
    site: `${base}/web`,
  };
}

type RespostaConsulta = { results?: unknown[][] };

async function consultar(
  sql: string,
  cfg: { chave: string; projeto: string },
): Promise<unknown[][]> {
  const resposta = await fetch(
    `${POSTHOG_APP}/api/projects/${cfg.projeto}/query/`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.chave}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        query: { kind: "HogQLQuery", query: sql },
        name: "painel-calmarca",
      }),
      signal: AbortSignal.timeout(ESPERA_MS),
      cache: "no-store",
    },
  );
  if (!resposta.ok) throw new Error(`PostHog respondeu ${resposta.status}`);
  const corpo = (await resposta.json()) as RespostaConsulta;
  return Array.isArray(corpo.results) ? corpo.results : [];
}

/** Junta as contagens por etapa, na ordem do funil (etapas sem registro ficam com 0). */
export function montarFunil(linhas: unknown[][]): EtapaFunil[] {
  const porEtapa = new Map<string, number>();
  for (const [etapa, total] of linhas) {
    if (typeof etapa === "string") porEtapa.set(etapa, Number(total) || 0);
  }
  return ETAPAS_DO_FUNIL.map((e) => ({
    ...e,
    total: porEtapa.get(e.etapa) ?? 0,
  }));
}

const guardado = new Map<number, { em: number; dados: DadosPostHog | null }>();
// Consulta em andamento por período: quem chega junto espera a mesma, sem repetir
const emAndamento = new Map<number, Promise<DadosPostHog | null>>();

/** Funil do agendamento dos clientes e páginas mais visitadas nos últimos `dias` dias. */
export async function dadosDoPostHog(
  dias: number,
): Promise<DadosPostHog | null> {
  const cfg = configuracaoLeitura();
  if (!cfg) return null;
  const periodo = Math.max(1, Math.min(120, Math.round(dias)));
  const antes = guardado.get(periodo);
  if (antes && Date.now() - antes.em < GUARDA_MS) return antes.dados;
  const andando = emAndamento.get(periodo);
  if (andando) return andando;
  const busca = buscar(periodo, cfg).finally(() => emAndamento.delete(periodo));
  emAndamento.set(periodo, busca);
  return busca;
}

async function buscar(
  periodo: number,
  cfg: { chave: string; projeto: string },
): Promise<DadosPostHog | null> {
  let dados: DadosPostHog | null = null;
  try {
    const desde = `timestamp > now() - INTERVAL ${periodo} DAY`;
    const [funil, paginas, visitas] = await Promise.all([
      consultar(
        // Visitas (sessões), não aberturas de tela: voltar ou recarregar não conta de novo
        `SELECT properties.etapa, count(DISTINCT $session_id) FROM events WHERE event = 'agenda_etapa' AND ${desde} ` +
          `AND coalesce(properties.tipo, 'horario') = 'horario' GROUP BY properties.etapa`,
        cfg,
      ),
      consultar(
        `SELECT properties.$pathname, count() AS visitas FROM events WHERE event = '$pageview' AND ${desde} ` +
          `GROUP BY properties.$pathname ORDER BY visitas DESC LIMIT 8`,
        cfg,
      ),
      consultar(
        `SELECT count() FROM events WHERE event = '$pageview' AND ${desde}`,
        cfg,
      ),
    ]);
    dados = {
      dias: periodo,
      funil: montarFunil(funil),
      paginas: paginas
        .filter(([caminho]) => typeof caminho === "string")
        .map(([caminho, total]) => ({
          caminho: caminho as string,
          visitas: Number(total) || 0,
        })),
      visitas: Number(visitas[0]?.[0]) || 0,
    };
  } catch (erro) {
    console.error(
      "[painel] não foi possível ler o PostHog:",
      erro instanceof Error ? erro.message : erro,
    );
  }
  // Falha: tenta de novo em 1 minuto, não em 15
  guardado.set(periodo, {
    em: dados ? Date.now() : Date.now() - GUARDA_MS + 60_000,
    dados,
  });
  return dados;
}
