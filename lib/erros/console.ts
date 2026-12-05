// Linhas de erro que o próprio sistema grava nos registros (console.error("[Etiqueta] ...")),
// como falha ao enviar e-mail ou ao gravar no banco, também vão para a tela Saúde do
// sistema. Só as que começam com uma etiqueta do projeto entre colchetes, com inicial
// maiúscula ("[E-mail]", "[Chamados]"): as das bibliotecas ("[auth][error]") ficam de
// fora, e os erros não tratados já chegam por onRequestError (instrumentation.ts).

import { registrarErro } from './registro'

let instalado = false

/** "[E-mail] ...", "[Cron lembretes] ...": etiqueta com inicial maiúscula. */
export const ETIQUETA_DO_PROJETO = /^\[[A-ZÁÉÍÓÚÂÊÔÃÕÇ][^\]]*\] /

function textoDe(valor: unknown): string {
  if (valor instanceof Error) return valor.message
  if (typeof valor === 'string') return valor
  try {
    return JSON.stringify(valor)
  } catch {
    return String(valor)
  }
}

export function capturarRegistrosDeErro(): void {
  if (instalado) return
  instalado = true
  const original = console.error.bind(console)
  console.error = (...args: unknown[]) => {
    original(...args)
    const [primeiro] = args
    if (typeof primeiro !== 'string' || !ETIQUETA_DO_PROJETO.test(primeiro)) return
    const pilha = args.find((a): a is Error => a instanceof Error)?.stack ?? null
    void registrarErro({ origem: 'registro', mensagem: args.map(textoDe).join(' '), pilha })
  }
}
