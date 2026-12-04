ALTER TABLE "negocios" ADD COLUMN "despedida_profissional" text;--> statement-breakpoint
-- A Casa (negócio nº 1) mantém a despedida que já usava com os médiuns
UPDATE "negocios" SET "despedida_profissional" = 'Que a energia guie seu trabalho!' WHERE "id" = '00000000-0000-4000-8000-000000000001';
