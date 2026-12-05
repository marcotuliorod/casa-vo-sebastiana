// Registro de erros do sistema com aviso por e-mail.
//
// - Cada erro vira (ou soma +1 a) uma linha de erros_sistema, agrupada pela assinatura.
// - Aviso por e-mail à plataforma quando um erro aparece pela primeira vez, ou volta
//   depois de 24 h sem aviso; no máximo MAX_AVISOS_POR_HORA e-mails por hora.
// - Nunca lança e nunca registra a si mesmo: falha aqui só vai para o log do servidor.

import { AsyncLocalStorage } from 'node:async_hooks'
import { sql } from 'drizzle-orm'
import { assinaturaDoErro, limparPagina, mascarar, mascararPilha } from './mascarar'

export type OrigemErro = 'servidor' | 'navegador' | 'registro'

export interface ErroParaRegistrar {
  origem: OrigemErro
  mensagem: string
  pilha?: string | null
  pagina?: string | null
  /** Onde aconteceu (ex.: "render /app/admin/page", "action"); vai junto do detalhe */
  contexto?: string | null
}

export const INTERVALO_AVISO_MS = 24 * 60 * 60 * 1000
export const MAX_AVISOS_POR_HORA = 10

const avisosRecentes: number[] = []
// Marca o trecho que está gravando um erro: um console.error lá dentro não é registrado de novo
const gravando = new AsyncLocalStorage<true>()

/** Pode mandar mais um aviso agora? (limite por hora, na memória do processo) */
export function podeAvisar(agora = Date.now()): boolean {
  while (avisosRecentes.length && avisosRecentes[0] <= agora - 60 * 60 * 1000) avisosRecentes.shift()
  if (avisosRecentes.length >= MAX_AVISOS_POR_HORA) return false
  avisosRecentes.push(agora)
  return true
}

/** Esvazia o limite de avisos (testes). */
export function zerarAvisos(): void {
  avisosRecentes.length = 0
}

export async function registrarErro(erro: ErroParaRegistrar): Promise<void> {
  // Uma falha ao gravar o erro gera outro console.error: não entra em ciclo
  if (gravando.getStore()) return
  await gravando.run(true, () => gravar(erro))
}

async function gravar(erro: ErroParaRegistrar): Promise<void> {
  try {
    const mensagem = mascarar(erro.mensagem) || 'Erro sem mensagem'
    const pagina = limparPagina(erro.pagina)
    const detalhe = [erro.contexto ? mascarar(erro.contexto, 200) : null, mascararPilha(erro.pilha)]
      .filter(Boolean)
      .join('\n')
      .slice(0, 3000) || null
    const assinatura = assinaturaDoErro(erro.origem, mensagem, pagina)

    const { db } = await import('@/lib/db')
    const { comoOperacaoGeral } = await import('@/lib/negocio/contexto')
    const linhas = await comoOperacaoGeral(() =>
      db.execute(sql`
        insert into erros_sistema (assinatura, origem, mensagem, detalhe, pagina)
        values (${assinatura}, ${erro.origem}, ${mensagem}, ${detalhe}, ${pagina})
        on conflict (assinatura) do update set
          contagem = erros_sistema.contagem + 1,
          ultimo_em = now(),
          detalhe = coalesce(excluded.detalhe, erros_sistema.detalhe),
          resolvido_em = null
        returning id, contagem, avisado_em, (xmax = 0) as novo
      `)
    )
    const linha = (linhas as unknown as Array<{ id: string; contagem: number; avisado_em: Date | string | null; novo: boolean }>)[0]
    if (!linha) return

    const avisadoEm = linha.avisado_em ? new Date(linha.avisado_em).getTime() : 0
    if (Date.now() - avisadoEm < INTERVALO_AVISO_MS || !podeAvisar()) return

    await comoOperacaoGeral(() =>
      db.execute(sql`update erros_sistema set avisado_em = now() where id = ${linha.id}`)
    )
    const { avisarErro } = await import('./aviso')
    await avisarErro({ origem: erro.origem, mensagem, pagina, contagem: Number(linha.contagem), novo: Boolean(linha.novo) })
  } catch (falha) {
    process.stderr.write(`[Erros] Falha ao registrar erro: ${falha instanceof Error ? falha.message : String(falha)}\n`)
  }
}
