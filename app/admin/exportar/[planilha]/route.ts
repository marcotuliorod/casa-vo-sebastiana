// Download de uma planilha do negócio aberto no painel (CSV). Só para quem administra,
// inclusive negócio desligado há menos de 30 dias (lib/negocio/encerramento.ts).
import { getUsuarioDoPainel } from '@/lib/auth/admin'
import { getIdentidade } from '@/lib/negocio/identidade-servidor'
import { gerarPlanilha, planilhaValida } from '@/lib/exportacao/planilhas'
import { hojeBr } from '@/lib/utils/date'

export const dynamic = 'force-dynamic'

export async function GET(_req: Request, { params }: { params: Promise<{ planilha: string }> }) {
  // Com o negócio suspenso, baixar continua liberado; antes do aceite dos termos, não
  const usuario = await getUsuarioDoPainel()
  if (!usuario || usuario.precisaAceitar) return new Response('Não autorizado.', { status: 401 })

  const { planilha } = await params
  if (!planilhaValida(planilha)) return new Response('Planilha não encontrada.', { status: 404 })

  const { termos } = await getIdentidade()
  const csv = await gerarPlanilha(planilha, termos)
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${planilha}-${hojeBr()}.csv"`,
      'Cache-Control': 'no-store',
    },
  })
}
