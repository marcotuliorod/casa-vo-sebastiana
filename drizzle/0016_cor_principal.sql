ALTER TABLE "negocios" ADD COLUMN "cor_principal" text;--> statement-breakpoint
-- A Casa (negócio nº 1) mantém o Azul Sereno que já usava; os demais ficam com a cor da Calmarca
UPDATE "negocios" SET "cor_principal" = '#2D69AA' WHERE "id" = '00000000-0000-4000-8000-000000000001';
