// Segunda barreira entre negócios, dentro do Postgres (Row Level Security).
//
// Envolve a conexão do sistema para que toda consulta rode numa transação com:
//   - app.negocio_id = negócio atual, e
//   - o papel app_negocio, que só enxerga e só grava linhas desse negócio
//     (regras na migração 0009_isolamento_rls.sql).
// Assim, mesmo que um filtro por negócio seja esquecido no código, o banco não
// devolve nem aceita dados de outro negócio.
//
// Dentro de db.transaction() a preparação é feita uma vez, no começo; as consultas
// da transação já herdam o negócio e o papel. Numa operação geral
// (comoOperacaoGeral) a consulta segue direto, sem a barreira.

import type postgres from 'postgres'

export const PAPEL_DO_NEGOCIO = 'app_negocio'

type Sql = postgres.Sql
type Transacao = postgres.TransactionSql

async function preparar(tx: Transacao, negocioId: string) {
  await tx`select set_config('app.negocio_id', ${negocioId}, true), set_config('role', ${PAPEL_DO_NEGOCIO}, true)`
}

/**
 * Devolve a mesma conexão, mas com a barreira de negócio em cada consulta.
 * `negocioDaConsulta` diz o negócio a impor, ou `null` para seguir sem barreira.
 */
export function comIsolamentoPorNegocio(
  client: Sql,
  negocioDaConsulta: () => Promise<string | null>
): Sql {
  return new Proxy(client, {
    get(alvo, prop, receptor) {
      if (prop === 'unsafe') {
        return (...args: Parameters<Sql['unsafe']>) => {
          // O Drizzle usa `await client.unsafe(...)` ou `client.unsafe(...).values()`;
          // a consulta só roda (e o negócio só é decidido) quando aguardada.
          const rodar = async (comoValores: boolean) => {
            const negocioId = await negocioDaConsulta()
            if (negocioId === null) {
              const consulta = alvo.unsafe(...args)
              return comoValores ? await consulta.values() : await consulta
            }
            return alvo.begin(async (tx) => {
              await preparar(tx, negocioId)
              const consulta = tx.unsafe(...args)
              return comoValores ? await consulta.values() : await consulta
            })
          }
          return {
            then: <A, B>(ok?: (v: unknown) => A, falha?: (e: unknown) => B) => rodar(false).then(ok, falha),
            values: () => rodar(true),
          }
        }
      }
      if (prop === 'begin') {
        return async (...args: unknown[]) => {
          const negocioId = await negocioDaConsulta()
          const begin = alvo.begin.bind(alvo) as (...a: unknown[]) => Promise<unknown>
          if (negocioId === null) return begin(...args)
          const fn = args.pop() as (tx: Transacao) => unknown
          return begin(...args, async (tx: Transacao) => {
            await preparar(tx, negocioId)
            return fn(tx)
          })
        }
      }
      return Reflect.get(alvo, prop, receptor)
    },
  })
}
