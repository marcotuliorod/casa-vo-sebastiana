CREATE TABLE "chamados" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"numero" integer GENERATED ALWAYS AS IDENTITY (sequence name "chamados_numero_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"negocio_id" uuid,
	"origem" text NOT NULL,
	"nome" text,
	"email" text,
	"descricao" text NOT NULL,
	"pagina" text,
	"navegador" text,
	"print_imagem" text,
	"print_tipo" text,
	"estado" text DEFAULT 'aberto' NOT NULL,
	"resposta" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"resolvido_em" timestamp with time zone,
	CONSTRAINT "chamados_origem_valida" CHECK ("chamados"."origem" in ('painel', 'pagina')),
	CONSTRAINT "chamados_estado_valido" CHECK ("chamados"."estado" in ('aberto', 'andamento', 'resolvido'))
);
--> statement-breakpoint
CREATE TABLE "erros_sistema" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"assinatura" text NOT NULL,
	"origem" text NOT NULL,
	"mensagem" text NOT NULL,
	"detalhe" text,
	"pagina" text,
	"contagem" integer DEFAULT 1 NOT NULL,
	"primeiro_em" timestamp with time zone DEFAULT now() NOT NULL,
	"ultimo_em" timestamp with time zone DEFAULT now() NOT NULL,
	"avisado_em" timestamp with time zone,
	"resolvido_em" timestamp with time zone,
	CONSTRAINT "erros_sistema_origem_valida" CHECK ("erros_sistema"."origem" in ('servidor', 'navegador', 'registro'))
);
--> statement-breakpoint
ALTER TABLE "chamados" ADD CONSTRAINT "chamados_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "chamados_numero_unico" ON "chamados" USING btree ("numero");--> statement-breakpoint
CREATE INDEX "chamados_email_idx" ON "chamados" USING btree ("email");--> statement-breakpoint
CREATE UNIQUE INDEX "erros_sistema_assinatura_unica" ON "erros_sistema" USING btree ("assinatura");--> statement-breakpoint
CREATE INDEX "erros_sistema_ultimo_idx" ON "erros_sistema" USING btree ("ultimo_em");--> statement-breakpoint
-- Da plataforma: o papel dos negócios (app_negocio) não lê nem grava aqui.
-- Só a operação geral (dono da tabela ou app_web, que passam por cima da RLS) mexe nelas.
ALTER TABLE "chamados" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "erros_sistema" ENABLE ROW LEVEL SECURITY;
