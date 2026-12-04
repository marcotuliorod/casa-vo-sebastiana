ALTER TABLE "negocios" ADD COLUMN "icone" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "icone_imagem" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "icone_tipo" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "imagem_compartilhar" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "imagem_compartilhar_alt" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "compartilhar_imagem" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "compartilhar_tipo" text;--> statement-breakpoint
-- As imagens da Casa (negócio nº 1) saem da raiz do site para a pasta dela e viram dados dela
UPDATE "negocios" SET
  "icone" = '/negocios/casa-vo-sebastiana/icone-180.png',
  "imagem_compartilhar" = '/negocios/casa-vo-sebastiana/compartilhar.jpg',
  "imagem_compartilhar_alt" = 'Casa de Vó Sebastiana: ilustração de uma senhora segurando uma vela acesa, com o nome da Casa.'
WHERE "id" = '00000000-0000-4000-8000-000000000001';--> statement-breakpoint
-- Logos só mudam de endereço se ainda forem os arquivos originais (não um logo enviado pelo painel)
UPDATE "negocios" SET "logo_horizontal" = '/negocios/casa-vo-sebastiana/logo-horizontal.png'
WHERE "id" = '00000000-0000-4000-8000-000000000001' AND "logo_horizontal" = '/logo-horizontal.png';--> statement-breakpoint
UPDATE "negocios" SET "logo_vertical" = '/negocios/casa-vo-sebastiana/logo-vertical.png'
WHERE "id" = '00000000-0000-4000-8000-000000000001' AND "logo_vertical" = '/logo-vertical.png';
