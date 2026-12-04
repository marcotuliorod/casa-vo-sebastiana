import { defineConfig } from 'drizzle-kit'

export default defineConfig({
  schema: './lib/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    // Migrações com o dono das tabelas (superusuário); o site usa DATABASE_URL, que em
    // produção pode ser um usuário sem esses poderes (docker/postgres/usuario-app.sql)
    url: process.env.MIGRATE_DATABASE_URL || process.env.DATABASE_URL!,
  },
})
