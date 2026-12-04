ALTER TABLE "negocios" ADD COLUMN "logo_imagem" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "logo_tipo" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "termo_profissional" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "termo_profissionais" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "termo_cliente" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "termo_clientes" text;--> statement-breakpoint
-- A Casa (negócio nº 1) mantém os termos que já usava
UPDATE "negocios" SET "termo_profissional" = 'médium', "termo_profissionais" = 'médiuns', "termo_cliente" = 'consulente', "termo_clientes" = 'consulentes' WHERE "id" = '00000000-0000-4000-8000-000000000001';
