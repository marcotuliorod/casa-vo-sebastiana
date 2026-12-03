-- SaaS, passo 4: identidade de cada negócio (nome curto, artigo, descrição, logo...).
-- A Casa recebe os textos que já estavam fixos no site, para nada mudar para ela.
ALTER TABLE "negocios" ADD COLUMN "apelido" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "genero" text DEFAULT 'n' NOT NULL;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "descricao" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "segmento" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "titulo_site" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "servico_sensivel" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "despedida" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "logo_horizontal" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD COLUMN "logo_vertical" text;--> statement-breakpoint
ALTER TABLE "negocios" ADD CONSTRAINT "negocios_genero_valido" CHECK ("negocios"."genero" in ('f', 'm', 'n'));--> statement-breakpoint
UPDATE "negocios" SET
  "apelido" = 'Casa',
  "genero" = 'f',
  "descricao" = 'Um espaço de acolhimento espiritual, fé e cura pela tradição da Umbanda.',
  "segmento" = 'Umbanda',
  "titulo_site" = 'Casa de Vó Sebastiana — Agendamento Espiritual',
  "servico_sensivel" = 'atendimento espiritual na Umbanda',
  "despedida" = 'Que a energia do Orixá abençoe você!',
  "logo_horizontal" = '/logo-horizontal.png',
  "logo_vertical" = '/logo-vertical.png'
WHERE "id" = '00000000-0000-4000-8000-000000000001';
