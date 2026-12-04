import { describe, it, expect, vi, afterEach } from 'vitest'

vi.mock('@/lib/auth/config', () => ({ auth: vi.fn() }))
vi.mock('@/lib/negocio/membros', () => ({
  negociosDoMembro: vi.fn(async () => []),
  todosOsNegocios: vi.fn(async () => []),
}))

import { NEGOCIO_CASA_ID } from '@/lib/negocio/contexto'
import { acessoDoUsuario, escolherNegocio } from '@/lib/negocio/painel'
import { negociosDoMembro, todosOsNegocios } from '@/lib/negocio/membros'

const A = { id: '11111111-1111-4111-8111-111111111111', nome: 'A', slug: 'a', ativo: true }
const B = { id: '22222222-2222-4222-8222-222222222222', nome: 'B', slug: 'b', ativo: true }

afterEach(() => {
  delete process.env.ADMIN_EMAILS
  delete process.env.NEGOCIO_PADRAO_ID
})

describe('acessoDoUsuario', () => {
  it('sem e-mail não tem acesso', async () => {
    expect(await acessoDoUsuario(null)).toEqual({ plataforma: false, negocios: [] })
  })

  it('quem está na allowlist é da plataforma e vê todos os negócios', async () => {
    process.env.ADMIN_EMAILS = 'admin@test.com'
    vi.mocked(todosOsNegocios).mockResolvedValueOnce([A, B])
    expect(await acessoDoUsuario('Admin@Test.com')).toEqual({ plataforma: true, negocios: [A, B] })
  })

  it('o dono vê só os negócios que administra', async () => {
    process.env.ADMIN_EMAILS = 'admin@test.com'
    vi.mocked(negociosDoMembro).mockResolvedValueOnce([B])
    expect(await acessoDoUsuario('dona@test.com')).toEqual({ plataforma: false, negocios: [B] })
  })
})

describe('escolherNegocio', () => {
  it('respeita a escolha guardada quando a pessoa pode abrir aquele negócio', () => {
    expect(escolherNegocio({ plataforma: false, negocios: [A, B] }, B.id)).toBe(B.id)
  })

  it('ignora escolha de negócio de outra pessoa (cookie editado) e abre o primeiro dela', () => {
    expect(escolherNegocio({ plataforma: false, negocios: [A] }, B.id)).toBe(A.id)
  })

  it('dono sem negócio nenhum não abre nada', () => {
    expect(escolherNegocio({ plataforma: false, negocios: [] }, A.id)).toBeNull()
  })

  it('plataforma sem escolha abre o negócio padrão', () => {
    expect(escolherNegocio({ plataforma: true, negocios: [A, B] }, undefined)).toBe(NEGOCIO_CASA_ID)
    process.env.NEGOCIO_PADRAO_ID = B.id
    expect(escolherNegocio({ plataforma: true, negocios: [A, B] }, 'qualquer')).toBe(B.id)
  })
})
