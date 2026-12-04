'use client'

// Eventos registrados antes de o PostHog terminar de carregar (os componentes filhos
// rodam antes do Analise, que fica no layout) esperam aqui e saem logo depois.
import posthog from 'posthog-js'

type Pendente = { nome: string; propriedades: Record<string, unknown> }
const pendentes: Pendente[] = []
let ativo = false

export function registrarEvento(nome: string, propriedades: Record<string, unknown>): void {
  if (ativo && posthog.__loaded) posthog.capture(nome, propriedades)
  else if (pendentes.length < 20) pendentes.push({ nome, propriedades })
}

/** Chamado pelo Analise depois do init: envia o que estava esperando. */
export function liberarFila(): void {
  ativo = true
  for (const { nome, propriedades } of pendentes.splice(0)) posthog.capture(nome, propriedades)
}
