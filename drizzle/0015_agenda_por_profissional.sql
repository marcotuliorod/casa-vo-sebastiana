DROP INDEX "grade_horarios_unique";--> statement-breakpoint
DROP INDEX "datas_bloqueadas_unique";--> statement-breakpoint
ALTER TABLE "agendamentos" ADD COLUMN "por_profissional" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "datas_bloqueadas" ADD COLUMN "medium_id" uuid;--> statement-breakpoint
ALTER TABLE "grade_horarios" ADD COLUMN "medium_id" uuid;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "agenda_por_profissional" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "datas_bloqueadas" ADD CONSTRAINT "datas_bloqueadas_medium_id_mediuns_id_fk" FOREIGN KEY ("medium_id") REFERENCES "public"."mediuns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "grade_horarios" ADD CONSTRAINT "grade_horarios_medium_id_mediuns_id_fk" FOREIGN KEY ("medium_id") REFERENCES "public"."mediuns"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "datas_bloqueadas_unique" ON "datas_bloqueadas" USING btree ("negocio_id",coalesce("medium_id", '00000000-0000-0000-0000-000000000000'::uuid),"data_bloqueada","hora_inicio");--> statement-breakpoint
ALTER TABLE "grade_horarios" ADD CONSTRAINT "grade_horarios_unique" UNIQUE NULLS NOT DISTINCT("negocio_id","medium_id","dia_semana","hora_inicio");--> statement-breakpoint

-- Agenda por profissional: "um atendimento por horário" vale por profissional
-- quando o agendamento foi marcado na agenda dele (por_profissional), e continua
-- valendo para o negócio todo nos demais (como sempre foi na Casa).
-- Não expressável no DSL do Drizzle (ver 0008_negocios.sql).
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
  ) WHERE ("status" IN ('pendente', 'confirmado') AND "evento_id" IS NULL AND NOT "por_profissional");--> statement-breakpoint
ALTER TABLE "agendamentos"
  ADD CONSTRAINT "agendamentos_sem_sobreposicao_profissional"
  EXCLUDE USING GIST (
    "negocio_id" WITH =,
    "medium_id" WITH =,
    "data_agendada" WITH =,
    TSRANGE(
      ("data_agendada" + "hora_inicio")::TIMESTAMP,
      ("data_agendada" + "hora_fim")::TIMESTAMP
    ) WITH &&
  ) WHERE ("status" IN ('pendente', 'confirmado') AND "evento_id" IS NULL AND "por_profissional");
