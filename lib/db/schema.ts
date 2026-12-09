// Schema Drizzle — espelha supabase/migrations/0001..0005 (ver plano de migração)
//
// O que NÃO está aqui, por não ser expressável no DSL do Drizzle, e vive em
// drizzle/<gerado>_extra.sql (extensions, a constraint EXCLUDE USING GIST de
// agendamentos e os triggers de atualizado_em):
//   - CREATE EXTENSION pgcrypto / btree_gist
//   - agendamentos_sem_sobreposicao (EXCLUDE USING GIST ... WHERE ...)
//   - set_atualizado_em() + triggers BEFORE UPDATE
//
// Separação por negócio: RLS do Postgres desde a migração 0009 (lib/db/isolamento.ts);
// permissões (quem é admin, tokens públicos) ficam na camada de aplicação.

import { randomUUID } from "crypto";
import { sql, relations } from "drizzle-orm";
import {
  pgTable,
  pgEnum,
  uuid,
  text,
  boolean,
  timestamp,
  date,
  time,
  smallint,
  integer,
  uniqueIndex,
  index,
  check,
  primaryKey,
  unique,
} from "drizzle-orm/pg-core";

// ─── Enums ───────────────────────────────────────────────────

export const appointmentStatusEnum = pgEnum("appointment_status", [
  "pendente",
  "confirmado",
  "cancelado",
  "realizado",
  "nao_compareceu",
]);

export const emailEventoEnum = pgEnum("email_evento", [
  "confirmacao_agendamento",
  "lembrete_24h",
  "cancelamento",
  "confirmacao_casa",
  "alteracao",
]);

export const emailStatusEnum = pgEnum("email_status", ["enviado", "falhou"]);

export const recorrenciaTipoEnum = pgEnum("recorrencia_tipo", [
  "nenhuma",
  "semanal",
  "quinzenal",
  "mensal",
]);

// ─── negocios ────────────────────────────────────────────────
// Cada negócio que usa o sistema (SaaS). Todas as tabelas de dados têm
// negocio_id: as consultas sempre filtram por ele (lib/negocio). A Casa de Vó
// Sebastiana é o negócio nº 1 (NEGOCIO_CASA_ID), criado na migração 0008.

export const negocios = pgTable(
  "negocios",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    slug: text("slug").notNull().unique("negocios_slug_unique"),
    nome: text("nome").notNull(),
    ativo: boolean("ativo").notNull().default(true),
    /**
     * Quando o negócio foi desligado (pela plataforma ou pelo fim da assinatura). O dono
     * ainda baixa os dados por PRAZO_EXPORTACAO_DIAS a partir daqui (lib/negocio/encerramento.ts).
     */
    desligadoEm: timestamp("desligado_em", { withTimezone: true }),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Identidade nas páginas e nos e-mails (lib/negocio/identidade.ts)
    /** Forma curta usada no meio das frases ("confirmado pela Casa"); vazio = o nome. */
    apelido: text("apelido"),
    /** Artigo do nome: 'f' (a/na/da/pela), 'm' (o/no/do/pelo) ou 'n' (sem artigo). */
    genero: text("genero").notNull().default("n"),
    /** Frase de apresentação: página inicial e descrição para buscadores. */
    descricao: text("descricao"),
    /** Segmento mostrado no rodapé (ex.: "Umbanda"). */
    segmento: text("segmento"),
    /** Título da aba do navegador; vazio = "<nome> — Agendamento online". */
    tituloSite: text("titulo_site"),
    /**
     * O que o agendamento revela quando é dado sensível pela LGPD, completando "o pedido
     * mostra que você procura ..." (ex.: "atendimento espiritual na Umbanda"). Vazio = não revela.
     */
    servicoSensivel: text("servico_sensivel"),
    /** Despedida dos e-mails de agendamento (ex.: "Que a energia do Orixá abençoe você!"); vazio = nenhuma. */
  despedida: text('despedida'),
    /** Despedida dos e-mails aos profissionais; vazio = "Bom trabalho!". */
    despedidaProfissional: text('despedida_profissional'),
  /** Imagens do logo (caminhos no site); sem elas, as páginas mostram o nome. */
    logoHorizontal: text("logo_horizontal"),
    logoVertical: text("logo_vertical"),
    /** Logo enviado pelo painel (base64), servido em /api/logo/<id>; os caminhos acima apontam para ele. */
    logoImagem: text("logo_imagem"),
    /** Tipo do logo enviado: image/png, image/jpeg ou image/webp. */
    logoTipo: text("logo_tipo"),
    /** Cor principal das páginas e dos e-mails ("#2D69AA"); vazio = a da Calmarca (lib/negocio/cores.ts). */
    corPrincipal: text("cor_principal"),
    /** Ícone da aba e do celular (caminho no site); vazio = sai do logo, ou o da Calmarca. */
    icone: text("icone"),
    /** Ícone enviado pelo painel (base64), servido em /api/icone/<id>; o caminho acima aponta para ele. */
    iconeImagem: text("icone_imagem"),
    iconeTipo: text("icone_tipo"),
    /** Imagem de compartilhamento (WhatsApp, redes); vazio = gerada com logo e nome em /api/compartilhar/<id>. */
    imagemCompartilhar: text("imagem_compartilhar"),
    /** Descrição da imagem de compartilhamento para leitores de tela; vazio = o nome do negócio. */
    imagemCompartilharAlt: text("imagem_compartilhar_alt"),
    /** Imagem de compartilhamento enviada pelo painel (base64), servida em /api/compartilhar/<id>. */
    compartilharImagem: text("compartilhar_imagem"),
    compartilharTipo: text("compartilhar_tipo"),
    // Como o negócio chama quem atende e quem é atendido; vazio = profissional/cliente
    termoProfissional: text("termo_profissional"),
    termoProfissionais: text("termo_profissionais"),
    termoCliente: text("termo_cliente"),
    termoClientes: text("termo_clientes"),
    /**
     * Agenda separada por profissional (plano Espaço): cada profissional tem a própria
     * grade de horários e o cliente escolhe com quem quer ser atendido.
     */
    agendaPorProfissional: boolean("agenda_por_profissional").notNull().default(false),
    /**
     * Código secreto do link de assinatura da agenda do negócio inteiro (Google Agenda,
     * iPhone, Outlook): /portal/agenda/<código>.ics. Gerar outro invalida o antigo.
     */
    tokenAgenda: text("token_agenda")
      .notNull()
      .unique("negocios_token_agenda_unique")
      .default(sql`encode(gen_random_bytes(24), 'hex')`),
  },
  (t) => [check("negocios_genero_valido", sql`${t.genero} in ('f', 'm', 'n')`)],
);

// Assinatura do sistema de cada negócio, cobrada pelo Asaas (lib/cobranca).
// Fora da barreira por negócio: é lida pela plataforma e pelo aviso do Asaas,
// que chega sem negócio atual.
export const assinaturas = pgTable(
  'assinaturas',
  {
    negocioId: uuid('negocio_id')
      .primaryKey()
      .references(() => negocios.id, { onDelete: 'cascade' }),
    /** solo, espaco ou fundador (lib/cobranca/planos.ts) */
    plano: text('plano').notNull(),
    valorCentavos: integer('valor_centavos').notNull(),
    /** aguardando (sem pagamento ainda), ativa, atrasada ou cancelada */
    situacao: text('situacao').notNull().default('aguardando'),
    asaasClienteId: text('asaas_cliente_id'),
    asaasAssinaturaId: text('asaas_assinatura_id').unique('assinaturas_asaas_assinatura_unica'),
    /** Página de pagamento da cobrança em aberto (Pix, cartão ou boleto, à escolha de quem paga) */
    linkPagamento: text('link_pagamento'),
    proximoVencimento: date('proximo_vencimento'),
    /** Até quando está pago (vencimento da última cobrança paga + 1 mês) */
    pagoAte: date('pago_ate'),
    /**
     * Vencimento da cobrança que está atrasada (null = sem atraso). Com mais de 15 dias
     * de atraso o negócio fica suspenso até o pagamento (lib/negocio/suspensao.ts).
     */
    atrasadaDesde: date('atrasada_desde'),
    /** Quando o fim da assinatura cancelada desligou o negócio (null = ainda não desligou) */
    encerradaEm: timestamp('encerrada_em', { withTimezone: true }),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    check('assinaturas_plano_valido', sql`${t.plano} in ('solo', 'espaco', 'fundador')`),
    check('assinaturas_situacao_valida', sql`${t.situacao} in ('aguardando', 'ativa', 'atrasada', 'cancelada')`),
  ]
)

// Avisos do Asaas já tratados (o Asaas pode mandar o mesmo aviso mais de uma vez).
export const eventosAsaas = pgTable('eventos_asaas', {
  id: text('id').primaryKey(),
  evento: text('evento').notNull(),
  recebidoEm: timestamp('recebido_em', { withTimezone: true }).notNull().defaultNow(),
})

// Aceite dos termos de uso e da política de privacidade da Calmarca por quem
// administra um negócio (lib/termos.ts): uma linha por e-mail e versão aceita, com a
// data. Da plataforma, sem negócio: fica fora da barreira por negócio (RLS ligada
// sem regra para o papel app_negocio, ver 0021_suspensao_e_termos.sql).
export const aceitesTermos = pgTable(
  'aceites_termos',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    /** Sempre em minúsculas */
    email: text('email').notNull(),
    /** Versão dos textos aceitos (VERSAO_TERMOS em lib/termos.ts) */
    versao: text('versao').notNull(),
    aceitoEm: timestamp('aceito_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('aceites_termos_email_versao_unico').on(t.email, t.versao),
    check('aceites_termos_email_minusculo', sql`${t.email} = lower(${t.email})`),
  ]
)

// Lista de espera da Calmarca (página /calmarca): quem quer usar o sistema e
// aguarda convite. Da plataforma, sem negócio: fica fora da barreira por negócio
// (RLS ligada sem regra para o papel app_negocio, ver 0014_lista_espera.sql).
export const listaEspera = pgTable(
  'lista_espera',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    nome: text('nome').notNull(),
    /** Sempre em minúsculas; um pedido por e-mail */
    email: text('email').notNull(),
    whatsapp: text('whatsapp'),
    /** O que a pessoa faz (ex.: psicóloga, massoterapeuta, espaço de yoga) */
    atividade: text('atividade').notNull(),
    cidade: text('cidade'),
    /** sozinho ou espaco */
    formato: text('formato').notNull(),
    /** Marcou a caixa opcional para receber novidades da Calmarca por e-mail */
    aceitaNovidades: boolean('aceita_novidades').notNull().default(false),
    /** Quando marcou a caixa (prova do consentimento); vazio se não marcou */
    novidadesAutorizadasEm: timestamp('novidades_autorizadas_em', { withTimezone: true }),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('lista_espera_email_unico').on(t.email),
    check('lista_espera_formato_valido', sql`${t.formato} in ('sozinho', 'espaco')`),
    check('lista_espera_email_minusculo', sql`${t.email} = lower(${t.email})`),
  ]
)

// Quem administra cada negócio (entrada por convite: a plataforma cadastra o e-mail).
// Sem negocio_id na barreira do banco: é lida no login, antes de haver negócio atual.
export const membrosNegocio = pgTable(
  'membros_negocio',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    negocioId: uuid('negocio_id')
      .notNull()
      .references(() => negocios.id, { onDelete: 'cascade' }),
    /** Sempre em minúsculas */
    email: text('email').notNull(),
    papel: text('papel').notNull().default('dono'),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('membros_negocio_unico').on(t.negocioId, t.email),
    index('membros_negocio_email_idx').on(t.email),
    check('membros_negocio_papel_valido', sql`${t.papel} in ('dono')`),
    check('membros_negocio_email_minusculo', sql`${t.email} = lower(${t.email})`),
  ]
)

const colunaNegocio = () =>
  uuid("negocio_id")
    .notNull()
    .references(() => negocios.id, { onDelete: "restrict" });

// ─── clientes ────────────────────────────────────────────────

export const clientes = pgTable(
  "clientes",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    negocioId: colunaNegocio(),
    nome: text("nome").notNull(),
    telefone: text("telefone").notNull(),
    email: text("email"),
    notas: text("notas"),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    // Quando a pessoa marcou a autorização de uso dos dados no formulário público (LGPD)
    consentimentoEm: timestamp("consentimento_em", { withTimezone: true }),
    // Versão do texto aceito (lib/consentimento.ts → VERSAO_TEXTOS_LGPD)
    consentimentoVersao: text("consentimento_versao"),
    // Quando a pessoa pediu os avisos pelo WhatsApp no formulário; vazio = não quer (lib/whatsapp)
    whatsappAutorizadoEm: timestamp("whatsapp_autorizado_em", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("clientes_negocio_telefone_unique").on(t.negocioId, t.telefone),
  ],
);

// ─── grade_horarios ──────────────────────────────────────────

export const gradeHorarios = pgTable(
  "grade_horarios",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    negocioId: colunaNegocio(),
    /** Profissional dono do horário (agenda por profissional); vazio = horário do negócio. */
    mediumId: uuid("medium_id").references(() => mediuns.id, { onDelete: "cascade" }),
    diaSemana: smallint("dia_semana").notNull(),
    horaInicio: time("hora_inicio").notNull(),
    horaFim: time("hora_fim").notNull(),
    ativo: boolean("ativo").notNull().default(true),
  },
  (t) => [
    unique("grade_horarios_unique")
      .on(t.negocioId, t.mediumId, t.diaSemana, t.horaInicio)
      .nullsNotDistinct(),
    check(
      "grade_horarios_dia_semana_check",
      sql`${t.diaSemana} BETWEEN 0 AND 6`,
    ),
  ],
);

// ─── datas_bloqueadas ────────────────────────────────────────

export const datasBloqueadas = pgTable(
  "datas_bloqueadas",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    negocioId: colunaNegocio(),
    /** Bloqueio de um profissional só (agenda por profissional); vazio = vale para o negócio todo. */
    mediumId: uuid("medium_id").references(() => mediuns.id, { onDelete: "cascade" }),
    dataBloqueada: date("data_bloqueada").notNull(),
    horaInicio: time("hora_inicio"),
    horaFim: time("hora_fim"),
    motivo: text("motivo"),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex("datas_bloqueadas_unique").on(
      t.negocioId,
      sql`coalesce(${t.mediumId}, '00000000-0000-0000-0000-000000000000'::uuid)`,
      t.dataBloqueada,
      t.horaInicio,
    ),
  ],
);

// ─── mediuns ─────────────────────────────────────────────────

export const mediuns = pgTable("mediuns", {
  id: uuid("id")
    .primaryKey()
    .default(sql`gen_random_uuid()`),
  negocioId: colunaNegocio(),
  nome: text("nome").notNull(),
  especialidade: text("especialidade"),
  telefone: text("telefone"),
  email: text("email"),
  tokenAcesso: text("token_acesso")
    .notNull()
    .unique("mediuns_token_acesso_unique")
    .default(sql`encode(gen_random_bytes(24), 'hex')`),
  /** Link fixo da sala de atendimento online (Zoom, Meet...); vazio = o do negócio. */
  linkSala: text("link_sala"),
  /**
   * Código secreto do link de assinatura da agenda deste profissional (separado do
   * acesso ao portal): /portal/agenda/<código>.ics. Gerar outro invalida o antigo.
   */
  tokenAgenda: text("token_agenda")
    .notNull()
    .unique("mediuns_token_agenda_unique")
    .default(sql`encode(gen_random_bytes(24), 'hex')`),
  ativo: boolean("ativo").notNull().default(true),
  criadoEm: timestamp("criado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// ─── eventos ─────────────────────────────────────────────────

export const eventos = pgTable(
  "eventos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    negocioId: colunaNegocio(),
    titulo: text("titulo").notNull(),
    descricao: text("descricao"),
    dataInicio: date("data_inicio").notNull(),
    horaInicio: time("hora_inicio").notNull(),
    horaFim: time("hora_fim").notNull(),
    capacidade: integer("capacidade").notNull().default(10),
    recorrencia: recorrenciaTipoEnum("recorrencia")
      .notNull()
      .default("nenhuma"),
    dataFimRecorrencia: date("data_fim_recorrencia"),
    lembreteHoras: integer("lembrete_horas").notNull().default(24),
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_eventos_ativo_data").on(t.ativo, t.dataInicio),
    check("eventos_capacidade_check", sql`${t.capacidade} > 0`),
    check("eventos_lembrete_horas_check", sql`${t.lembreteHoras} > 0`),
    check("eventos_hora_valida", sql`${t.horaFim} > ${t.horaInicio}`),
    check(
      "eventos_recorrencia_valida",
      sql`${t.dataFimRecorrencia} IS NULL OR ${t.dataFimRecorrencia} >= ${t.dataInicio}`,
    ),
  ],
);

// ─── agendamentos ────────────────────────────────────────────
// A constraint EXCLUDE USING GIST (agendamentos_sem_sobreposicao) não é
// expressável aqui — está em drizzle/<gerado>_extra.sql.

export const agendamentos = pgTable(
  "agendamentos",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    negocioId: colunaNegocio(),
    clienteId: uuid("cliente_id")
      .notNull()
      .references(() => clientes.id, { onDelete: "restrict" }),
    dataAgendada: date("data_agendada").notNull(),
    horaInicio: time("hora_inicio").notNull(),
    horaFim: time("hora_fim").notNull(),
    status: appointmentStatusEnum("status").notNull().default("pendente"),
    notas: text("notas"),
    motivoCancelamento: text("motivo_cancelamento"),
    mediumId: uuid("medium_id").references(() => mediuns.id, {
      onDelete: "set null",
    }),
    eventoId: uuid("evento_id").references(() => eventos.id, {
      onDelete: "restrict",
    }),
    /**
     * Marcado na agenda do profissional (medium_id) e não na do negócio: a regra de
     * "um atendimento por horário" passa a valer por profissional (ver 0015).
     */
    porProfissional: boolean("por_profissional").notNull().default(false),
    /** Atendimento online: o cliente recebe o link da sala (lib/agendamento/sala.ts). */
    online: boolean("online").notNull().default(false),
    tokenPublico: text("token_publico")
      .notNull()
      .unique("agendamentos_token_publico_unique")
      .default(sql`encode(gen_random_bytes(24), 'hex')`),
    lembreteEnviado: boolean("lembrete_enviado").notNull().default(false),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("agendamentos_data_idx").on(t.negocioId, t.dataAgendada),
    index("agendamentos_status_idx").on(t.status),
    index("agendamentos_token_idx").on(t.tokenPublico),
    index("idx_agendamentos_medium").on(t.mediumId),
    index("idx_agendamentos_evento")
      .on(t.eventoId, t.dataAgendada)
      .where(sql`${t.eventoId} IS NOT NULL`),
    index("agendamentos_lembrete_idx")
      .on(t.dataAgendada, t.lembreteEnviado)
      .where(sql`${t.status} = 'confirmado' AND ${t.lembreteEnviado} = FALSE`),
  ],
);

export const agendamentosRelations = relations(agendamentos, ({ one }) => ({
  cliente: one(clientes, {
    fields: [agendamentos.clienteId],
    references: [clientes.id],
  }),
  medium: one(mediuns, {
    fields: [agendamentos.mediumId],
    references: [mediuns.id],
  }),
  evento: one(eventos, {
    fields: [agendamentos.eventoId],
    references: [eventos.id],
  }),
}));

// ─── logs_email ──────────────────────────────────────────────
// Histórico dos e-mails enviados ao consulente (avisos à Casa e aos médiuns não entram).

export const logsEmail = pgTable(
  "logs_email",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    negocioId: colunaNegocio(),
    agendamentoId: uuid("agendamento_id")
      .notNull()
      .references(() => agendamentos.id, { onDelete: "cascade" }),
    evento: emailEventoEnum("evento").notNull(),
    paraEmail: text("para_email").notNull(),
    assunto: text("assunto").notNull(),
    idMensagemProvedor: text("id_mensagem_provedor"),
    status: emailStatusEnum("status").notNull(),
    mensagemErro: text("mensagem_erro"),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [index("logs_email_agendamento_idx").on(t.agendamentoId)],
);

// ─── email_queue ─────────────────────────────────────────────
// E-mails que falharam, reenviados pelo cron (app/api/cron/lembretes).

export const emailQueue = pgTable(
  "email_queue",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    negocioId: colunaNegocio(),
    agendamentoId: uuid("agendamento_id").references(() => agendamentos.id, {
      onDelete: "set null",
    }),
    destinatarios: text("destinatarios").notNull(), // separados por vírgula
    assunto: text("assunto").notNull(),
    texto: text("texto").notNull(),
    html: text("html").notNull(),
    tipo: text("tipo").notNull(),
    tentativas: integer("tentativas").notNull().default(0),
    maxTentativas: integer("max_tentativas").notNull().default(3),
    status: text("status").notNull().default("pendente"),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    proximoRetry: timestamp("proximo_retry", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("email_queue_pendentes")
      .on(t.status, t.proximoRetry)
      .where(sql`${t.status} = 'pendente'`),
    check(
      "email_queue_tipo_check",
      sql`${t.tipo} IN ('confirmacao', 'lembrete_24h', 'cancelamento', 'admin', 'medium', 'confirmacao_casa', 'alteracao')`,
    ),
    check(
      "email_queue_status_check",
      sql`${t.status} IN ('pendente', 'enviado', 'falhou')`,
    ),
  ],
);

// ─── configuracoes_casa ──────────────────────────────────────
// Uma linha por negócio: dados editados no painel e usados no site e nos e-mails.

export const configuracoesCasa = pgTable("configuracoes_casa", {
  negocioId: colunaNegocio().primaryKey(),
  endereco: text("endereco"),
  linkMapa: text("link_mapa"),
  emailContato: text("email_contato"),
  telefoneContato: text("telefone_contato"),
  orientacoes: text("orientacoes"),
  politicaCancelamento: text("politica_cancelamento"),
  responsavelDados: text("responsavel_dados"),
  // Para onde o site repassa o que chega no e-mail de contato (recebido pelo Resend)
  emailRepasse: text("email_repasse"),
  // Avisos de agendamento pelo WhatsApp (lib/whatsapp): ligados pelo negócio no painel
  whatsappAvisos: boolean("whatsapp_avisos").notNull().default(false),
  // Celular que recebe pelo WhatsApp os avisos de novo pedido, remarcação e cancelamento
  whatsappDono: text("whatsapp_dono"),
  // Atendimento online (lib/agendamento/sala.ts): presencial, online ou os dois
  modalidade: text("modalidade").notNull().default("presencial"),
  // Link fixo da sala online do negócio (Zoom, Meet...); cada profissional pode ter o seu
  linkSala: text("link_sala"),
  // Links de assinatura da agenda: mostrar nome completo, telefone e observações (padrão: só o primeiro nome)
  agendaDetalhada: boolean("agenda_detalhada").notNull().default(false),
  atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
    .notNull()
    .defaultNow(),
}, (t) => [
  check("configuracoes_casa_modalidade_valida", sql`${t.modalidade} in ('presencial', 'online', 'ambos')`),
]);

// ─── recados ─────────────────────────────────────────────────

export const recados = pgTable(
  "recados",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    negocioId: colunaNegocio(),
    titulo: text("titulo").notNull(),
    conteudo: text("conteudo").notNull(),
    prioridade: text("prioridade").notNull().default("normal"),
    fixado: boolean("fixado").notNull().default(false),
    ativo: boolean("ativo").notNull().default(true),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atualizadoEm: timestamp("atualizado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index("idx_recados_ativo")
      .on(t.fixado.desc(), t.criadoEm.desc())
      .where(sql`${t.ativo} = true`),
    check(
      "recados_prioridade_check",
      sql`${t.prioridade} IN ('normal', 'importante', 'urgente')`,
    ),
  ],
);

// ─── pedidos_dados ───────────────────────────────────────────
// Pedidos do cliente para corrigir ou apagar os próprios dados (LGPD, art. 18), feitos
// pelo "Meus agendamentos" (lib/pedidos-dados). Guarda o e-mail, e não o cadastro, para o
// registro continuar existindo depois que o negócio apagar os dados a pedido do cliente.
export const pedidosDados = pgTable(
  "pedidos_dados",
  {
    id: uuid("id")
      .primaryKey()
      .default(sql`gen_random_uuid()`),
    negocioId: colunaNegocio(),
    /** e-mail confirmado pelo link de acesso, em minúsculas */
    email: text("email").notNull(),
    /** correcao ou exclusao (lib/pedidos-dados/regras.ts) */
    tipo: text("tipo").notNull(),
    mensagem: text("mensagem"),
    /** aberto ou atendido */
    situacao: text("situacao").notNull().default("aberto"),
    criadoEm: timestamp("criado_em", { withTimezone: true })
      .notNull()
      .defaultNow(),
    atendidoEm: timestamp("atendido_em", { withTimezone: true }),
    /** e-mail de quem marcou como atendido no painel */
    atendidoPor: text("atendido_por"),
  },
  (t) => [
    index("pedidos_dados_negocio_situacao_idx").on(t.negocioId, t.situacao, t.criadoEm),
    check("pedidos_dados_tipo_valido", sql`${t.tipo} in ('correcao', 'exclusao')`),
    check("pedidos_dados_situacao_valida", sql`${t.situacao} in ('aberto', 'atendido')`),
    check("pedidos_dados_email_minusculo", sql`${t.email} = lower(${t.email})`),
  ],
);

// ─── Auth.js (schema padrão do @auth/drizzle-adapter) ────────
// Sessão é JWT (ver Contexto do plano) — accounts/sessions ficam sem uso em
// runtime (sem OAuth, sem DB sessions), mas são mantidas para seguir o
// contrato padrão do adapter em vez de um subconjunto customizado.

export const authUsers = pgTable("auth_users", {
  id: text("id")
    .primaryKey()
    .$defaultFn(() => randomUUID()),
  name: text("name"),
  email: text("email").notNull().unique("auth_users_email_unique"),
  emailVerified: timestamp("email_verified", { withTimezone: true }),
  image: text("image"),
});

// Nomes de propriedade JS em snake_case aqui (refresh_token, access_token, ...)
// são exigidos pelo shape estrutural DefaultPostgresAccountsTable do
// @auth/drizzle-adapter — ver node_modules/@auth/drizzle-adapter/lib/pg.d.ts.
export const authAccounts = pgTable(
  "auth_accounts",
  {
    userId: text("user_id")
      .notNull()
      .references(() => authUsers.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ columns: [t.provider, t.providerAccountId] })],
);

export const authSessions = pgTable("auth_sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: text("user_id")
    .notNull()
    .references(() => authUsers.id, { onDelete: "cascade" }),
  expires: timestamp("expires", { withTimezone: true }).notNull(),
});

export const authVerificationTokens = pgTable(
  "auth_verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.identifier, t.token] })],
);

// ─── Suporte e saúde do sistema (da plataforma, fora da barreira por negócio) ──

// Chamados abertos pelo botão "Relatar problema" (painel e páginas públicas).
// Só a plataforma lê todos; quem abriu pelo painel vê os próprios (pelo e-mail).
export const chamados = pgTable(
  'chamados',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    /** Número que a pessoa recebe (nº 12); sequencial, nunca reaproveitado */
    numero: integer('numero').generatedAlwaysAsIdentity().notNull(),
    /** Negócio da página ou do painel onde o problema apareceu; vazio = página da Calmarca */
    negocioId: uuid('negocio_id').references(() => negocios.id, { onDelete: 'set null' }),
    /** painel (dono do negócio) ou pagina (cliente, nas páginas públicas) */
    origem: text('origem').notNull(),
    nome: text('nome'),
    /** Para a resposta; obrigatório no painel, opcional nas páginas públicas */
    email: text('email'),
    descricao: text('descricao').notNull(),
    /** Endereço da página, sem códigos de acesso (lib/suporte/chamados.ts) */
    pagina: text('pagina'),
    /** Navegador e sistema, resumidos (ex.: "Chrome 131 · Android") */
    navegador: text('navegador'),
    /** Imagem da tela enviada pela pessoa (opcional), em base64 */
    printImagem: text('print_imagem'),
    printTipo: text('print_tipo'),
    /** aberto, andamento ou resolvido */
    estado: text('estado').notNull().default('aberto'),
    /** Resposta enviada por e-mail a quem abriu, ao resolver */
    resposta: text('resposta'),
    criadoEm: timestamp('criado_em', { withTimezone: true }).notNull().defaultNow(),
    atualizadoEm: timestamp('atualizado_em', { withTimezone: true }).notNull().defaultNow(),
    resolvidoEm: timestamp('resolvido_em', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('chamados_numero_unico').on(t.numero),
    index('chamados_email_idx').on(t.email),
    check('chamados_origem_valida', sql`${t.origem} in ('painel', 'pagina')`),
    check('chamados_estado_valido', sql`${t.estado} in ('aberto', 'andamento', 'resolvido')`),
  ]
)

// Erros do sistema agrupados por assinatura (mesmo erro, mesma linha, com contagem).
// Gravados por instrumentation.ts (servidor) e /api/erros (navegador), sem dados
// pessoais: e-mails, números e códigos são mascarados antes (lib/erros/mascarar.ts).
export const errosSistema = pgTable(
  'erros_sistema',
  {
    id: uuid('id').primaryKey().default(sql`gen_random_uuid()`),
    assinatura: text('assinatura').notNull(),
    /** servidor, navegador ou registro (linha de erro nos registros do servidor) */
    origem: text('origem').notNull(),
    mensagem: text('mensagem').notNull(),
    detalhe: text('detalhe'),
    pagina: text('pagina'),
    contagem: integer('contagem').notNull().default(1),
    primeiroEm: timestamp('primeiro_em', { withTimezone: true }).notNull().defaultNow(),
    ultimoEm: timestamp('ultimo_em', { withTimezone: true }).notNull().defaultNow(),
    /** Último aviso por e-mail sobre este erro */
    avisadoEm: timestamp('avisado_em', { withTimezone: true }),
    /** Marcado como resolvido na tela Saúde do sistema; volta a aparecer se o erro repetir */
    resolvidoEm: timestamp('resolvido_em', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('erros_sistema_assinatura_unica').on(t.assinatura),
    index('erros_sistema_ultimo_idx').on(t.ultimoEm),
    check('erros_sistema_origem_valida', sql`${t.origem} in ('servidor', 'navegador', 'registro')`),
  ]
)
