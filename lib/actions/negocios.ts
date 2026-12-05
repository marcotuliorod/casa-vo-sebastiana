'use server'

// Cadastro de negócios por convite (tela /admin/negocios, só da plataforma) e a
// troca do negócio aberto no painel (de quem administra mais de um).

import { cookies } from 'next/headers'
import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { membrosNegocio, negocios } from '@/lib/db/schema'
import { getUsuarioPlataforma } from '@/lib/auth/admin'
import { codigoPg, mensagemErro } from '@/lib/db/errors'
import { comoOperacaoGeral, negocioPadraoId } from '@/lib/negocio/contexto'
import { esquecerEnderecos } from '@/lib/negocio/atual'
import { normalizarEmail } from '@/lib/negocio/membros'
import { erroMaisUmAcesso } from '@/lib/negocio/limites'
import { COOKIE_PAINEL, acessoDaSessao } from '@/lib/negocio/painel'
import { slugValido } from '@/lib/negocio/rotas'
import { criarDemonstracao } from '@/lib/negocio/demonstracao'

export type EstadoFormNegocio = { erro?: string; campo?: string; ok?: string } | null

const NAO_AUTORIZADO = 'Só quem cuida da plataforma pode cadastrar negócios.'

const email = z
  .string()
  .trim()
  .max(254, 'E-mail: no máximo 254 caracteres')
  .refine((v) => z.email().safeParse(v).success, 'E-mail inválido')
  .transform(normalizarEmail)

const schemaNovo = z.object({
  nome: z.string().trim().min(2, 'Nome: pelo menos 2 letras').max(120, 'Nome: no máximo 120 caracteres'),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .refine(
      slugValido,
      'Endereço: use letras minúsculas sem acento, números e hífen (ex.: estudio-luz), sem palavras reservadas'
    ),
  genero: z.enum(['f', 'm', 'n'], 'Escolha como o nome é usado nas frases'),
  email_dono: email,
})

function primeiroErro(erro: z.ZodError): EstadoFormNegocio {
  const primeiro = erro.issues[0]
  return { erro: primeiro.message, campo: String(primeiro.path[0]) }
}

/** Cria o negócio e cadastra o e-mail de quem vai administrá-lo. */
export async function criarNegocio(_estado: EstadoFormNegocio, formData: FormData): Promise<EstadoFormNegocio> {
  if (!(await getUsuarioPlataforma())) return { erro: NAO_AUTORIZADO }

  const resultado = schemaNovo.safeParse({
    nome: String(formData.get('nome') ?? ''),
    slug: String(formData.get('slug') ?? ''),
    genero: String(formData.get('genero') ?? ''),
    email_dono: String(formData.get('email_dono') ?? ''),
  })
  if (!resultado.success) return primeiroErro(resultado.error)
  const v = resultado.data

  try {
    await comoOperacaoGeral(() =>
      db.transaction(async (tx) => {
        const [novo] = await tx
          .insert(negocios)
          .values({ nome: v.nome, slug: v.slug, genero: v.genero })
          .returning({ id: negocios.id })
        await tx.insert(membrosNegocio).values({ negocioId: novo.id, email: v.email_dono })
      })
    )
  } catch (erro) {
    // Único valor repetível na criação: o endereço (slug)
    if (codigoPg(erro) === '23505') {
      return { erro: 'Esse endereço já é de outro negócio. Escolha outro.', campo: 'slug' }
    }
    return { erro: mensagemErro(erro) }
  }

  esquecerEnderecos()
  revalidatePath('/admin/negocios')
  return { ok: `${v.nome} cadastrado. ${v.email_dono} já pode entrar no painel com o link de acesso.` }
}

/**
 * Cria o negócio de demonstração (Espaço Respiro, lib/negocio/demonstracao.ts), com
 * quem clicou como dono, para mostrar o sistema a quem está conhecendo a Calmarca.
 */
export async function criarNegocioDemonstracao(_estado: EstadoFormNegocio, _formData: FormData): Promise<EstadoFormNegocio> {
  const usuario = await getUsuarioPlataforma()
  if (!usuario?.email) return { erro: NAO_AUTORIZADO }

  try {
    const resultado = await criarDemonstracao(normalizarEmail(usuario.email))
    if (!resultado.criado) return { erro: 'O Espaço Respiro já existe. Ele está na lista abaixo.' }
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  esquecerEnderecos()
  revalidatePath('/admin/negocios')
  return { ok: 'Espaço Respiro criado, com terapeutas, horários, clientes e agendamentos fictícios. Ele já aparece na lista abaixo.' }
}

const schemaDono = z.object({ negocio_id: z.uuid('Negócio inválido'), email })

/** Cadastra mais alguém para administrar um negócio. */
export async function adicionarDono(_estado: EstadoFormNegocio, formData: FormData): Promise<EstadoFormNegocio> {
  if (!(await getUsuarioPlataforma())) return { erro: NAO_AUTORIZADO }

  const resultado = schemaDono.safeParse({
    negocio_id: String(formData.get('negocio_id') ?? ''),
    email: String(formData.get('email') ?? ''),
  })
  if (!resultado.success) return primeiroErro(resultado.error)
  const v = resultado.data

  try {
    const limite = await erroMaisUmAcesso(v.negocio_id, v.email)
    if (limite) return { erro: limite }
    await comoOperacaoGeral(() =>
      db.insert(membrosNegocio).values({ negocioId: v.negocio_id, email: v.email }).onConflictDoNothing()
    )
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  revalidatePath('/admin/negocios')
  return { ok: `${v.email} pode entrar no painel desse negócio.` }
}

/** Tira o acesso de alguém a um negócio. */
export async function removerDono(formData: FormData): Promise<void> {
  if (!(await getUsuarioPlataforma())) return
  const resultado = schemaDono.safeParse({
    negocio_id: String(formData.get('negocio_id') ?? ''),
    email: String(formData.get('email') ?? ''),
  })
  if (!resultado.success) return

  await comoOperacaoGeral(() =>
    db
      .delete(membrosNegocio)
      .where(and(eq(membrosNegocio.negocioId, resultado.data.negocio_id), eq(membrosNegocio.email, resultado.data.email)))
  )
  revalidatePath('/admin/negocios')
}

/**
 * Liga ou desliga o negócio: desligado, o endereço dele some e o dono só entra para
 * baixar os dados, por 30 dias (lib/negocio/encerramento.ts).
 */
export async function alternarNegocioAtivo(formData: FormData): Promise<void> {
  if (!(await getUsuarioPlataforma())) return
  const id = z.uuid().safeParse(String(formData.get('negocio_id') ?? ''))
  // O negócio padrão atende o endereço principal do site: não pode ser desligado
  if (!id.success || id.data === negocioPadraoId()) return

  await comoOperacaoGeral(async () => {
    const [atual] = await db.select({ ativo: negocios.ativo }).from(negocios).where(eq(negocios.id, id.data)).limit(1)
    if (!atual) return
    await db
      .update(negocios)
      .set({ ativo: !atual.ativo, desligadoEm: atual.ativo ? new Date() : null })
      .where(eq(negocios.id, id.data))
  })
  esquecerEnderecos()
  revalidatePath('/admin/negocios')
}

/** Abre outro negócio no painel, entre os que a pessoa pode abrir. */
export async function abrirNoPainel(formData: FormData): Promise<void> {
  const id = String(formData.get('negocio_id') ?? '')
  const acesso = await acessoDaSessao()
  if (!acesso.negocios.some((n) => n.id === id)) redirect('/admin')

  ;(await cookies()).set(COOKIE_PAINEL, id, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/admin',
    maxAge: 60 * 60 * 24 * 365,
  })
  revalidatePath('/admin', 'layout')
  redirect('/admin')
}
