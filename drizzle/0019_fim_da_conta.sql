ALTER TABLE "assinaturas" ADD COLUMN "encerrada_em" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "desligado_em" timestamp with time zone;--> statement-breakpoint
-- Negócios já desligados ganham os 30 dias para baixar os dados a contar de agora
UPDATE "negocios" SET "desligado_em" = now() WHERE "ativo" = false;
