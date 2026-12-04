ALTER TABLE "clientes" ADD COLUMN "whatsapp_autorizado_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "configuracoes_casa" ADD COLUMN "whatsapp_avisos" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "configuracoes_casa" ADD COLUMN "whatsapp_dono" text;