// Horários por faixa: o dono diz "segunda, das 9h às 12h e das 14h às 18h, sessões de
// 50 minutos" e a grade (um registro por horário) é montada a partir disso.

export interface Faixa {
  inicio: string // 'HH:MM'
  fim: string // 'HH:MM'
}

export interface LinhaGrade {
  id?: string
  dia_semana: number
  hora_inicio: string
  hora_fim: string
  ativo: boolean
}

/** Durações oferecidas, em minutos. */
export const DURACOES = [30, 40, 45, 50, 60, 90, 120] as const

/** Seg a Sáb e, por último, Dom (como as pessoas pensam a semana). */
export const ORDEM_DIAS = [1, 2, 3, 4, 5, 6, 0] as const

export const NOMES_DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'] as const

export function minutos(hora: string): number {
  const [h, m] = hora.slice(0, 5).split(':').map(Number)
  return h * 60 + m
}

export function hora(min: number): string {
  return `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`
}

/** Opções de hora dos seletores: 05:00 a 23:30, de meia em meia hora. */
export const OPCOES_HORA: string[] = Array.from({ length: 38 }, (_, i) => hora(5 * 60 + i * 30))

/**
 * Lê a grade salva e devolve a duração mais comum e as faixas de cada dia
 * (horários seguidos viram uma faixa só). Horários desligados continuam dentro da faixa
 * (o dono desligou só aquele); um dia com todos desligados não conta como dia de atendimento.
 */
export function faixasDaGrade(linhas: LinhaGrade[]): { duracao: number; dias: Record<number, Faixa[]> } {
  const contagem = new Map<number, number>()
  for (const l of linhas) {
    const d = minutos(l.hora_fim) - minutos(l.hora_inicio)
    if (d > 0) contagem.set(d, (contagem.get(d) ?? 0) + 1)
  }
  const duracao = [...contagem.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0]?.[0] ?? 60

  const dias: Record<number, Faixa[]> = {}
  const porDia = new Map<number, LinhaGrade[]>()
  for (const l of linhas) {
    porDia.set(l.dia_semana, [...(porDia.get(l.dia_semana) ?? []), l])
  }
  for (const [dia, lista] of porDia) {
    if (!lista.some((l) => l.ativo)) continue
    const ordenada = [...lista].sort((a, b) => minutos(a.hora_inicio) - minutos(b.hora_inicio))
    const faixas: Faixa[] = []
    for (const l of ordenada) {
      const ini = l.hora_inicio.slice(0, 5)
      const fim = l.hora_fim.slice(0, 5)
      const ultima = faixas[faixas.length - 1]
      // Um horário desligado no meio continua dentro da faixa: o dono desligou só aquele
      if (ultima && minutos(ultima.fim) >= minutos(ini)) {
        if (minutos(fim) > minutos(ultima.fim)) ultima.fim = fim
      } else {
        faixas.push({ inicio: ini, fim })
      }
    }
    dias[dia] = faixas
  }
  return { duracao, dias }
}

/** Erro de uma lista de faixas de um dia, ou null se estiver tudo certo. */
export function erroDasFaixas(faixas: Faixa[], duracao: number): string | null {
  const ordenadas = [...faixas].sort((a, b) => minutos(a.inicio) - minutos(b.inicio))
  for (let i = 0; i < ordenadas.length; i++) {
    const f = ordenadas[i]
    if (minutos(f.fim) <= minutos(f.inicio)) return `O fim (${f.fim}) precisa ser depois do início (${f.inicio}).`
    if (minutos(f.fim) - minutos(f.inicio) < duracao) {
      return `O intervalo das ${f.inicio} às ${f.fim} é mais curto que um atendimento (${textoDuracao(duracao)}).`
    }
    const anterior = ordenadas[i - 1]
    if (anterior && minutos(f.inicio) < minutos(anterior.fim)) {
      return `Os intervalos das ${anterior.inicio} às ${anterior.fim} e das ${f.inicio} às ${f.fim} se sobrepõem.`
    }
  }
  return null
}

/** Horários de um dia a partir das faixas: um atrás do outro, enquanto couber. */
export function horariosDasFaixas(faixas: Faixa[], duracao: number): Faixa[] {
  const horarios: Faixa[] = []
  for (const f of [...faixas].sort((a, b) => minutos(a.inicio) - minutos(b.inicio))) {
    for (let t = minutos(f.inicio); t + duracao <= minutos(f.fim); t += duracao) {
      horarios.push({ inicio: hora(t), fim: hora(t + duracao) })
    }
  }
  return horarios
}

/** "50 minutos", "1 hora", "1 hora e 30 minutos", "2 horas" */
export function textoDuracao(min: number): string {
  const h = Math.floor(min / 60)
  const m = min % 60
  const horas = h === 0 ? '' : h === 1 ? '1 hora' : `${h} horas`
  const minutosTxt = m ? `${m} minutos` : ''
  return [horas, minutosTxt].filter(Boolean).join(' e ')
}

/** Hora 'HH:MM' válida (00:00 a 23:59). */
export const FORMATO_HORA = /^([01]\d|2[0-3]):[0-5]\d$/

/**
 * A grade salva bate com o que as faixas gerariam? Se não bater (durações
 * misturadas, horários soltos), salvar pelas faixas muda horários: o editor avisa.
 */
export function gradeBateComFaixas(linhas: LinhaGrade[]): boolean {
  const { duracao, dias } = faixasDaGrade(linhas)
  const gerados = new Set(
    Object.entries(dias).flatMap(([dia, faixas]) =>
      horariosDasFaixas(faixas, duracao).map((h) => `${dia}_${h.inicio}_${h.fim}`)
    )
  )
  const ativosOuNao = linhas.filter((l) => dias[l.dia_semana])
  if (ativosOuNao.length !== gerados.size) return false
  return ativosOuNao.every((l) => gerados.has(`${l.dia_semana}_${l.hora_inicio.slice(0, 5)}_${l.hora_fim.slice(0, 5)}`))
}

/** "das 09:00 às 12:00 e das 14:00 às 18:00" */
export function resumoFaixas(faixas: Faixa[]): string {
  return faixas.map((f) => `das ${f.inicio} às ${f.fim}`).join(' e ')
}
