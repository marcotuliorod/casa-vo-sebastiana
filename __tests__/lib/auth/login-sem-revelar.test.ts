// @vitest-environment node
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

// Captura a configuração passada ao NextAuth para testar o callback signIn
const capturada = vi.hoisted(() => ({ config: null as null | { callbacks: Record<string, (...a: never[]) => unknown> } }))
vi.mock('next-auth', () => ({
  default: (config: typeof capturada.config) => {
    capturada.config = config
    return { handlers: {}, auth: vi.fn(), signIn: vi.fn(), signOut: vi.fn() }
  },
}))
vi.mock('next-auth/providers/resend', () => ({ default: () => ({ id: 'resend' }) }))
vi.mock('@auth/drizzle-adapter', () => ({ DrizzleAdapter: () => ({}) }))
vi.mock('@/lib/db', () => ({ db: {} }))
vi.mock('@/lib/negocio/membros', () => ({ negociosDoMembro: vi.fn(async () => []) }))
vi.mock('@/lib/rate-limit', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/rate-limit')>()),
  ipDaRequisicao: vi.fn(async () => '203.0.113.7'),
}))

import { DESTINO_PEDIDO_DE_LINK } from '@/lib/auth/config'
import { negociosDoMembro } from '@/lib/negocio/membros'
import { zerarLimites } from '@/lib/rate-limit'

type SignIn = (p: { user: { email: string }; email?: { verificationRequest?: boolean } }) => Promise<unknown>
const signIn = () => capturada.config!.callbacks.signIn as unknown as SignIn
const mockMembro = negociosDoMembro as unknown as ReturnType<typeof vi.fn>

describe('login por link: não revela quais e-mails têm acesso', () => {
  beforeEach(() => {
    zerarLimites()
    vi.stubEnv('ADMIN_EMAILS', 'plataforma@exemplo.com')
    mockMembro.mockReset().mockResolvedValue([])
    vi.spyOn(console, 'warn').mockImplementation(() => {})
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('e-mail com acesso: segue para o envio do link', async () => {
    expect(await signIn()({ user: { email: 'plataforma@exemplo.com' }, email: { verificationRequest: true } })).toBe(true)
  })

  it('dono de negócio: segue para o envio do link', async () => {
    mockMembro.mockResolvedValue([{ id: 'x' }])
    expect(await signIn()({ user: { email: 'dono@exemplo.com' }, email: { verificationRequest: true } })).toBe(true)
  })

  it('e-mail sem acesso: mesma tela de "confira seu e-mail", sem enviar nada', async () => {
    expect(await signIn()({ user: { email: 'curioso@exemplo.com' }, email: { verificationRequest: true } })).toBe(
      DESTINO_PEDIDO_DE_LINK
    )
  })

  it('ao abrir o link, quem perdeu o acesso continua barrado', async () => {
    expect(await signIn()({ user: { email: 'curioso@exemplo.com' } })).toBe(false)
  })

  it('mais de 20 pedidos do mesmo IP numa hora: para de enviar, mesma resposta', async () => {
    const pedir = () => signIn()({ user: { email: 'plataforma@exemplo.com' }, email: { verificationRequest: true } })
    for (let i = 0; i < 20; i++) expect(await pedir()).toBe(true)
    expect(await pedir()).toBe(DESTINO_PEDIDO_DE_LINK)
  })
})
