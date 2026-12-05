export const dynamic = 'force-dynamic'

import { negocioAtual } from '@/lib/negocio/atual'
import { negocioPadraoId } from '@/lib/negocio/contexto'
import { assinaturaDoNegocio } from '@/lib/cobranca/assinatura'
import { cobrancaConfigurada, cobrancaDeTeste } from '@/lib/cobranca/asaas'
import {
  LIMITES,
  PLANOS,
  PROFISSIONAL_EXTRA_CENTAVOS,
  profissionaisExtras,
  reais,
  valorDaMensalidade,
  type Plano,
} from '@/lib/cobranca/planos'
import { profissionaisAtivas, usoDoPlano } from '@/lib/negocio/limites'
import { formatarData, hojeBr } from '@/lib/utils/date'
import { AdminCard, AdminCardBody } from '@/components/admin/AdminCard'
import { Badge } from '@/components/ui/badge'
import { CancelarAssinatura, FormContratar } from './FormsAssinatura'

export const metadata = {
  title: 'Assinatura',
}

const SITUACAO: Record<string, { texto: string; variante: 'success' | 'warning' | 'destructive' | 'secondary' }> = {
  aguardando: { texto: 'Aguardando o primeiro pagamento', variante: 'warning' },
  ativa: { texto: 'Em dia', variante: 'success' },
  atrasada: { texto: 'Pagamento atrasado', variante: 'destructive' },
  cancelada: { texto: 'Cancelada', variante: 'secondary' },
}

export default async function AssinaturaPage() {
  const negocioId = await negocioAtual()
  const principal = negocioId === negocioPadraoId()
  const assinatura = principal ? null : await assinaturaDoNegocio(negocioId)
  const vigente = assinatura && assinatura.situacao !== 'cancelada' ? assinatura : null
  const situacao = vigente ? SITUACAO[vigente.situacao] : null
  const uso = vigente ? await usoDoPlano() : null
  const extras = uso ? profissionaisExtras(uso.plano, uso.ativas) : 0
  // Para escolher o plano: com quantas pessoas ativas a mensalidade é calculada
  const ativasParaContratar = !principal && !vigente ? await profissionaisAtivas() : 0
  // Cancelada com período pago pela frente: o sistema segue até lá (lib/cobranca/assinatura.ts)
  const terminaEm =
    assinatura?.situacao === 'cancelada' && !assinatura.encerradaEm && assinatura.pagoAte && assinatura.pagoAte > hojeBr()
      ? assinatura.pagoAte
      : null

  return (
    <div className="space-y-5 max-w-2xl">
      <div>
        <h1 className="text-2xl font-serif font-bold text-gray-900">Assinatura</h1>
        <p className="text-sm text-gray-500 mt-1">
          Mensalidade do sistema de agendamento, paga por Pix, cartão ou boleto.
        </p>
      </div>

      {cobrancaDeTeste() && cobrancaConfigurada() ? (
        <p className="text-sm rounded-lg border border-yellow-200 bg-yellow-50 px-3 py-2 text-yellow-800">
          Modo de teste: as cobranças são de mentira e nenhum valor é cobrado de verdade.
        </p>
      ) : null}

      {principal ? (
        <AdminCard>
          <AdminCardBody>
            <p className="text-sm text-gray-600">Este é o negócio principal do site e não paga assinatura.</p>
          </AdminCardBody>
        </AdminCard>
      ) : !cobrancaConfigurada() ? (
        <AdminCard>
          <AdminCardBody>
            <p className="text-sm text-gray-600">A cobrança ainda não está ligada. Por enquanto, nada a pagar.</p>
          </AdminCardBody>
        </AdminCard>
      ) : vigente && situacao ? (
        <AdminCard>
          <AdminCardBody className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-semibold text-gray-900">
                Plano {PLANOS[vigente.plano as Plano]?.nome ?? vigente.plano} · {reais(vigente.valorCentavos)} por mês
              </h2>
              <Badge variant={situacao.variante}>{situacao.texto}</Badge>
            </div>
            {uso ? (
              <ul className="space-y-1 text-sm text-gray-600">
                <li>
                  Profissionais: {uso.ativas} {uso.ativas === 1 ? 'ativa' : 'ativas'}, com{' '}
                  {uso.limites.profissionaisIncluidas === 1
                    ? '1 vaga incluída'
                    : `${uso.limites.profissionaisIncluidas} vagas incluídas`}
                  {extras > 0
                    ? ` e ${extras} ${extras === 1 ? 'vaga extra' : 'vagas extras'} de ${reais(PROFISSIONAL_EXTRA_CENTAVOS)} por mês, já somadas na mensalidade`
                    : ''}
                  .
                </li>
                <li>Acesso ao painel: até {uso.limites.acessosPainel} pessoas.</li>
              </ul>
            ) : null}
            {vigente.pagoAte ? (
              <p className="text-sm text-gray-600">Pago até {formatarData(vigente.pagoAte)}.</p>
            ) : null}
            {vigente.proximoVencimento && vigente.situacao !== 'ativa' ? (
              <p className="text-sm text-gray-600">Vencimento: {formatarData(vigente.proximoVencimento)}.</p>
            ) : null}
            {vigente.linkPagamento ? (
              <a
                href={vigente.linkPagamento}
                target="_blank"
                rel="noreferrer"
                className="inline-flex h-9 items-center rounded-md bg-brand px-4 text-sm font-medium text-white hover:bg-brand-hover"
              >
                Pagar agora
              </a>
            ) : vigente.situacao === 'aguardando' ? (
              <p className="text-sm text-gray-500">
                A cobrança está sendo gerada. Atualize a página em alguns instantes.
              </p>
            ) : null}
            <CancelarAssinatura />
          </AdminCardBody>
        </AdminCard>
      ) : (
        <>
          {terminaEm ? (
            <p role="status" className="text-sm rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-amber-900">
              Assinatura cancelada. O sistema continua funcionando até {formatarData(terminaEm)}. Depois disso, a página
              de agendamento sai do ar, você tem 30 dias para baixar os dados em Exportar dados e, 90 dias depois, os
              dados são apagados. Para continuar, é só assinar de novo abaixo.
            </p>
          ) : null}
          <FormContratar
            ativas={ativasParaContratar}
            planos={(Object.keys(PLANOS) as Plano[]).map((id) => {
              const extrasDoPlano = Math.min(
                profissionaisExtras(id, ativasParaContratar),
                LIMITES[id].profissionaisMax - LIMITES[id].profissionaisIncluidas
              )
              return {
                id,
                nome: PLANOS[id].nome,
                descricao: PLANOS[id].descricao,
                valor: reais(PLANOS[id].valorCentavos),
                inclui: incluiNoPlano(id),
                extras: extrasDoPlano,
                total: extrasDoPlano > 0 ? reais(valorDaMensalidade(id, ativasParaContratar)) : null,
              }
            })}
          />
        </>
      )}
    </div>
  )
}

/** O que o plano inclui, para a escolha do plano. */
function incluiNoPlano(plano: Plano): string[] {
  const l = LIMITES[plano]
  if (l.profissionaisMax === 1) return ['1 vaga de profissional', `Acesso ao painel para até ${l.acessosPainel} pessoas`]
  return [
    `${l.profissionaisIncluidas} vagas de profissional`,
    `Vaga extra: ${reais(PROFISSIONAL_EXTRA_CENTAVOS)} por mês cada, até ${l.profissionaisMax} no total`,
    `Acesso ao painel para até ${l.acessosPainel} pessoas`,
  ]
}
