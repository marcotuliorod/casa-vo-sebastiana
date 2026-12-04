import { describe, it, expect } from 'vitest'
import { assinaturaResendValida } from '@/lib/email/assinatura-webhook'

// Exemplo oficial da documentação da Svix (padrão usado pelo Resend)
const SEGREDO = 'whsec_MfKQ9r8GKYqrTwjUPD8ILPZIo2LaLaSw'
const ID = 'msg_p5jXN8AQM9LWM0D4loKWxJek'
const QUANDO = 1614265330
const CORPO = '{"test": 2432232314}'
const ASSINATURA = 'v1,g0hM9SsE+OTPJTGt/tmIKtSyZlE3uFJELVlNIOLJ1OE='

describe('assinatura dos avisos do Resend (Svix)', () => {
  const cab = (assinatura = ASSINATURA, timestamp = String(QUANDO)) => ({ id: ID, timestamp, assinatura })

  it('confere o exemplo oficial', () => {
    expect(assinaturaResendValida(CORPO, cab(), SEGREDO, QUANDO)).toBe(true)
  })

  it('aceita quando uma das assinaturas (troca de segredo) confere', () => {
    expect(assinaturaResendValida(CORPO, cab(`v1,invalida ${ASSINATURA}`), SEGREDO, QUANDO)).toBe(true)
  })

  it('recusa corpo alterado, outra versão, cabeçalho faltando e horário fora da tolerância', () => {
    expect(assinaturaResendValida(CORPO + ' ', cab(), SEGREDO, QUANDO)).toBe(false)
    expect(assinaturaResendValida(CORPO, cab(ASSINATURA.replace('v1,', 'v2,')), SEGREDO, QUANDO)).toBe(false)
    expect(assinaturaResendValida(CORPO, { id: null, timestamp: String(QUANDO), assinatura: ASSINATURA }, SEGREDO, QUANDO)).toBe(false)
    expect(assinaturaResendValida(CORPO, cab(), SEGREDO, QUANDO + 301)).toBe(false)
    expect(assinaturaResendValida(CORPO, cab(), SEGREDO, QUANDO - 301)).toBe(false)
    expect(assinaturaResendValida(CORPO, cab(ASSINATURA, 'abc'), SEGREDO, QUANDO)).toBe(false)
  })
})
