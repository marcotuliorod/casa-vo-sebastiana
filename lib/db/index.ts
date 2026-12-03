// Instância única do Drizzle, cacheada globalmente para não reabrir conexões
// a cada hot-reload do Next.js em dev.

import postgres from 'postgres'
import { drizzle } from 'drizzle-orm/postgres-js'
import * as schema from './schema'
import { comIsolamentoPorNegocio } from './isolamento'

declare global {
  var __dbClient: postgres.Sql | undefined
}

const client = global.__dbClient ?? postgres(process.env.DATABASE_URL!)

if (process.env.NODE_ENV !== 'production') {
  global.__dbClient = client
}

// Cada consulta roda com a barreira de negócio do próprio banco (ver isolamento.ts)
export const db = drizzle(
  // import dinâmico: lib/negocio/atual também usa este db
  comIsolamentoPorNegocio(client, async () => (await import('@/lib/negocio/atual')).negocioParaOBanco()),
  { schema }
)
