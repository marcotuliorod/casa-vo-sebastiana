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
const pedido = (email: string) => signIn()({ user: { email }, email: { verificationRequest: true } })
const cliqueNoLink = (email: string) => signIn()({ user: { email } })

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

  it('pedido de link: segue igual para qualquer e-mail (quem decide o envio é enviarLinkDeAcesso)', async () => {
    expect(await pedido('plataforma@exemplo.com')).toBe(true)
    expect(await pedido('curioso@exemplo.com')).toBe(true)
  })

  it('ao abrir o link: plataforma e dono de negócio entram', async () => {
    expect(await cliqueNoLink('plataforma@exemplo.com')).toBe(true)
    mockMembro.mockResolvedValue([{ id: 'x' }])
    expect(await cliqueNoLink('dono@exemplo.com')).toBe(true)
  })

  it('ao abrir o link: quem não tem acesso é barrado', async () => {
    expect(await cliqueNoLink('curioso@exemplo.com')).toBe(false)
  })

  it('mais de 20 pedidos do mesmo IP numa hora: para de enviar, com a mesma tela de "confira seu e-mail"', async () => {
    for (let i = 0; i < 20; i++) expect(await pedido('plataforma@exemplo.com')).toBe(true)
    expect(await pedido('plataforma@exemplo.com')).toBe(DESTINO_PEDIDO_DE_LINK)
  })
})
