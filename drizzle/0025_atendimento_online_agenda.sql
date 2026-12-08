ALTER TABLE "agendamentos" ADD COLUMN "online" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracoes_casa" ADD COLUMN "modalidade" text DEFAULT 'presencial' NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracoes_casa" ADD COLUMN "link_sala" text;--> statement-breakpoint
ALTER TABLE "configuracoes_casa" ADD COLUMN "agenda_detalhada" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "mediuns" ADD COLUMN "link_sala" text;--> statement-breakpoint
ALTER TABLE "mediuns" ADD COLUMN "token_agenda" text DEFAULT encode(gen_random_bytes(24), 'hex') NOT NULL;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "token_agenda" text DEFAULT encode(gen_random_bytes(24), 'hex') NOT NULL;--> statement-breakpoint
ALTER TABLE "mediuns" ADD CONSTRAINT "mediuns_token_agenda_unique" UNIQUE("token_agenda");--> statement-breakpoint
ALTER TABLE "negocios" ADD CONSTRAINT "negocios_token_agenda_unique" UNIQUE("token_agenda");--> statement-breakpoint
ALTER TABLE "configuracoes_casa" ADD CONSTRAINT "configuracoes_casa_modalidade_valida" CHECK ("configuracoes_casa"."modalidade" in ('presencial', 'online', 'ambos'));