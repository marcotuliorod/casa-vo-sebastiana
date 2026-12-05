'use server'

// Chamados de suporte (botão "Relatar problema"): abertos no painel ou nas páginas
// públicas; acompanhados pela plataforma em /admin/suporte.

import { after } from 'next/server'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { chamados, negocios } from '@/lib/db/schema'
import { mensagemErro } from '@/lib/db/errors'
import { emailConfigurado, enviarEmail } from '@/lib/email/cliente'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'
import { urlDaCalmarca } from '@/lib/negocio/dominios'
import { negocioDoPainel } from '@/lib/negocio/painel'
import { getUsuarioDoPainel, getUsuarioPlataforma } from '@/lib/auth/admin'
import { campoIscaPreenchido, MENSAGEM_ISCA } from '@/lib/isca'
import { LIMITES, MENSAGEM_LIMITE, consumirLimite, ipDaRequisicao } from '@/lib/rate-limit'
import { limparPagina } from '@/lib/erros/mascarar'
import { destinatariosDaPlataforma } from '@/lib/erros/aviso'
import {
  PRINT_MAX_BYTES,
  numeroDoChamado,
  resumirNavegador,
  tipoDaImagem,
  type EstadoChamado,
  type OrigemChamado,
} from '@/lib/suporte/chamados'
import {
  RESPONDER_SUPORTE,
  emailChamadoParaPlataforma,
  emailChamadoRecebido,
  emailChamadoResolvido,
  remetenteSuporte,
} from '@/lib/suporte/emails'

export type EstadoFormChamado =
  | { erro: string; valores: { descricao: string; nome: string; email: string } }
  | { ok: true; numero: string; comEmail: boolean }
  | null

function texto(formData: FormData, campo: string): string {
  const v = formData.get(campo)
  return typeof v === 'string' ? v : ''
}

const schemaChamado = z.object({
  descricao: z
    .string()
    .trim()
    .min(10, 'Conte um pouco mais sobre o problema (pelo menos 10 letras).')
    .max(3000, 'Texto muito longo. Resuma em até 3.000 caracteres.'),
  nome: z
    .string()
    .trim()
    .max(120, 'Nome muito longo')
    .transform((v) => v || null),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200, 'E-mail muito longo')
    .refine((v) => v === '' || z.email().safeParse(v).success, 'E-mail inválido')
    .transform((v) => v || null),
})

async function lerPrint(formData: FormData): Promise<{ base64: string; tipo: string } | { erro: string } | null> {
  const arquivo = formData.get('print')
  if (!(arquivo instanceof File) || arquivo.size === 0) return null
  if (arquivo.size > PRINT_MAX_BYTES) {
    return { erro: 'A imagem ficou grande demais. Tente outra, ou envie o chamado sem imagem.' }
  }
  const bytes = new Uint8Array(await arquivo.arrayBuffer())
  const tipo = tipoDaImagem(bytes)
  if (!tipo) return { erro: 'Envie a imagem em JPG, PNG ou WebP.' }
  return { base64: Buffer.from(bytes).toString('base64'), tipo }
}

/** Abre um chamado pelo painel: o e-mail e o negócio vêm da sessão. */
export async function abrirChamadoPainel(_estado: EstadoFormChamado, formData: FormData): Promise<EstadoFormChamado> {
  const usuario = await getUsuarioDoPainel()
  if (!usuario?.email) {
    return { erro: 'Sua sessão terminou. Entre de novo no painel.', valores: valoresDe(formData) }
  }
  const negocioId = usuario.plataforma ? null : await negocioDoPainel().catch(() => null)
  return abrir(formData, 'painel', { email: usuario.email, negocioId })
}

/** Abre um chamado por uma página pública (cliente ou visitante). */
export async function abrirChamadoPagina(_estado: EstadoFormChamado, formData: FormData): Promise<EstadoFormChamado> {
  const slug = texto(formData, 'negocio').trim().toLowerCase()
  let negocioId: string | null = null
  if (/^[a-z0-9-]{1,50}$/.test(slug)) {
    const [linha] = await comoOperacaoGeral(() =>
      db.select({ id: negocios.id }).from(negocios).where(eq(negocios.slug, slug)).limit(1)
    )
    negocioId = linha?.id ?? null
  }
  return abrir(formData, 'pagina', { email: null, negocioId })
}

function valoresDe(formData: FormData) {
  return { descricao: texto(formData, 'descricao'), nome: texto(formData, 'nome'), email: texto(formData, 'email') }
}

async function abrir(
  formData: FormData,
  origem: OrigemChamado,
  sessao: { email: string | null; negocioId: string | null }
): Promise<EstadoFormChamado> {
  const valores = valoresDe(formData)
  if (campoIscaPreenchido(formData)) return { erro: MENSAGEM_ISCA, valores }

  const lido = schemaChamado.safeParse({ ...valores, email: sessao.email ?? valores.email })
  if (!lido.success) return { erro: lido.error.issues[0].message, valores }

  const print = await lerPrint(formData)
  if (print && 'erro' in print) return { erro: print.erro, valores }

  if (!consumirLimite(`chamado-ip:${await ipDaRequisicao()}`, LIMITES.chamadoPorIp)) {
    return { erro: MENSAGEM_LIMITE, valores }
  }

  const pagina = limparPagina(texto(formData, 'pagina'))
  const navegador = resumirNavegador((await headers()).get('user-agent'))
  const { descricao, nome, email } = lido.data

  let criado: { id: string; numero: number }
  try {
    const [linha] = await comoOperacaoGeral(() =>
      db
        .insert(chamados)
        .values({
          origem,
          negocioId: sessao.negocioId,
          nome,
          email,
          descricao,
          pagina,
          navegador,
          printImagem: print?.base64 ?? null,
          printTipo: print?.tipo ?? null,
        })
        .returning({ id: chamados.id, numero: chamados.numero })
    )
    criado = linha
  } catch (erro) {
    console.error('[Chamados] Falha ao gravar:', mensagemErro(erro))
    return { erro: 'Não conseguimos registrar agora. Tente de novo em alguns minutos.', valores }
  }

  after(async () => {
    const nomeNegocio = sessao.negocioId
      ? (
          await comoOperacaoGeral(() =>
            db.select({ nome: negocios.nome }).from(negocios).where(eq(negocios.id, sessao.negocioId!)).limit(1)
          )
        )[0]?.nome ?? null
      : null
    await avisarAbertura({
      numero: criado.numero,
      origem,
      negocio: nomeNegocio,
      nome,
      email,
      descricao,
      pagina,
      navegador,
      temPrint: Boolean(print),
    })
  })

  if (origem === 'painel') revalidatePath('/admin/suporte')
  return { ok: true, numero: numeroDoChamado(criado.numero), comEmail: Boolean(email) }
}

type InfoAbertura = Omit<Parameters<typeof emailChamadoParaPlataforma>[0], 'link'>

async function avisarAbertura(info: InfoAbertura) {
  if (!emailConfigurado()) return
  const de = remetenteSuporte()
  try {
    if (info.email) {
      const r = await enviarEmail([info.email], emailChamadoRecebido(info), { de, responderPara: RESPONDER_SUPORTE })
      if (!r.sucesso) console.error('[Chamados] Resend recusou a confirmação:', r.erro)
    }
    const para = destinatariosDaPlataforma()
    if (para.length) {
      const link = `${urlDaCalmarca()}/admin/suporte/${info.numero}`
      const r = await enviarEmail(para, emailChamadoParaPlataforma({ ...info, link }), {
        de,
        responderPara: info.email ?? undefined,
      })
      if (!r.sucesso) console.error('[Chamados] Resend recusou o aviso à plataforma:', r.erro)
    }
  } catch (erro) {
    console.error('[Chamados] Falha ao enviar e-mails:', mensagemErro(erro))
  }
}

export type EstadoAtualizarChamado = { erro?: string; ok?: string } | null

const schemaAtualizar = z.object({
  numero: z.coerce.number().int().positive(),
  estado: z.enum(['aberto', 'andamento', 'resolvido']),
  resposta: z
    .string()
    .trim()
    .max(3000, 'Resposta muito longa')
    .transform((v) => v || null),
})

/** Plataforma: muda o estado do chamado; ao resolver com resposta, manda a resposta por e-mail. */
export async function atualizarChamado(
  _estado: EstadoAtualizarChamado,
  formData: FormData
): Promise<EstadoAtualizarChamado> {
  if (!(await getUsuarioPlataforma())) return { erro: 'Não autorizado.' }
  const lido = schemaAtualizar.safeParse({
    numero: texto(formData, 'numero'),
    estado: texto(formData, 'estado'),
    resposta: texto(formData, 'resposta'),
  })
  if (!lido.success) return { erro: lido.error.issues[0].message }
  const { numero, estado, resposta } = lido.data

  const [atual] = await comoOperacaoGeral(() => db.select().from(chamados).where(eq(chamados.numero, numero)).limit(1))
  if (!atual) return { erro: 'Chamado não encontrado.' }

  const resolvendo = estado === 'resolvido' && atual.estado !== 'resolvido'
  await comoOperacaoGeral(() =>
    db
      .update(chamados)
      .set({
        estado: estado as EstadoChamado,
        atualizadoEm: new Date(),
        resolvidoEm: estado === 'resolvido' ? (atual.resolvidoEm ?? new Date()) : null,
        ...(resposta ? { resposta } : {}),
      })
      .where(eq(chamados.id, atual.id))
  )

  let aviso = ''
  if (resolvendo && resposta && atual.email && emailConfigurado()) {
    try {
      const r = await enviarEmail(
        [atual.email],
        emailChamadoResolvido({ numero, nome: atual.nome, resposta }),
        { de: remetenteSuporte(), responderPara: RESPONDER_SUPORTE }
      )
      aviso = r.sucesso ? ' A resposta foi enviada por e-mail.' : ' Mas o e-mail com a resposta não saiu; tente responder pelo Gmail.'
      if (!r.sucesso) console.error('[Chamados] Resend recusou a resposta:', r.erro)
    } catch (erro) {
      console.error('[Chamados] Falha ao enviar a resposta:', mensagemErro(erro))
      aviso = ' Mas o e-mail com a resposta não saiu; tente responder pelo Gmail.'
    }
  } else if (resolvendo && resposta && !atual.email) {
    aviso = ' Quem abriu não deixou e-mail, então a resposta ficou só aqui.'
  }

  revalidatePath('/admin/suporte')
  revalidatePath(`/admin/suporte/${numero}`)
  return { ok: `Chamado atualizado.${aviso}` }
}
