CREATE TABLE "lista_espera" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" text NOT NULL,
	"email" text NOT NULL,
	"whatsapp" text,
	"atividade" text NOT NULL,
	"cidade" text,
	"formato" text NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lista_espera_formato_valido" CHECK ("lista_espera"."formato" in ('sozinho', 'espaco')),
	CONSTRAINT "lista_espera_email_minusculo" CHECK ("lista_espera"."email" = lower("lista_espera"."email"))
);
--> statement-breakpoint
CREATE UNIQUE INDEX "lista_espera_email_unico" ON "lista_espera" USING btree ("email");--> statement-breakpoint
-- Da plataforma: o papel dos negócios (app_negocio) não lê nem grava aqui.
-- Só a operação geral (dono da tabela, que passa por cima da RLS) mexe na lista.
ALTER TABLE "lista_espera" ENABLE ROW LEVEL SECURITY;
