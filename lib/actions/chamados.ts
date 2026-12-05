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
import { emailConfigurado, enviarEmail, type EmailMontado } from '@/lib/email/cliente'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'
import { urlDaCalmarca } from '@/lib/negocio/dominios'
import { negocioDoPainel } from '@/lib/negocio/painel'
import { getUsuarioDoPainel, getUsuarioPlataforma } from '@/lib/auth/admin'
import { campoIscaPreenchido, MENSAGEM_ISCA } from '@/lib/isca'
import { LIMITES, MENSAGEM_LIMITE, MENSAGEM_LIMITE_EMAIL, consumirLimite, ipDaRequisicao } from '@/lib/rate-limit'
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
  | { erro: string; campo?: 'descricao'; valores: { descricao: string; nome: string; email: string } }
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
    .min(10, 'Conte um pouco mais sobre o problema (pelo menos 10 caracteres).')
    .max(3000, 'Texto muito longo. Resuma em até 3.000 caracteres.'),
  nome: z
    .string()
    .trim()
    .max(120, 'Nome muito longo.')
    .transform((v) => v || null),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(200, 'E-mail muito longo.')
    .refine((v) => v === '' || z.email().safeParse(v).success, 'Este e-mail não parece válido. Confira e tente de novo.')
    .transform((v) => v || null),
})

async function lerPrint(formData: FormData): Promise<{ base64: string; tipo: string } | { erro: string } | null> {
  const arquivo = formData.get('print')
  if (!(arquivo instanceof File) || arquivo.size === 0) return null
  if (arquivo.size > PRINT_MAX_BYTES) {
    return { erro: 'A imagem ficou grande demais. Tente outra imagem ou envie o chamado sem ela.' }
  }
  const bytes = new Uint8Array(await arquivo.arrayBuffer())
  const tipo = tipoDaImagem(bytes)
  if (!tipo) return { erro: 'Não conseguimos abrir essa imagem. Tente outra, em JPG, PNG ou WebP.' }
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
  if (!lido.success) {
    const problema = lido.error.issues[0]
    return { erro: problema.message, campo: problema.path[0] === 'descricao' ? 'descricao' : undefined, valores }
  }

  const print = await lerPrint(formData)
  if (print && 'erro' in print) return { erro: print.erro, valores }

  if (!consumirLimite(`chamado-ip:${await ipDaRequisicao()}`, LIMITES.chamadoPorIp)) {
    return { erro: MENSAGEM_LIMITE, valores }
  }
  // Cada chamado manda confirmação ao e-mail digitado: freia o uso do formulário para
  // mandar e-mails a terceiros pelo domínio do suporte
  if (lido.data.email && !consumirLimite(`chamado-email:${lido.data.email}`, LIMITES.pedidosPorEmail)) {
    return { erro: MENSAGEM_LIMITE_EMAIL, valores }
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
    return { erro: 'Não conseguimos registrar o chamado agora. Tente de novo em alguns minutos.', valores }
  }

  after(async () => {
    let nomeNegocio: string | null = null
    try {
      nomeNegocio = sessao.negocioId
        ? (
            await comoOperacaoGeral(() =>
              db.select({ nome: negocios.nome }).from(negocios).where(eq(negocios.id, sessao.negocioId!)).limit(1)
            )
          )[0]?.nome ?? null
        : null
    } catch (erro) {
      console.error('[Chamados] Falha ao ler o nome do negócio:', mensagemErro(erro))
    }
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

/**
 * Envia do remetente do suporte (suporte@calmarca.com); se o Resend recusar esse
 * remetente (domínio não verificado), tenta de novo com o remetente padrão (EMAIL_FROM).
 */
async function enviarDoSuporte(para: string[], email: EmailMontado, responderPara?: string) {
  const r = await enviarEmail(para, email, { remetente: remetenteSuporte(), responderPara })
  if (r.sucesso) return r
  console.error('[Chamados] Remetente do suporte recusado, usando o padrão:', r.erro)
  return enviarEmail(para, email, { responderPara })
}

type InfoAbertura = Omit<Parameters<typeof emailChamadoParaPlataforma>[0], 'link'>

async function avisarAbertura(info: InfoAbertura) {
  if (!emailConfigurado()) return
  try {
    if (info.email) {
      // Nas páginas públicas o e-mail é livre: a confirmação não repete o nome nem o texto
      // digitados, para o formulário não servir de meio para mandar mensagens a terceiros
      const r = await enviarDoSuporte(
        [info.email],
        emailChamadoRecebido(
          info.origem === 'painel'
            ? { numero: info.numero, nome: info.nome, descricao: info.descricao }
            : { numero: info.numero, nome: null, descricao: null }
        ),
        RESPONDER_SUPORTE
      )
      if (!r.sucesso) console.error('[Chamados] Resend recusou a confirmação:', r.erro)
    }
    const para = destinatariosDaPlataforma()
    if (para.length) {
      const link = `${urlDaCalmarca()}/admin/suporte/${info.numero}`
      const r = await enviarDoSuporte(para, emailChamadoParaPlataforma({ ...info, link }), info.email ?? undefined)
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
    .max(3000, 'Resposta muito longa.')
    .transform((v) => v || null),
})

/** Plataforma: muda o estado do chamado; ao resolver com resposta, manda a resposta por e-mail. */
export async function atualizarChamado(
  _estado: EstadoAtualizarChamado,
  formData: FormData
): Promise<EstadoAtualizarChamado> {
  if (!(await getUsuarioPlataforma())) return { erro: 'Você não tem permissão para fazer isso.' }
  const lido = schemaAtualizar.safeParse({
    numero: texto(formData, 'numero'),
    estado: texto(formData, 'estado'),
    resposta: texto(formData, 'resposta'),
  })
  if (!lido.success) return { erro: lido.error.issues[0].message }
  const { numero, estado, resposta } = lido.data

  const [atual] = await comoOperacaoGeral(() => db.select().from(chamados).where(eq(chamados.numero, numero)).limit(1))
  if (!atual) return { erro: 'Chamado não encontrado.' }

  // A resposta vai por e-mail quando o chamado passa a resolvido, ou quando a resposta
  // de um chamado já resolvido muda
  const enviarResposta =
    estado === 'resolvido' && resposta !== null && (atual.estado !== 'resolvido' || resposta !== atual.resposta)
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
  const falhou = ` Porém o e-mail com a resposta não foi enviado. Responda pelo Gmail (${RESPONDER_SUPORTE}).`
  if (enviarResposta && atual.email && emailConfigurado()) {
    try {
      const r = await enviarDoSuporte(
        [atual.email],
        emailChamadoResolvido({ numero, nome: atual.nome, resposta: resposta! }),
        RESPONDER_SUPORTE
      )
      aviso = r.sucesso ? ' A resposta foi enviada por e-mail.' : falhou
      if (!r.sucesso) console.error('[Chamados] Resend recusou a resposta:', r.erro)
    } catch (erro) {
      console.error('[Chamados] Falha ao enviar a resposta:', mensagemErro(erro))
      aviso = falhou
    }
  } else if (enviarResposta && !atual.email) {
    aviso = ' Quem abriu não deixou e-mail, então a resposta ficou guardada só aqui.'
  }

  revalidatePath('/admin/suporte')
  revalidatePath(`/admin/suporte/${numero}`)
  return { ok: `Chamado atualizado.${aviso}` }
}
