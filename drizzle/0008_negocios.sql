-- SaaS, passo 1: separar os dados por negócio.
-- Cria a tabela de negócios, cadastra a Casa de Vó Sebastiana como negócio nº 1
-- (id fixo, igual a NEGOCIO_CASA_ID em lib/negocio/contexto.ts) e liga todas as
-- tabelas de dados a ela. Os dados que já existem passam a ser da Casa.
CREATE TABLE "negocios" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"slug" text NOT NULL,
	"nome" text NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "negocios_slug_unique" UNIQUE("slug")
);
--> statement-breakpoint
INSERT INTO "negocios" ("id", "slug", "nome")
VALUES ('00000000-0000-4000-8000-000000000001', 'casa-vo-sebastiana', 'Casa de Vó Sebastiana');--> statement-breakpoint

-- Coluna com valor padrão só durante a migração, para preencher as linhas que já existem
ALTER TABLE "agendamentos" ADD COLUMN "negocio_id" uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
ALTER TABLE "clientes" ADD COLUMN "negocio_id" uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
ALTER TABLE "datas_bloqueadas" ADD COLUMN "negocio_id" uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
ALTER TABLE "email_queue" ADD COLUMN "negocio_id" uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
ALTER TABLE "eventos" ADD COLUMN "negocio_id" uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
ALTER TABLE "grade_horarios" ADD COLUMN "negocio_id" uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
ALTER TABLE "logs_email" ADD COLUMN "negocio_id" uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
ALTER TABLE "mediuns" ADD COLUMN "negocio_id" uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
ALTER TABLE "recados" ADD COLUMN "negocio_id" uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint

-- Daqui em diante o código sempre informa o negócio: sem valor padrão, um esquecimento vira erro
ALTER TABLE "agendamentos" ALTER COLUMN "negocio_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "clientes" ALTER COLUMN "negocio_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "datas_bloqueadas" ALTER COLUMN "negocio_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "email_queue" ALTER COLUMN "negocio_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "eventos" ALTER COLUMN "negocio_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "grade_horarios" ALTER COLUMN "negocio_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "logs_email" ALTER COLUMN "negocio_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "mediuns" ALTER COLUMN "negocio_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "recados" ALTER COLUMN "negocio_id" DROP DEFAULT;--> statement-breakpoint

-- Configurações: de "uma linha só (id = 1)" para uma linha por negócio
ALTER TABLE "configuracoes_casa" DROP CONSTRAINT "configuracoes_casa_linha_unica";--> statement-breakpoint
ALTER TABLE "configuracoes_casa" DROP COLUMN "id";--> statement-breakpoint
ALTER TABLE "configuracoes_casa" ADD COLUMN "negocio_id" uuid NOT NULL DEFAULT '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
ALTER TABLE "configuracoes_casa" ALTER COLUMN "negocio_id" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "configuracoes_casa" ADD PRIMARY KEY ("negocio_id");--> statement-breakpoint

ALTER TABLE "agendamentos" ADD CONSTRAINT "agendamentos_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "clientes" ADD CONSTRAINT "clientes_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "configuracoes_casa" ADD CONSTRAINT "configuracoes_casa_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "datas_bloqueadas" ADD CONSTRAINT "datas_bloqueadas_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "email_queue" ADD CONSTRAINT "email_queue_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "eventos" ADD CONSTRAINT "eventos_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grade_horarios" ADD CONSTRAINT "grade_horarios_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "logs_email" ADD CONSTRAINT "logs_email_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mediuns" ADD CONSTRAINT "mediuns_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "recados" ADD CONSTRAINT "recados_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint

-- Unicidades passam a valer dentro de cada negócio
ALTER TABLE "clientes" DROP CONSTRAINT "clientes_telefone_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "clientes_negocio_telefone_unique" ON "clientes" USING btree ("negocio_id","telefone");--> statement-breakpoint
DROP INDEX "agendamentos_data_idx";--> statement-breakpoint
CREATE INDEX "agendamentos_data_idx" ON "agendamentos" USING btree ("negocio_id","data_agendada");--> statement-breakpoint
DROP INDEX "datas_bloqueadas_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "datas_bloqueadas_unique" ON "datas_bloqueadas" USING btree ("negocio_id","data_bloqueada","hora_inicio");--> statement-breakpoint
DROP INDEX "grade_horarios_unique";--> statement-breakpoint
CREATE UNIQUE INDEX "grade_horarios_unique" ON "grade_horarios" USING btree ("negocio_id","dia_semana","hora_inicio");--> statement-breakpoint

-- Agenda cheia vale por negócio: dois negócios podem ter atendimento no mesmo horário.
-- Não expressável no DSL do Drizzle (ver 0000_handy_siren.sql).
ALTER TABLE "agendamentos" DROP CONSTRAINT "agendamentos_sem_sobreposicao";--> statement-breakpoint
ALTER TABLE "agendamentos"
  ADD CONSTRAINT "agendamentos_sem_sobreposicao"
  EXCLUDE USING GIST (
    "negocio_id" WITH =,
    "data_agendada" WITH =,
    TSRANGE(
      ("data_agendada" + "hora_inicio")::TIMESTAMP,
      ("data_agendada" + "hora_fim")::TIMESTAMP
    ) WITH &&
  ) WHERE ("status" IN ('pendente', 'confirmado') AND "evento_id" IS NULL);
