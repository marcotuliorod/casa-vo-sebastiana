CREATE TABLE "assinaturas" (
	"negocio_id" uuid PRIMARY KEY NOT NULL,
	"plano" text NOT NULL,
	"valor_centavos" integer NOT NULL,
	"situacao" text DEFAULT 'aguardando' NOT NULL,
	"asaas_cliente_id" text,
	"asaas_assinatura_id" text,
	"link_pagamento" text,
	"proximo_vencimento" date,
	"pago_ate" date,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "assinaturas_asaas_assinatura_unica" UNIQUE("asaas_assinatura_id"),
	CONSTRAINT "assinaturas_plano_valido" CHECK ("assinaturas"."plano" in ('solo', 'espaco', 'fundador')),
	CONSTRAINT "assinaturas_situacao_valida" CHECK ("assinaturas"."situacao" in ('aguardando', 'ativa', 'atrasada', 'cancelada'))
);
--> statement-breakpoint
CREATE TABLE "eventos_asaas" (
	"id" text PRIMARY KEY NOT NULL,
	"evento" text NOT NULL,
	"recebido_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "assinaturas" ADD CONSTRAINT "assinaturas_negocio_id_negocios_id_fk" FOREIGN KEY ("negocio_id") REFERENCES "public"."negocios"("id") ON DELETE cascade ON UPDATE no action;