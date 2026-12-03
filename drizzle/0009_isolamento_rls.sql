-- SaaS, passo 2: segunda barreira dentro do Postgres (Row Level Security).
-- O sistema já filtra tudo pelo negócio (lib/negocio/contexto.ts). Aqui o próprio
-- banco passa a garantir o mesmo: cada consulta do sistema roda com o papel
-- app_negocio e com app.negocio_id = negócio atual (lib/db/isolamento.ts), e esse
-- papel só enxerga e só grava linhas desse negócio. Se um filtro for esquecido no
-- código, o banco não deixa um negócio ver nem alterar dados de outro.
-- Sem app.negocio_id definido, nenhuma linha aparece (falha fechada).
--
-- O usuário dono das tabelas (o das migrations) não é afetado por estas regras.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_negocio') THEN
    CREATE ROLE app_negocio NOLOGIN NOSUPERUSER NOBYPASSRLS;
  END IF;
END
$$;--> statement-breakpoint
GRANT app_negocio TO CURRENT_USER;--> statement-breakpoint
GRANT USAGE ON SCHEMA public TO app_negocio;--> statement-breakpoint
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_negocio;--> statement-breakpoint
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO app_negocio;--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_negocio;--> statement-breakpoint
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO app_negocio;--> statement-breakpoint

ALTER TABLE "agendamentos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "isolamento_negocio" ON "agendamentos" AS PERMISSIVE FOR ALL TO app_negocio
  USING ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint

ALTER TABLE "clientes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "isolamento_negocio" ON "clientes" AS PERMISSIVE FOR ALL TO app_negocio
  USING ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint

ALTER TABLE "configuracoes_casa" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "isolamento_negocio" ON "configuracoes_casa" AS PERMISSIVE FOR ALL TO app_negocio
  USING ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint

ALTER TABLE "datas_bloqueadas" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "isolamento_negocio" ON "datas_bloqueadas" AS PERMISSIVE FOR ALL TO app_negocio
  USING ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint

ALTER TABLE "email_queue" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "isolamento_negocio" ON "email_queue" AS PERMISSIVE FOR ALL TO app_negocio
  USING ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint

ALTER TABLE "eventos" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "isolamento_negocio" ON "eventos" AS PERMISSIVE FOR ALL TO app_negocio
  USING ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint

ALTER TABLE "grade_horarios" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "isolamento_negocio" ON "grade_horarios" AS PERMISSIVE FOR ALL TO app_negocio
  USING ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint

ALTER TABLE "logs_email" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "isolamento_negocio" ON "logs_email" AS PERMISSIVE FOR ALL TO app_negocio
  USING ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint

ALTER TABLE "mediuns" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "isolamento_negocio" ON "mediuns" AS PERMISSIVE FOR ALL TO app_negocio
  USING ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);--> statement-breakpoint

ALTER TABLE "recados" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE POLICY "isolamento_negocio" ON "recados" AS PERMISSIVE FOR ALL TO app_negocio
  USING ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid)
  WITH CHECK ("negocio_id" = NULLIF(current_setting('app.negocio_id', true), '')::uuid);
