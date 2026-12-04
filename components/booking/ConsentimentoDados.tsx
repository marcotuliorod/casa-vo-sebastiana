'use client'

import { useState } from 'react'
import { LinkNegocio as Link } from '@/components/negocio/LinkNegocio'
import { useIdentidade } from '@/components/negocio/PrefixoNegocio'
import { referencias } from '@/lib/negocio/identidade'
import { cn } from '@/lib/utils/cn'

/**
 * Autorização de uso dos dados (LGPD, arts. 8º, 9º §3º, 11 I, 14 e 33 VIII). Quando o
 * pedido revela dado sensível (na Casa, que a pessoa procura atendimento espiritual na
 * Umbanda: Identidade.servicoSensivel), o texto diz isso. Obrigatória, conferida de novo
 * no servidor e registrada com data no cadastro.
 */
export function ConsentimentoDados({ erro }: { erro?: string }) {
  const [marcado, setMarcado] = useState(false)
  const identidade = useIdentidade()
  const r = referencias(identidade)
  return (
    <div className="space-y-1.5">
      <div
        className={cn(
          'flex items-start gap-3 rounded-lg border p-3',
          erro ? 'border-brand-error bg-brand-error/5' : 'border-gray-200 bg-white'
        )}
      >
        <input
          id="consentimento"
          name="consentimento"
          type="checkbox"
          value="sim"
          required
          checked={marcado}
          onChange={(e) => setMarcado(e.target.checked)}
          aria-invalid={erro ? true : undefined}
          aria-describedby={erro ? 'consentimento-ajuda consentimento-erro' : 'consentimento-ajuda'}
          className="mt-0.5 h-5 w-5 flex-shrink-0 accent-brand-dark"
        />
        <label htmlFor="consentimento" className="text-sm leading-relaxed text-gray-700">
          Li a{' '}
          <Link href="/privacidade" target="_blank" className="font-medium text-brand-dark underline">
            Política de Privacidade
          </Link>{' '}
          e autorizo {r.oNome} a guardar e usar meus dados (nome, telefone, e-mail e o
          que eu escrever nas observações) <strong>somente para organizar meu atendimento ou minha
          inscrição</strong>, incluindo os e-mails de confirmação e lembrete.{' '}
          {identidade.servicoSensivel
            ? `Sei que isso mostra que procuro ${identidade.servicoSensivel}, uma informação que a lei protege de forma especial, e que alguns serviços usados ${r.pelaCurto}`
            : `Sei que alguns serviços usados ${r.pelaCurto}`}{' '}
          (servidor, e-mail e cópias de segurança) ficam fora do Brasil. Declaro ter 18 anos ou mais,
          ou ser o responsável legal pela pessoa atendida.
        </label>
      </div>
      <p id="consentimento-ajuda" className="text-xs text-gray-600">
        Sem esta autorização não conseguimos registrar o pedido. Você pode retirá-la quando quiser,
        pelo contato indicado na Política de Privacidade.
      </p>
      {erro && (
        <p id="consentimento-erro" role="alert" className="text-xs text-brand-error">
          {erro}
        </p>
      )}
    </div>
  )
}
