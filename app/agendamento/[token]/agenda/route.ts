// Arquivo .ics do agendamento ("iPhone e outras agendas"): abre direto no app de
// agenda do celular. Acesso pelo mesmo token público da página do agendamento.
import { getAgendamentoPorToken } from '@/lib/queries/appointments'
import { getInfoCasa } from '@/lib/queries/casa'
import { arquivoIcs } from '@/lib/agendamento/calendario'
import { compromissoDoAgendamento, podeIrParaAgenda } from '@/lib/agendamento/compromisso'

export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params
  const agendamento = await getAgendamentoPorToken(token)
  if (!agendamento || !podeIrParaAgenda(agendamento)) {
    return new Response('Agendamento não encontrado.', { status: 404 })
  }
  const compromisso = await compromissoDoAgendamento(agendamento, await getInfoCasa())
  return new Response(arquivoIcs(compromisso), {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'attachment; filename="agendamento.ics"',
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex',
    },
  })
}
