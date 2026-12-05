// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NextRequest, type NextFetchEvent } from 'next/server'

// Imita o auth() do next-auth 5: troca a origem da requisição pela de AUTH_URL
// (reqWithEnvURL) e entrega a sessão (aqui, nenhuma) ao callback.
vi.mock('next-auth', () => ({
  default: () => ({
    auth:
      (callback: (req: NextRequest & { auth: null }, ctx: unknown) => Response) =>
      (req: NextRequest, ctx: unknown) => {
        const url = new URL(req.nextUrl.pathname + req.nextUrl.search, process.env.AUTH_URL)
        const trocada = Object.assign(new NextRequest(url, req), { auth: null })
        return callback(trocada, ctx)
      },
  }),
}))

import proxy from '@/proxy'

// Com AUTH_URL definido, o auth() troca a origem da requisição pela de AUTH_URL; um
// rewrite feito a partir dela sairia para a internet. Os rewrites do proxy precisam
// ficar sempre no próprio servidor.
async function pedir(host: string, caminho: string, metodo = 'GET'): Promise<Response> {
  const req = new NextRequest(new URL(caminho, 'http://0.0.0.0:3000'), { method: metodo, headers: { host } })
  const res = await proxy(req, {} as NextFetchEvent)
  if (!res) throw new Error('o proxy não respondeu')
  return res
}

function destinoDoRewrite(res: Response): string | null {
  return res.headers.get('x-middleware-rewrite')
}

describe('proxy', () => {
  beforeEach(() => {
    vi.stubEnv('AUTH_SECRET', 'segredo-de-teste')
    vi.stubEnv('AUTH_URL', 'https://calmarca.com')
    vi.stubEnv('NEXT_PUBLIC_BASE_URL', 'https://calmarca.com')
    vi.stubEnv('URL_NEGOCIO_PADRAO', 'https://agenda.mtrm.tech')
  })
  afterEach(() => vi.unstubAllEnvs())

  it('a raiz de calmarca.com abre /calmarca no próprio servidor', async () => {
    const res = await pedir('calmarca.com', '/')
    expect(destinoDoRewrite(res)).toBe('http://0.0.0.0:3000/calmarca')
    expect(res.headers.get('x-middleware-request-x-pagina-calmarca')).toBe('1')
  })

  it('caminho sem negócio em calmarca.com leva a marca da Calmarca, e não a do negócio padrão', async () => {
    const res = await pedir('calmarca.com', '/favicon.ico')
    expect(res.headers.get('x-middleware-request-x-pagina-calmarca')).toBe('1')
  })

  it('a Casa em agenda.mtrm.tech não leva a marca da Calmarca, nem quando alguém manda o cabeçalho', async () => {
    const req = new NextRequest(new URL('/agendar', 'http://0.0.0.0:3000'), {
      headers: { host: 'agenda.mtrm.tech', 'x-pagina-calmarca': '1' },
    })
    const res = await proxy(req, {} as NextFetchEvent)
    expect(res?.headers.get('x-middleware-request-x-pagina-calmarca')).toBeNull()
  })

  it('a página de um negócio é reescrita no próprio servidor, com o negócio no cabeçalho', async () => {
    const res = await pedir('calmarca.com', '/estudio-luz/agendar', 'POST')
    expect(destinoDoRewrite(res)).toBe('http://0.0.0.0:3000/agendar')
    expect(res.headers.get('x-middleware-request-x-negocio-slug')).toBe('estudio-luz')
    expect(res.headers.get('x-middleware-request-x-pagina-calmarca')).toBeNull()
  })

  it('página que não existe dentro de um negócio mostra o aviso com a cara dele', async () => {
    const res = await pedir('calmarca.com', '/estudio-luz/xyz')
    expect(destinoDoRewrite(res)).toBe('http://0.0.0.0:3000/_pagina-inexistente')
    expect(res.headers.get('x-middleware-request-x-negocio-slug')).toBe('estudio-luz')
  })

  it('o painel dentro do endereço de um negócio nunca vira o painel', async () => {
    const res = await pedir('calmarca.com', '/estudio-luz/admin')
    expect(destinoDoRewrite(res)).toBe('http://0.0.0.0:3000/_pagina-inexistente')
  })

  it('arquivos da pasta public passam direto', async () => {
    const res = await pedir('calmarca.com', '/icones/calmarca-vertical.svg')
    expect(destinoDoRewrite(res)).toBeNull()
    expect(res.headers.get('x-middleware-request-x-negocio-slug')).toBeNull()
  })

  it('link antigo de outro negócio em agenda.mtrm.tech vai para calmarca.com', async () => {
    const res = await pedir('agenda.mtrm.tech', '/estudio-luz/agendar')
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('https://calmarca.com/estudio-luz/agendar')
  })

  it('painel sem sessão vai para o login', async () => {
    const res = await pedir('calmarca.com', '/admin')
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('https://calmarca.com/auth/login')
  })
})
