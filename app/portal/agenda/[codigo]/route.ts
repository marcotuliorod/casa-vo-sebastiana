// Link de assinatura da agenda (Google Agenda "Do URL", iPhone, Outlook):
// <endereço do negócio>/portal/agenda/<código>.ics. Regras em lib/queries/agenda-assinada.ts.
import { agendaIcs } from '@/lib/agendamento/calendario'
import { compromissosDaAgenda, donoDaAgenda } from '@/lib/queries/agenda-assinada'
import { getInfoCasa } from '@/lib/queries/casa'

export async function GET(_req: Request, { params }: { params: Promise<{ codigo: string }> }) {
  const { codigo } = await params
  const dono = await donoDaAgenda(codigo.replace(/\.ics$/i, ''))
  if (!dono) return new Response('Agenda não encontrada.', { status: 404 })

  const info = await getInfoCasa()
  const nomeNegocio = info.identidade.nome
  const nome = dono.tipo === 'profissional' ? `${dono.nome} · ${nomeNegocio}` : nomeNegocio
  return new Response(agendaIcs(nome, await compromissosDaAgenda(dono, info)), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="agenda.ics"',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  })
}
