import type { Instrumentation } from 'next'

// Roda uma vez quando o servidor Next sobe (não no build).
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const { verificarConfiguracao } = await import('./lib/config/verificar')
  const { erros, avisos } = verificarConfiguracao()
  for (const aviso of avisos) console.warn(`[Configuração] ${aviso}`)
  for (const erro of erros) console.error(`[Configuração] ${erro}`)
  if (erros.length && process.env.NODE_ENV === 'production') {
    throw new Error(`Configuração incompleta no .env: ${erros.join(' ')}`)
  }
  if (process.env.NODE_ENV === 'production') {
    const { capturarRegistrosDeErro } = await import('./lib/erros/console')
    capturarRegistrosDeErro()
  }
}

// Erros não tratados em páginas, ações e rotas: vão para a tela Saúde do sistema,
// com aviso por e-mail (lib/erros/registro.ts).
export const onRequestError: Instrumentation.onRequestError = async (erro, requisicao, contexto) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV !== 'production') return
  const { registrarErro } = await import('./lib/erros/registro')
  const e = erro instanceof Error ? erro : new Error(String(erro))
  const digest = typeof erro === 'object' && erro !== null && 'digest' in erro ? String(erro.digest) : null
  await registrarErro({
    origem: 'servidor',
    mensagem: e.message,
    pilha: e.stack,
    pagina: requisicao.path,
    contexto: `${contexto.routeType} ${contexto.routePath}${digest ? ` (código ${digest})` : ''}`,
  })
}
