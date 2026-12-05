CREATE TABLE "pedidos_dados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"email" text NOT NULL,
	"tipo" text NOT NULL,
	"mensagem" text,
	"situacao" text DEFAULT 'aberto' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atendido_em" timestamp with time zone,
	"atendido_por" text,
	CONSTRAINT "pedidos_dados_tipo_valido" CHECK ("pedidos_dados"."tipo" in ('correcao', 'exclusao')),
	CONSTRAINT "pedidos_dados_situacao_valida" CHECK ("pedidos_dados"."situacao" in ('aberto', 'atendido')),
	CONSTRAINT "pedidos_dados_email_minusculo" CHECK ("pedidos_dados"."email" = lower("pedidos_dados"."email"))
);
--> statement-breakpoint
ALTER TABLE "pedidos_dados" ADD CONSTRAINT "pedidos_dados_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "pedidos_dados_negocio_situacao_idx" ON "pedidos_dados" USING btree ("negocio_id","situacao","criado_em");--> statement-breakpoint
-- Mesma barreira das outras tabelas do negócio (0009_isolamento_rls.sql)
ALTER TABLE "pedidos_dados" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "isolamento_negocio" ON "pedidos_dados" AS PERMISSIVE FOR ALL TO app_negocio
  USING ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);
