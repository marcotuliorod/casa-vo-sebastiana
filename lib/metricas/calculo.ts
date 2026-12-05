// Indicadores de crescimento da Calmarca, calculados com os dados do próprio sistema.
// Metas da proposta aprovada pelo Marco em 04/12/2026 (Claude Doc "Métricas de
// crescimento e ferramentas de usabilidade da Calmarca"). Funções puras: os dados
// chegam prontos de lib/metricas/dados.ts, sem o negócio padrão e sem os negócios internos.
// Hoje todo agendamento nasce do link público (lib/actions/booking.ts): o painel não
// cria agendamentos, então contar agendamentos = contar marcações feitas pelos clientes.

import { PLANOS } from "@/lib/cobranca/planos";

const DIA = 24 * 60 * 60 * 1000;
const PLANOS_CONHECIDOS: string[] = Object.keys(PLANOS);
// Brasília não tem horário de verão desde 2019: UTC-3 o ano todo
const FUSO_MS = 3 * 60 * 60 * 1000;

export type NegocioMetrica = {
  id: string;
  nome: string;
  criadoEm: Date;
  ativo: boolean;
};
export type AgendamentoMetrica = { negocioId: string; criadoEm: Date };
export type AssinaturaMetrica = {
  negocioId: string;
  plano: string;
  valorCentavos: number;
  situacao: string;
};
export type DadosMetricas = {
  negocios: NegocioMetrica[];
  agendamentos: AgendamentoMetrica[];
  assinaturas: AssinaturaMetrica[];
  listaEspera: { criadoEm: Date }[];
  /** Negócios que já cadastraram algum horário de atendimento */
  negociosComHorario: string[];
};

export type Fase = { id: 0 | 1 | 2; nome: string; periodo: string };

export const FASES: Fase[] = [
  { id: 0, nome: "Validação", periodo: "até 19/01/2027" },
  { id: 1, nome: "Ajustes e lançamento pago", periodo: "20/01 a 30/06/2027" },
  { id: 2, nome: "Crescimento", periodo: "de 01/07/2027 em diante" },
];

/** Fase do roteiro numa data (fim da validação em 19/01/2027, fim da fase 1 em 30/06/2027). */
export function faseNaData(hoje: Date): Fase {
  const dia = diaBrasilia(hoje);
  if (dia <= "2027-01-19") return FASES[0];
  if (dia <= "2027-06-30") return FASES[1];
  return FASES[2];
}

/** "aaaa-mm-dd" no horário de Brasília. */
export function diaBrasilia(data: Date): string {
  return new Date(data.getTime() - FUSO_MS).toISOString().slice(0, 10);
}

/** Início (segunda-feira, 0h de Brasília) da semana da data. */
export function inicioDaSemana(data: Date): Date {
  const local = new Date(data.getTime() - FUSO_MS);
  const diasDesdeSegunda = (local.getUTCDay() + 6) % 7;
  const segunda = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() - diasDesdeSegunda,
  );
  return new Date(segunda + FUSO_MS);
}

export type Formato = "numero" | "pct" | "reais" | "dias" | "decimal";
export type Situacao = "na_meta" | "abaixo" | "alerta" | "sem_dados";

export type Indicador = {
  id: string;
  titulo: string;
  explicacao: string;
  valor: number | null;
  formato: Formato;
  /** min: quanto mais, melhor; max: quanto menos, melhor */
  sentido: "min" | "max";
  meta: number;
  metaTexto: string;
  alerta: number;
  alertaTexto: string;
  /** O alerta só vale a partir dessa data (aaaa-mm-dd); antes, abaixo da meta fica amarelo */
  alertaAPartirDe?: string;
  situacao: Situacao;
};

type DefinicaoIndicador = Omit<Indicador, "situacao">;

export function situacaoDoIndicador(
  def: DefinicaoIndicador,
  hoje: Date,
): Situacao {
  const { valor, sentido, meta, alerta, alertaAPartirDe } = def;
  if (valor === null) return "sem_dados";
  const atinge = sentido === "min" ? valor >= meta : valor <= meta;
  if (atinge) return "na_meta";
  const noAlerta = sentido === "min" ? valor < alerta : valor > alerta;
  const alertaValendo =
    !alertaAPartirDe || diaBrasilia(hoje) >= alertaAPartirDe;
  return noAlerta && alertaValendo ? "alerta" : "abaixo";
}

function mediana(valores: number[]): number | null {
  if (valores.length === 0) return null;
  const ordenados = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenados.length / 2);
  return ordenados.length % 2
    ? ordenados[meio]
    : (ordenados[meio - 1] + ordenados[meio]) / 2;
}

function pct(parte: number, total: number): number | null {
  return total === 0 ? null : Math.round((parte / total) * 100);
}

export type Resumo = {
  fase: Fase;
  /** Indicador principal: agendamentos feitos pelos clientes nos últimos 7 dias */
  agendamentos7d: number;
  agendamentos7dAnteriores: number;
  /** Agendamentos por semana (segunda a domingo), da mais antiga para a atual */
  semanas: { inicio: string; total: number }[];
  negociosCadastrados: number;
  negociosEmUso: number;
  negociosAtivos7d: number;
  pagantes: number;
  receitaMensalCentavos: number;
  listaEsperaTotal: number;
  listaEspera7d: number;
  indicadores: Indicador[];
  /** Passos da ativação das terapeutas, do cadastro ao uso frequente */
  funilAtivacao: { passo: string; total: number }[];
  /** Retenção por semana de entrada: % dos negócios com agendamento em cada semana depois do cadastro */
  coortes: Coorte[];
  /** Assinaturas em dia por plano */
  planos: { plano: string; total: number; receitaCentavos: number }[];
};

export type Coorte = {
  /** Segunda-feira da semana de entrada (aaaa-mm-dd) */
  semana: string;
  negocios: number;
  /** Semana 1, 2, ...: % com agendamento; null = semana ainda não terminou */
  semanas: (number | null)[];
};

export const SEMANAS_DE_RETENCAO = 8;

/** Tabela de retenção: cada linha é uma semana de entrada, cada coluna uma semana depois do cadastro. */
export function calcularCoortes(
  negocios: NegocioMetrica[],
  porNegocio: Map<string, number[]>,
  hoje: Date,
  quantasCoortes: number,
): Coorte[] {
  const agora = hoje.getTime();
  const semanaAtual = inicioDaSemana(hoje).getTime();
  const coortes: Coorte[] = [];
  for (let i = quantasCoortes - 1; i >= 0; i--) {
    const inicio = semanaAtual - i * 7 * DIA;
    const membros = negocios.filter(
      (n) => inicioDaSemana(n.criadoEm).getTime() === inicio,
    );
    if (membros.length === 0) continue;
    const semanas = Array.from({ length: SEMANAS_DE_RETENCAO }, (_, k) => {
      // Semana k+1 de cada negócio: dias 7k a 7(k+1) depois do próprio cadastro
      const elegiveis = membros.filter(
        (n) => agora - n.criadoEm.getTime() >= (k + 1) * 7 * DIA,
      );
      if (elegiveis.length < membros.length) return null;
      const ativos = membros.filter((n) =>
        (porNegocio.get(n.id) ?? []).some((t) => {
          const desde = t - n.criadoEm.getTime();
          return desde >= k * 7 * DIA && desde < (k + 1) * 7 * DIA;
        }),
      );
      return Math.round((ativos.length / membros.length) * 100);
    });
    coortes.push({
      semana: diaBrasilia(new Date(inicio)),
      negocios: membros.length,
      semanas,
    });
  }
  return coortes;
}

export function calcularMetricas(
  dados: DadosMetricas,
  hoje: Date,
  quantasSemanas = 8,
): Resumo {
  const agora = hoje.getTime();
  const negocios = dados.negocios;
  const fase = faseNaData(hoje);

  // Agendamentos por negócio, em ordem de criação
  const porNegocio = new Map<string, number[]>();
  for (const a of dados.agendamentos) {
    const lista = porNegocio.get(a.negocioId) ?? [];
    lista.push(a.criadoEm.getTime());
    porNegocio.set(a.negocioId, lista);
  }
  for (const lista of porNegocio.values()) lista.sort((x, y) => x - y);

  const nosUltimos = (dias: number, deslocamento = 0) =>
    dados.agendamentos.filter((a) => {
      const t = a.criadoEm.getTime();
      return (
        t > agora - (dias + deslocamento) * DIA &&
        t <= agora - deslocamento * DIA
      );
    });
  const ultimos7 = nosUltimos(7);
  const anteriores7 = nosUltimos(7, 7);

  // Semanas fechadas mais a atual
  const semanaAtual = inicioDaSemana(hoje).getTime();
  const semanas = Array.from({ length: quantasSemanas }, (_, i) => {
    const inicio = semanaAtual - (quantasSemanas - 1 - i) * 7 * DIA;
    const fim = inicio + 7 * DIA;
    const total = dados.agendamentos.filter((a) => {
      const t = a.criadoEm.getTime();
      return t >= inicio && t < fim;
    }).length;
    return { inicio: diaBrasilia(new Date(inicio)), total };
  });

  const comHorario = new Set(dados.negociosComHorario);
  const ativos = negocios.filter((n) => n.ativo);
  const emUso = negocios.filter((n) => (porNegocio.get(n.id)?.length ?? 0) > 0);
  const com3 = negocios.filter((n) => (porNegocio.get(n.id)?.length ?? 0) >= 3);
  const ativos7d = new Set(ultimos7.map((a) => a.negocioId));
  const ativosNaSemana = ativos.filter((n) => ativos7d.has(n.id));

  // Ativação: 1º agendamento de cliente em até 7 dias depois do cadastro do negócio.
  // Só conta negócios cadastrados há 7 dias ou mais (os novos ainda estão no prazo).
  const elegiveisAtivacao = negocios.filter(
    (n) => agora - n.criadoEm.getTime() >= 7 * DIA,
  );
  const ativados = elegiveisAtivacao.filter((n) => {
    const primeiro = porNegocio.get(n.id)?.[0];
    return primeiro !== undefined && primeiro - n.criadoEm.getTime() <= 7 * DIA;
  });
  const diasAtePrimeiro = emUso.map(
    (n) => (porNegocio.get(n.id)![0] - n.criadoEm.getTime()) / DIA,
  );

  // Retenção: entre os que já têm 8 semanas, quantos receberam agendamento na 8ª semana
  const retencao = (semana: number) => {
    const inicio = (semana - 1) * 7 * DIA;
    const fim = semana * 7 * DIA;
    const elegiveis = negocios.filter(
      (n) => agora - n.criadoEm.getTime() >= fim,
    );
    const retidos = elegiveis.filter((n) =>
      (porNegocio.get(n.id) ?? []).some(
        (t) =>
          t - n.criadoEm.getTime() >= inicio && t - n.criadoEm.getTime() < fim,
      ),
    );
    return pct(retidos.length, elegiveis.length);
  };

  const pagas = dados.assinaturas.filter((a) => a.situacao === "ativa");
  const atrasadas = dados.assinaturas.filter((a) => a.situacao === "atrasada");
  const comCobranca = pagas.length + atrasadas.length;
  const receita = pagas.reduce((soma, a) => soma + a.valorCentavos, 0);
  const espaco = pagas.filter((a) => a.plano === "espaco");

  const idsAtivos = new Set(ativosNaSemana.map((n) => n.id));
  const ultimos7DosAtivos = ultimos7.filter((a) =>
    idsAtivos.has(a.negocioId),
  ).length;
  const porAtivo =
    ativosNaSemana.length === 0
      ? null
      : Math.round((ultimos7DosAtivos / ativosNaSemana.length) * 10) / 10;
  const medianaDias = mediana(diasAtePrimeiro);

  const comuns = {
    ativacao: {
      id: "ativacao",
      titulo: "Ativação em até 7 dias",
      explicacao:
        "Parte dos negócios cadastrados há 7 dias ou mais que receberam o 1º agendamento de cliente em até 7 dias depois do cadastro",
      valor: pct(ativados.length, elegiveisAtivacao.length),
      formato: "pct",
      sentido: "min",
      meta: 60,
      metaTexto: "60% ou mais",
      alerta: 40,
      alertaTexto: "menos de 40%",
    },
    tempo: {
      id: "tempo-primeiro",
      titulo: "Tempo até o 1º agendamento",
      explicacao:
        "Metade dos negócios recebeu o 1º agendamento de cliente em até este número de dias",
      valor: medianaDias === null ? null : Math.round(medianaDias * 10) / 10,
      formato: "dias",
      sentido: "max",
      meta: 3,
      metaTexto: "até 3 dias",
      alerta: 7,
      alertaTexto: "mais de 7 dias",
    },
    porAtivo: {
      id: "por-ativo",
      titulo: "Agendamentos por negócio ativo",
      explicacao:
        "Agendamentos de clientes nos últimos 7 dias, divididos pelo número de negócios que receberam pelo menos 1",
      valor: porAtivo,
      formato: "decimal",
      sentido: "min",
      meta: 5,
      metaTexto: "5 ou mais por semana",
      alerta: 2,
      alertaTexto: "menos de 2 por semana",
    },
    ativos: {
      id: "ativos-semana",
      titulo: "Negócios ativos na semana",
      explicacao:
        "Parte dos negócios ligados que receberam pelo menos 1 agendamento nos últimos 7 dias",
      valor: pct(ativosNaSemana.length, ativos.length),
      formato: "pct",
      sentido: "min",
      meta: 70,
      metaTexto: "70% ou mais",
      alerta: 50,
      alertaTexto: "menos de 50%",
    },
    retencao8: {
      id: "retencao-8",
      titulo: "Ainda ativos na 8ª semana",
      explicacao:
        "Dos negócios com 8 semanas ou mais, quantos receberam agendamento na 8ª semana depois do cadastro",
      valor: retencao(8),
      formato: "pct",
      sentido: "min",
      meta: 60,
      metaTexto: "60% ou mais",
      alerta: 40,
      alertaTexto: "menos de 40%",
    },
    atraso: {
      id: "atraso",
      titulo: "Assinaturas em atraso",
      explicacao:
        "Assinaturas atrasadas entre as que têm cobrança em andamento",
      valor: pct(atrasadas.length, comCobranca),
      formato: "pct",
      sentido: "max",
      meta: 5,
      metaTexto: "até 5%",
      alerta: 10,
      alertaTexto: "mais de 10%",
    },
  } satisfies Record<string, DefinicaoIndicador>;

  let definicoes: DefinicaoIndicador[];
  if (fase.id === 0) {
    definicoes = [
      {
        id: "em-uso",
        titulo: "Negócios em uso",
        explicacao:
          "Negócios que já receberam pelo menos 1 agendamento de cliente",
        valor: emUso.length,
        formato: "numero",
        sentido: "min",
        meta: 15,
        metaTexto: "15 ou mais até 19/01",
        alerta: 8,
        alertaTexto: "menos de 8 em 10/01",
        alertaAPartirDe: "2027-01-10",
      },
      {
        id: "com-3",
        titulo: "Negócios com 3 ou mais agendamentos",
        explicacao:
          "Negócios que já receberam 3 ou mais agendamentos de clientes",
        valor: com3.length,
        formato: "numero",
        sentido: "min",
        meta: 8,
        metaTexto: "8 ou mais até 19/01",
        alerta: 4,
        alertaTexto: "menos de 4 em 10/01",
        alertaAPartirDe: "2027-01-10",
      },
      comuns.ativacao,
      comuns.tempo,
      comuns.porAtivo,
    ];
  } else {
    const fase1 = fase.id === 1;
    const ateAbril = diaBrasilia(hoje) <= "2027-04-30";
    definicoes = [
      {
        id: "pagantes",
        titulo: "Assinaturas pagas",
        explicacao: "Assinaturas em dia",
        valor: pagas.length,
        formato: "numero",
        sentido: "min",
        meta: fase1 ? (ateAbril ? 30 : 50) : 150,
        metaTexto: fase1
          ? ateAbril
            ? "30 até 30/04"
            : "50 até 30/06"
          : "150 até 31/12/2027",
        alerta: fase1 ? 20 : 90,
        alertaTexto: fase1 ? "menos de 20 em 30/04" : "menos de 90 em 30/09",
        alertaAPartirDe: fase1 ? "2027-04-30" : "2027-09-30",
      },
      {
        id: "receita",
        titulo: "Receita mensal recorrente",
        explicacao: "Soma das mensalidades das assinaturas em dia",
        valor: receita,
        formato: "reais",
        sentido: "min",
        meta: fase1 ? (ateAbril ? 90000 : 190000) : 800000,
        metaTexto: fase1
          ? ateAbril
            ? "R$ 900 até 30/04"
            : "cerca de R$ 1.900 até 30/06"
          : "cerca de R$ 8.000 até 31/12/2027",
        alerta: fase1 ? 60000 : 450000,
        alertaTexto: fase1
          ? "abaixo de R$ 600 em 30/04"
          : "abaixo de R$ 4.500 em 30/09",
        alertaAPartirDe: fase1 ? "2027-04-30" : "2027-09-30",
      },
      comuns.ativos,
      comuns.retencao8,
      comuns.atraso,
      comuns.ativacao,
      ...(fase1
        ? []
        : [
            {
              id: "plano-espaco",
              titulo: "Plano Espaço entre os pagantes",
              explicacao:
                "Parte das assinaturas em dia que são do plano Espaço",
              valor: pct(espaco.length, pagas.length),
              formato: "pct",
              sentido: "min",
              meta: 20,
              metaTexto: "20% ou mais",
              alerta: 10,
              alertaTexto: "menos de 10%",
            } satisfies DefinicaoIndicador,
          ]),
    ];
  }

  const seteDias = agora - 7 * DIA;
  return {
    fase,
    agendamentos7d: ultimos7.length,
    agendamentos7dAnteriores: anteriores7.length,
    semanas,
    negociosCadastrados: negocios.length,
    negociosEmUso: emUso.length,
    negociosAtivos7d: ativosNaSemana.length,
    pagantes: pagas.length,
    receitaMensalCentavos: receita,
    listaEsperaTotal: dados.listaEspera.length,
    listaEspera7d: dados.listaEspera.filter(
      (l) => l.criadoEm.getTime() > seteDias,
    ).length,
    indicadores: definicoes.map((d) => ({
      ...d,
      situacao: situacaoDoIndicador(d, hoje),
    })),
    funilAtivacao: [
      { passo: "Fizeram o cadastro", total: negocios.length },
      // Quem já recebeu agendamento passou por este passo, mesmo que hoje não tenha horário ativo
      {
        passo: "Preencheram os horários",
        total: negocios.filter(
          (n) =>
            comHorario.has(n.id) || (porNegocio.get(n.id)?.length ?? 0) > 0,
        ).length,
      },
      { passo: "Receberam o 1º agendamento", total: emUso.length },
      { passo: "Receberam 3 ou mais agendamentos", total: com3.length },
    ],
    // Pelo menos 9 semanas de entrada, para a semana 8 da retenção sempre aparecer
    coortes: calcularCoortes(
      negocios,
      porNegocio,
      hoje,
      Math.max(quantasSemanas, SEMANAS_DE_RETENCAO + 1),
    ),
    planos: [...PLANOS_CONHECIDOS, "outros"]
      .map((plano) => {
        const doPlano = pagas.filter((a) =>
          plano === "outros"
            ? !PLANOS_CONHECIDOS.includes(a.plano)
            : a.plano === plano,
        );
        return {
          plano,
          total: doPlano.length,
          receitaCentavos: doPlano.reduce(
            (soma, a) => soma + a.valorCentavos,
            0,
          ),
        };
      })
      .filter((p) => p.plano !== "outros" || p.total > 0),
  };
}
