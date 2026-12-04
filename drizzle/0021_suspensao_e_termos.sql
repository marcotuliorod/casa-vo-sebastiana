CREATE TABLE "aceites_termos" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" text NOT NULL,
	"versao" text NOT NULL,
	"aceito_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "aceites_termos_email_minusculo" CHECK ("aceites_termos"."email" = lower("aceites_termos"."email"))
);
--> statement-breakpoint
ALTER TABLE "assinaturas" ADD COLUMN "atrasada_desde" date;--> statement-breakpoint
CREATE UNIQUE INDEX "aceites_termos_email_versao_unico" ON "aceites_termos" USING btree ("email","versao");--> statement-breakpoint
-- Assinaturas já atrasadas contam o atraso a partir do vencimento guardado (ou de hoje)
UPDATE "assinaturas" SET "atrasada_desde" = coalesce("proximo_vencimento", current_date) WHERE "situacao" = 'atrasada';--> statement-breakpoint
-- Da plataforma: o papel dos negócios (app_negocio) não lê nem grava aqui.
-- Só a operação geral (dono da tabela, que passa por cima da RLS) mexe nos aceites.
ALTER TABLE "aceites_termos" ENABLE ROW LEVEL SECURITY;
