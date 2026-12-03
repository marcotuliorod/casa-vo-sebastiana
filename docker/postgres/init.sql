-- Extensões exigidas pelo schema (uuid/token gen e a constraint EXCLUDE USING GIST)
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

-- Papel usado pelo sistema em cada consulta (barreira entre negócios, migração 0009).
-- Papéis valem para o servidor inteiro e não vão no pg_dump: criá-lo aqui garante que
-- um backup restaurado num servidor novo encontre o papel que as regras citam.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'app_negocio') THEN
    CREATE ROLE app_negocio NOLOGIN NOSUPERUSER NOBYPASSRLS;
  END IF;
END
$$;
