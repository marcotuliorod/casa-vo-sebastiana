// Endereços do link de assinatura da agenda (rota app/portal/agenda/[codigo]).

/** https://.../portal/agenda/<código>.ics, para colar no Google Agenda ("Do URL") ou no Outlook. */
export function linkDaAgenda(enderecoDoNegocio: string, codigo: string): string {
  return `${enderecoDoNegocio}/portal/agenda/${codigo}.ics`
}

/** webcal://...: no iPhone, no Mac e no Outlook, um toque já assina a agenda. */
export function linkWebcal(linkHttps: string): string {
  return linkHttps.replace(/^https?:\/\//, 'webcal://')
}

/** Abre o Google Agenda (no computador) já pedindo para assinar a agenda. */
export function linkAssinarNoGoogle(linkHttps: string): string {
  return `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(linkWebcal(linkHttps))}`
}
