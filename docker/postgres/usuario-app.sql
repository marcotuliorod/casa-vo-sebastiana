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
-- Uso (no servidor, SEMPRE com -U app, o dono das tabelas e das migrações: os privilégios
-- das tabelas futuras valem para o que esse usuário criar):
--   SENHA=$(openssl rand -hex 24)
--   docker compose exec -T postgres psql -U app -d casa_vo_sebastiana \
--     -v senha="$SENHA" -f - < docker/postgres/usuario-app.sql
-- Depois, no .env (sem mostrar a senha na tela):
--   MIGRATE_DATABASE_URL = o DATABASE_URL de hoje (usuário "app")
--   DATABASE_URL=postgres://app_web:$SENHA@postgres:5432/casa_vo_sebastiana
-- e reinicie o app. Rodar de novo troca a senha: atualize o .env junto.

\set ON_ERROR_STOP on

SELECT format('CREATE ROLE app_web LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS PASSWORD %L', :'senha')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_web') \gexec
SELECT format('ALTER ROLE app_web WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION BYPASSRLS PASSWORD %L', :'senha') \gexec

SELECT format('GRANT CONNECT ON DATABASE %I TO app_web', current_database()) \gexec
GRANT USAGE ON SCHEMA public TO app_web;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO app_web;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO app_web;
-- Tabelas criadas por migrações futuras (feitas pelo dono) já nascem liberadas
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO app_web;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO app_web;
-- lib/db/isolamento.ts troca para app_negocio em cada consulta de um negócio
GRANT app_negocio TO app_web;
