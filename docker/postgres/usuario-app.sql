-- Usuário do banco para o site, sem poderes de superusuário.
--
-- O usuário do .env (POSTGRES_USER, "app") é superusuário: dono das tabelas e quem roda
-- as migrações (que criam extensões). Se o site usar esse mesmo usuário, uma falha no
-- código que deixasse passar SQL viraria controle total do banco e do container
-- (COPY ... PROGRAM). Este script cria "app_web" só com o necessário para o site:
--   - ler e gravar as tabelas (não cria, não apaga tabela, não executa programas);
--   - trocar para o papel app_negocio, que aplica a barreira entre negócios (RLS);
--   - BYPASSRLS, para as operações gerais (comoOperacaoGeral) seguirem como hoje.
-- As migrações continuam com o usuário "app".
--
-- Uso (no servidor, como o usuário dono das tabelas; a senha nova vem de fora):
--   docker compose exec -T postgres psql -U app -d casa_vo_sebastiana \
--     -v senha="$(openssl rand -hex 24)" -f - < docker/postgres/usuario-app.sql
-- Depois, no .env: DATABASE_URL=postgres://app_web:<senha>@postgres:5432/casa_vo_sebastiana
-- e as migrações passam a usar MIGRATE_DATABASE_URL (o usuário "app"). Pode rodar de novo:
-- só troca a senha.

\set ON_ERROR_STOP on

SELECT format('CREATE ROLE app_web LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS PASSWORD %L', :'senha')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_web') \gexec
SELECT format('ALTER ROLE app_web WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS PASSWORD %L', :'senha') \gexec

GRANT CONNECT ON DATABASE casa_vo_sebastiana TO app_web;
GRANT USAGE ON SCHEMA public TO app_web;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_web;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO app_web;
-- Tabelas criadas por migrações futuras (feitas pelo dono) já nascem liberadas
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_web;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO app_web;
-- lib/db/isolamento.ts troca para app_negocio em cada consulta de um negócio
GRANT app_negocio TO app_web;
