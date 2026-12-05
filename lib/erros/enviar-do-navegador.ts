// Manda um erro do navegador para /api/erros (sem esperar resposta e sem falhar).
// Erros do servidor chegam com "digest": o servidor já os registrou.

export function enviarErroDoNavegador(erro: Error & { digest?: string }): void {
  try {
    const corpo = JSON.stringify({
      mensagem: String(erro.message ?? '').slice(0, 2000),
      pilha: erro.stack ? String(erro.stack).slice(0, 8000) : null,
      pagina: window.location.pathname,
      codigo: erro.digest ?? null,
    })
    void fetch('/api/erros', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: corpo,
      keepalive: true,
    }).catch(() => {})
  } catch {
    // Sem rede ou sem window: nada a fazer
  }
}
