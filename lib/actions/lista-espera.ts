'use server'

// Lista de espera da Calmarca (página /calmarca). Até o lançamento pago, novos
// negócios entram só por convite: quem se inscreve aqui fica guardado para o
// convite e a plataforma recebe um aviso por e-mail.

import { after } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { z } from 'zod'
import { db } from '@/lib/db'
import { listaEspera } from '@/lib/db/schema'
import { mensagemErro } from '@/lib/db/errors'
import { enviarEmail, emailConfigurado } from '@/lib/email/cliente'
import { destinatariosDaPlataforma } from '@/lib/erros/aviso'
import { escapeHtml } from '@/lib/email/templates'
import { comoOperacaoGeral } from '@/lib/negocio/contexto'
import { LIMITES, MENSAGEM_LIMITE, consumirLimite, ipDaRequisicao } from '@/lib/rate-limit'

const opcional = (max: number) =>
  z
    .string()
    .trim()
    .max(max, 'Texto muito longo')
    .transform((v) => (v === '' ? null : v))

const schemaListaEspera = z.object({
  nome: z.string().trim().min(2, 'Informe seu nome').max(120, 'Nome muito longo'),
  email: z.string().trim().min(1, 'Informe seu e-mail').email('E-mail inválido').max(200).toLowerCase(),
  whatsapp: opcional(30).refine((v) => v === null || v.replace(/\D/g, '').length >= 10, 'WhatsApp incompleto (com DDD)'),
  atividade: z.string().trim().min(2, 'Conte o que você faz').max(120, 'Texto muito longo'),
  cidade: opcional(80),
  formato: z.enum(['sozinho', 'espaco'], { error: 'Escolha se atende sozinho ou num espaço' }),
  consentimento: z.literal('sim', { error: 'Marque a autorização para entrarmos em contato' }),
  /** Caixa opcional: novidades da Calmarca por e-mail (LGPD: consentimento à parte, nunca obrigatório) */
  novidades: z.string().transform((v) => v === 'sim'),
})

/** O que a pessoa digitou volta junto com o erro, para o formulário não chegar vazio. */
export type ValoresListaEspera = Partial<
  Record<'nome' | 'email' | 'whatsapp' | 'atividade' | 'cidade' | 'formato' | 'consentimento' | 'novidades', string>
>

export type EstadoListaEspera = { erro: string; valores: ValoresListaEspera; recarregar?: boolean } | { ok: true; nome: string } | null

function texto(formData: FormData, campo: string): string {
  const v = formData.get(campo)
  return typeof v === 'string' ? v : ''
}

export async function entrarNaListaDeEspera(
  _estado: EstadoListaEspera,
  formData: FormData
): Promise<EstadoListaEspera> {
  // Campo escondido: só robôs preenchem. Resposta de sucesso, sem gravar nada.
  if (texto(formData, 'site')) return { ok: true, nome: '' }

  const valores: ValoresListaEspera = {
    nome: texto(formData, 'nome'),
    email: texto(formData, 'email'),
    whatsapp: texto(formData, 'whatsapp'),
    atividade: texto(formData, 'atividade'),
    cidade: texto(formData, 'cidade'),
    formato: texto(formData, 'formato'),
    consentimento: texto(formData, 'consentimento'),
    novidades: texto(formData, 'novidades'),
  }
  const resultado = schemaListaEspera.safeParse(valores)
  if (!resultado.success) return { erro: resultado.error.issues[0].message, valores }

  if (!consumirLimite(`lista-espera-ip:${await ipDaRequisicao()}`, LIMITES.listaEsperaPorIp)) {
    return { erro: MENSAGEM_LIMITE, valores }
  }

  const { consentimento: _consentimento, novidades, ...dados } = resultado.data
  const autorizacao = novidades ? { aceitaNovidades: true, novidadesAutorizadasEm: new Date() } : {}
  let novo: boolean
  try {
    // A lista é da plataforma, não de um negócio: grava sem a barreira por negócio
    novo = await comoOperacaoGeral(async () => {
      const linhas = await db
        .insert(listaEspera)
        .values({ ...dados, ...autorizacao })
        .onConflictDoNothing()
        .returning({ id: listaEspera.id })
      // Já estava na lista e agora marcou as novidades: guarda a autorização.
      // Desmarcar não apaga uma autorização dada antes. Para sair, a pessoa usa o link de
      // descadastro que o Resend põe no rodapé de cada campanha (Broadcasts).
      if (linhas.length === 0 && novidades) {
        await db
          .update(listaEspera)
          .set(autorizacao)
          .where(and(eq(listaEspera.email, dados.email), eq(listaEspera.aceitaNovidades, false)))
      }
      return linhas.length > 0
    })
  } catch (erro) {
    console.error('[Lista de espera] Falha ao gravar:', mensagemErro(erro))
    return { erro: 'Não conseguimos registrar agora. Tente de novo em alguns minutos.', valores }
  }

  // Mesmo e-mail de novo: a resposta é igual e não dispara outro aviso
  if (novo) after(() => avisarPlataforma({ ...dados, novidades }))
  return { ok: true, nome: dados.nome.split(/\s+/)[0] }
}

async function avisarPlataforma(dados: Omit<z.infer<typeof schemaListaEspera>, 'consentimento'>) {
  const para = destinatariosDaPlataforma()
  if (para.length === 0 || !emailConfigurado()) return
  const linhas: [string, string | null][] = [
    ['Nome', dados.nome],
    ['E-mail', dados.email],
    ['WhatsApp', dados.whatsapp],
    ['O que faz', dados.atividade],
    ['Cidade', dados.cidade],
    ['Formato', dados.formato === 'espaco' ? 'Espaço com mais de uma pessoa' : 'Atende sozinho(a)'],
    ['Novidades por e-mail', dados.novidades ? 'Autorizou' : 'Não autorizou'],
  ]
  const preenchidas = linhas.filter((l): l is [string, string] => Boolean(l[1]))
  try {
    await enviarEmail(
      para,
      {
        assunto: `Calmarca: ${dados.nome} entrou na lista de espera`,
        texto: [
          'Nova inscrição na lista de espera da Calmarca:',
          '',
          ...preenchidas.map(([r, v]) => `${r}: ${v}`),
          '',
          'A lista completa fica no painel, em Negócios.',
        ].join('\n'),
        html: `<p>Nova inscrição na lista de espera da Calmarca:</p><table>${preenchidas
          .map(([r, v]) => `<tr><td style="padding:2px 12px 2px 0;color:#6b7280">${escapeHtml(r)}</td><td><strong>${escapeHtml(v)}</strong></td></tr>`)
          .join('')}</table><p>A lista completa fica no painel, em Negócios.</p>`,
        remetenteNome: 'Calmarca',
      },
      { responderPara: dados.email }
    )
  } catch (erro) {
    console.error('[Lista de espera] Falha ao avisar a plataforma:', mensagemErro(erro))
  }
}
