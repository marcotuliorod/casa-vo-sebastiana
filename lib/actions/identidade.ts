'use server'

// Identidade do negócio aberto no painel (tela /admin/negocio): nome, textos, termos
// e logo. Cada dono só altera o próprio negócio: o id vem de negocioAtual(), que no
// painel é o negócio conferido contra o acesso de quem entrou (lib/negocio/painel.ts).

import { revalidatePath } from 'next/cache'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { negocios } from '@/lib/db/schema'
import { verificarAdmin } from '@/lib/auth/admin'
import { mensagemErro } from '@/lib/db/errors'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'
import { negocioAtual } from '@/lib/negocio/atual'
import { CONTRASTE_MINIMO, contrasteComBranco, normalizarCor } from '@/lib/negocio/cores'

export type EstadoFormIdentidade = { erro?: string; campo?: string; ok?: boolean } | null

const texto = (max: number, rotulo: string) =>
  z
    .string()
    .trim()
    .max(max, `${rotulo}: no máximo ${max} caracteres`)
    .transform((v) => v || null)

// Termos entram no meio das frases ("o médium", "os clientes"): sempre em minúsculas
const termo = (rotulo: string) =>
  texto(40, rotulo).transform((v) => v?.toLocaleLowerCase('pt-BR') ?? null)

const schemaIdentidade = z.object({
  nome: z.string().trim().min(2, 'Nome: pelo menos 2 letras').max(120, 'Nome: no máximo 120 caracteres'),
  apelido: texto(60, 'Forma curta'),
  genero: z.enum(['f', 'm', 'n'], 'Escolha como o nome entra nas frases'),
  descricao: texto(300, 'Apresentação'),
  segmento: texto(60, 'Segmento'),
  titulo_site: texto(120, 'Título da aba'),
  servico_sensivel: texto(150, 'Dado sensível'),
  despedida: texto(150, 'Despedida'),
  despedida_profissional: texto(150, 'Despedida aos profissionais'),
  termo_profissional: termo('Quem atende (um)'),
  termo_profissionais: termo('Quem atende (vários)'),
  termo_cliente: termo('Quem é atendido (um)'),
  termo_clientes: termo('Quem é atendido (vários)'),
  // Vazio = a cor da Calmarca. O texto branco dos botões precisa continuar legível.
  cor_principal: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (!v) return null
      const cor = normalizarCor(v)
      if (!cor) {
        ctx.addIssue({ code: 'custom', message: 'Cor principal: use o formato #2D69AA' })
        return z.NEVER
      }
      if (contrasteComBranco(cor) < CONTRASTE_MINIMO) {
        ctx.addIssue({
          code: 'custom',
          message: 'Cor principal: muito clara, o texto branco dos botões fica ilegível. Escolha um tom mais escuro.',
        })
        return z.NEVER
      }
      return cor
    }),
})

function atualizarTelas() {
  // Nome, logo e termos aparecem em todas as páginas, públicas e do painel
  revalidatePath('/', 'layout')
}

export async function salvarIdentidade(
  _estado: EstadoFormIdentidade,
  formData: FormData
): Promise<EstadoFormIdentidade> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const campos = Object.keys(schemaIdentidade.shape)
  const resultado = schemaIdentidade.safeParse(
    Object.fromEntries(campos.map((c) => [c, String(formData.get(c) ?? '')]))
  )
  if (!resultado.success) {
    const primeiro = resultado.error.issues[0]
    return { erro: primeiro.message, campo: String(primeiro.path[0]) }
  }
  const v = resultado.data

  try {
    const negocioId = await negocioAtual()
    await comoOperacaoGeral(() =>
      db
        .update(negocios)
        .set({
          nome: v.nome,
          apelido: v.apelido,
          genero: v.genero,
          descricao: v.descricao,
          segmento: v.segmento,
          tituloSite: v.titulo_site,
          servicoSensivel: v.servico_sensivel,
          despedida: v.despedida,
          despedidaProfissional: v.despedida_profissional,
          termoProfissional: v.termo_profissional,
          termoProfissionais: v.termo_profissionais,
          termoCliente: v.termo_cliente,
          termoClientes: v.termo_clientes,
          corPrincipal: v.cor_principal,
        })
        .where(eq(negocios.id, negocioId))
    )
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  atualizarTelas()
  return { ok: true }
}

// ─── Logo ─────────────────────────────────────────────────────

export type EstadoFormLogo = { erro?: string; ok?: boolean } | null

const LOGO_MAX_BYTES = 300 * 1024

/** Tipo da imagem pelos primeiros bytes (não confia no nome nem no tipo informado). */
function tipoDaImagem(bytes: Uint8Array): string | null {
  if (bytes.length > 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) {
    return 'image/png'
  }
  if (bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (
    bytes.length > 12 &&
    String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' &&
    String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  ) {
    return 'image/webp'
  }
  return null
}

/** Lê e confere o arquivo do formulário; devolve o erro para mostrar ou os bytes e o tipo. */
async function lerImagem(
  formData: FormData,
  campo: string,
  maxBytes: number
): Promise<{ erro: string } | { bytes: Uint8Array; tipo: string }> {
  const arquivo = formData.get(campo)
  if (!(arquivo instanceof File) || arquivo.size === 0) return { erro: 'Escolha uma imagem.' }
  if (arquivo.size > maxBytes) {
    return {
      erro: `A imagem passa de ${Math.round(maxBytes / 1024)} KB. Diminua o tamanho (por exemplo, 600 pixels de largura) e tente de novo.`,
    }
  }
  const bytes = new Uint8Array(await arquivo.arrayBuffer())
  const tipo = tipoDaImagem(bytes)
  if (!tipo) return { erro: 'Use uma imagem PNG, JPG ou WebP.' }
  return { bytes, tipo }
}

/** Grava a imagem do negócio aberto no painel; `colunas` recebe o endereço novo, o conteúdo e o tipo. */
async function gravarImagem(
  formData: FormData,
  campo: string,
  maxBytes: number,
  colunas: (endereco: (base: string) => string, base64: string, tipo: string) => Partial<typeof negocios.$inferInsert>
): Promise<EstadoFormLogo> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const lida = await lerImagem(formData, campo, maxBytes)
  if ('erro' in lida) return { erro: lida.erro }

  try {
    const negocioId = await negocioAtual()
    const versao = Date.now()
    const endereco = (base: string) => `/api/${base}/${negocioId}?v=${versao}`
    await comoOperacaoGeral(() =>
      db
        .update(negocios)
        .set(colunas(endereco, Buffer.from(lida.bytes).toString('base64'), lida.tipo))
        .where(eq(negocios.id, negocioId))
    )
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  atualizarTelas()
  return { ok: true }
}

async function limparColunas(colunas: Partial<typeof negocios.$inferInsert>): Promise<void> {
  if (await verificarAdmin()) return
  const negocioId = await negocioAtual()
  await comoOperacaoGeral(() => db.update(negocios).set(colunas).where(eq(negocios.id, negocioId)))
  atualizarTelas()
}

export async function enviarLogo(_estado: EstadoFormLogo, formData: FormData): Promise<EstadoFormLogo> {
  return gravarImagem(formData, 'logo', LOGO_MAX_BYTES, (endereco, base64, tipo) => ({
    logoImagem: base64,
    logoTipo: tipo,
    logoHorizontal: endereco('logo'),
    logoVertical: endereco('logo'),
  }))
}

/** Tira o logo: as páginas passam a mostrar o nome do negócio em texto. */
export async function removerLogo(): Promise<void> {
  await limparColunas({ logoImagem: null, logoTipo: null, logoHorizontal: null, logoVertical: null })
}

/** Ícone da aba e do celular. Quadrado, de preferência 512 x 512 pixels. */
export async function enviarIcone(_estado: EstadoFormLogo, formData: FormData): Promise<EstadoFormLogo> {
  return gravarImagem(formData, 'icone', LOGO_MAX_BYTES, (endereco, base64, tipo) => ({
    iconeImagem: base64,
    iconeTipo: tipo,
    icone: endereco('icone'),
  }))
}

/** Tira o ícone próprio: volta a sair do logo (ou o da Calmarca, sem logo). */
export async function removerIcone(): Promise<void> {
  await limparColunas({ iconeImagem: null, iconeTipo: null, icone: null })
}

const COMPARTILHAR_MAX_BYTES = 600 * 1024

/** Imagem de compartilhamento (WhatsApp, redes): 1200 x 630 pixels. */
export async function enviarImagemCompartilhar(_estado: EstadoFormLogo, formData: FormData): Promise<EstadoFormLogo> {
  return gravarImagem(formData, 'compartilhar', COMPARTILHAR_MAX_BYTES, (endereco, base64, tipo) => ({
    compartilharImagem: base64,
    compartilharTipo: tipo,
    imagemCompartilhar: endereco('compartilhar'),
    imagemCompartilharAlt: null,
  }))
}

/** Tira a imagem enviada: volta a imagem gerada com logo e nome. */
export async function removerImagemCompartilhar(): Promise<void> {
  await limparColunas({
    compartilharImagem: null,
    compartilharTipo: null,
    imagemCompartilhar: null,
    imagemCompartilharAlt: null,
  })
}
