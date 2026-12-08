// Atendimento online com link fixo de sala (Zoom, Meet, Jitsi...).
//
// O negócio escolhe se atende presencialmente, online ou nos dois formatos (tela
// /admin/negocio). Quando são os dois, o cliente escolhe ao agendar. O link da sala
// é o do profissional do atendimento, se ele tiver cadastrado um, ou o do negócio.
// O link só aparece para o cliente depois de o atendimento ser confirmado.
//
// Funções puras, sem banco: lib/queries/casa.ts importa daqui.

export type Modalidade = 'presencial' | 'online' | 'ambos'

export const MODALIDADES: readonly Modalidade[] = ['presencial', 'online', 'ambos']

/** Valor gravado no banco → modalidade conhecida (qualquer outra coisa vira presencial). */
export function modalidadeValida(valor: string | null | undefined): Modalidade {
  return (MODALIDADES as readonly string[]).includes(valor ?? '') ? (valor as Modalidade) : 'presencial'
}

/** O atendimento marcado agora é online? Em "ambos", vale a escolha do cliente. */
export function atendimentoOnline(modalidade: Modalidade, escolhaDoCliente: string | null | undefined): boolean {
  if (modalidade === 'online') return true
  if (modalidade === 'ambos') return escolhaDoCliente === 'online'
  return false
}

/** Link de sala aceito: endereço completo começando com https://, sem espaços. */
export function linkSalaValido(valor: string): boolean {
  return /^https:\/\/[^\s/]+\.[^\s]+$/.test(valor)
}

/** Link da sala de um atendimento online: o do profissional ou, sem ele, o do negócio. */
export function linkDaSala(
  ag: { online?: boolean },
  linkDoProfissional: string | null | undefined,
  linkDoNegocio: string | null | undefined
): string | null {
  if (!ag.online) return null
  return linkDoProfissional || linkDoNegocio || null
}
