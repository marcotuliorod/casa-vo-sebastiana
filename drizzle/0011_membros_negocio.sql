CREATE TABLE "membros_negocio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"negocio_id" uuid NOT NULL,
	"email" text NOT NULL,
	"papel" text DEFAULT 'dono' NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "membros_negocio_papel_valido" CHECK ("membros_negocio"."papel" in ('dono')),
	CONSTRAINT "membros_negocio_email_minusculo" CHECK ("membros_negocio"."email" = lower("membros_negocio"."email"))
);
--> statement-breakpoint
ALTER TABLE "membros_negocio" ADD CONSTRAINT "membros_negocio_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "membros_negocio_unico" ON "membros_negocio" USING btree ("negocio_id","email");--> statement-breakpoint
CREATE INDEX "membros_negocio_email_idx" ON "membros_negocio" USING btree ("email");