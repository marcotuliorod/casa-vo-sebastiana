import { describe, it, expect, vi, beforeEach } from 'vitest'

// after() roda depois da resposta; aqui guardamos para rodar no teste
const pendentes: Array<() => Promise<void>> = []
vi.mock('next/server', () => ({ after: (fn: () => Promise<void>) => pendentes.push(fn) }))
vi.mock('next/headers', () => ({ headers: vi.fn(async () => new Headers()) }))

const gravados: Record<string, unknown>[] = []
const atualizados: Record<string, unknown>[] = []
let duplicado = false
let falhar = false
vi.mock('@/lib/db', () => ({
  db: {
    insert: () => ({
      values: (v: Record<string, unknown>) => ({
        onConflictDoNothing: () => ({
          returning: async () => {
            if (falhar) throw new Error('banco fora do ar')
            if (duplicado) return []
            gravados.push(v)
            return [{ id: 'novo' }]
          },
        }),
      }),
    }),
    update: () => ({
      set: (v: Record<string, unknown>) => ({
        where: async () => {
          atualizados.push(v)
        },
      }),
    }),
  },
}))
vi.mock('@/lib/email/cliente', async (original) => ({
  ...(await original<typeof import('@/lib/email/cliente')>()),
  enviarEmail: vi.fn(async () => ({ sucesso: true })),
}))

import { enviarEmail } from '@/lib/email/cliente'
import { entrarNaListaDeEspera } from '@/lib/actions/lista-espera'
import { MENSAGEM_LIMITE, zerarLimites } from '@/lib/rate-limit'

const mockEnviar = vi.mocked(enviarEmail)

function form(campos: Record<string, string> = {}) {
  const fd = new FormData()
  const base = {
    nome: 'Ana Ribeiro',
    email: ' Ana@Exemplo.com ',
    whatsapp: '(31) 99999-0000',
    atividade: 'Psicóloga',
    cidade: 'Belo Horizonte',
    formato: 'sozinho',
    consentimento: 'sim',
    ...campos,
  }
  for (const [k, v] of Object.entries(base)) fd.set(k, v)
  return fd
}

async function rodarPendentes() {
  while (pendentes.length) await pendentes.shift()!()
}

describe('entrarNaListaDeEspera', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    zerarLimites()
    pendentes.length = 0
    gravados.length = 0
    atualizados.length = 0
    duplicado = false
    falhar = false
    process.env.ADMIN_EMAILS = 'plataforma@exemplo.com'
    process.env.RESEND_API_KEY = 're_teste'
    process.env.EMAIL_FROM = 'Agenda <contato@exemplo.com>'
  })

  it('grava a inscrição com o e-mail em minúsculas e avisa a plataforma depois da resposta', async () => {
    const estado = await entrarNaListaDeEspera(null, form())
    expect(estado).toEqual({ ok: true, nome: 'Ana' })
    expect(gravados).toEqual([
      {
        nome: 'Ana Ribeiro',
        email: 'ana@exemplo.com',
        whatsapp: '(31) 99999-0000',
        atividade: 'Psicóloga',
        cidade: 'Belo Horizonte',
        formato: 'sozinho',
      },
    ])
    expect(mockEnviar).not.toHaveBeenCalled()

    await rodarPendentes()
    expect(mockEnviar).toHaveBeenCalledTimes(1)
    const [para, email, opcoes] = mockEnviar.mock.calls[0]
    // Vai para o e-mail oficial da Calmarca, nunca para quem entra no painel (ADMIN_EMAILS)
    expect(para).toEqual(['calmarca.agenda@gmail.com'])
    expect(email.assunto).toContain('Ana Ribeiro')
    expect(email.texto).toContain('ana@exemplo.com')
    expect(opcoes).toEqual({ responderPara: 'ana@exemplo.com' })
  })

  it('sem a caixa de novidades marcada, não grava autorização', async () => {
    await entrarNaListaDeEspera(null, form())
    expect(gravados[0]).not.toHaveProperty('aceitaNovidades')
    await rodarPendentes()
    expect(mockEnviar.mock.calls[0][1].texto).toContain('Novidades por e-mail: Não autorizou')
  })

  it('com a caixa de novidades marcada, grava a autorização com a data', async () => {
    await entrarNaListaDeEspera(null, form({ novidades: 'sim' }))
    expect(gravados[0]).toMatchObject({ aceitaNovidades: true, novidadesAutorizadasEm: expect.any(Date) })
    await rodarPendentes()
    expect(mockEnviar.mock.calls[0][1].texto).toContain('Novidades por e-mail: Autorizou')
  })

  it('já inscrito que agora marca as novidades: guarda a autorização', async () => {
    duplicado = true
    expect(await entrarNaListaDeEspera(null, form({ novidades: 'sim' }))).toEqual({ ok: true, nome: 'Ana' })
    expect(atualizados).toEqual([{ aceitaNovidades: true, novidadesAutorizadasEm: expect.any(Date) }])
  })

  it('já inscrito sem marcar as novidades: não mexe na autorização', async () => {
    duplicado = true
    await entrarNaListaDeEspera(null, form())
    expect(atualizados).toHaveLength(0)
  })

  it('campos opcionais vazios viram nulos', async () => {
    await entrarNaListaDeEspera(null, form({ whatsapp: '  ', cidade: '' }))
    expect(gravados[0]).toMatchObject({ whatsapp: null, cidade: null })
  })

  it.each([
    [{ nome: '' }, 'Informe seu nome'],
    [{ email: 'nao-e-email' }, 'E-mail inválido'],
    [{ whatsapp: '9999' }, 'WhatsApp incompleto (com DDD)'],
    [{ atividade: '' }, 'Conte o que você faz'],
    [{ formato: '' }, 'Escolha se atende sozinho ou num espaço'],
    [{ consentimento: '' }, 'Marque a autorização para entrarmos em contato'],
  ])('recusa %o com mensagem clara e devolve o que foi digitado', async (campos, mensagem) => {
    const estado = await entrarNaListaDeEspera(null, form(campos))
    expect(estado).toMatchObject({ erro: mensagem, valores: { atividade: expect.any(String) } })
    expect(gravados).toHaveLength(0)
  })

  it('e-mail já inscrito: mesma resposta, sem novo aviso', async () => {
    duplicado = true
    const estado = await entrarNaListaDeEspera(null, form())
    expect(estado).toEqual({ ok: true, nome: 'Ana' })
    await rodarPendentes()
    expect(mockEnviar).not.toHaveBeenCalled()
  })

  it('robô que preenche o campo escondido não grava nada', async () => {
    const estado = await entrarNaListaDeEspera(null, form({ site: 'http://spam' }))
    expect(estado).toEqual({ ok: true, nome: '' })
    expect(gravados).toHaveLength(0)
  })

  it('falha do banco vira mensagem amigável', async () => {
    falhar = true
    const estado = await entrarNaListaDeEspera(null, form())
    expect(estado).toMatchObject({ erro: expect.stringContaining('Tente de novo') })
  })

  it('freia muitas inscrições do mesmo endereço', async () => {
    for (let i = 0; i < 5; i++) {
      expect(await entrarNaListaDeEspera(null, form({ email: `p${i}@exemplo.com` }))).toHaveProperty('ok')
    }
    expect(await entrarNaListaDeEspera(null, form({ email: 'p6@exemplo.com' }))).toMatchObject({ erro: MENSAGEM_LIMITE })
  })

  it('sem e-mail configurado, grava e não tenta avisar', async () => {
    delete process.env.RESEND_API_KEY
    await entrarNaListaDeEspera(null, form())
    await rodarPendentes()
    expect(gravados).toHaveLength(1)
    expect(mockEnviar).not.toHaveBeenCalled()
  })
})
