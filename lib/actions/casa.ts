'use server'

// Salva as informações da Casa (tela /admin/negocio) e testa o e-mail de contato.

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { db } from '@/lib/db'
import { configuracoesCasa } from '@/lib/db/schema'
import { negocioDaConsulta } from '@/lib/negocio/contexto'
import { getAdminUser, verificarAdmin } from '@/lib/auth/admin'
import { mensagemErro } from '@/lib/db/errors'
import { emailConfigurado, enviarEmail } from '@/lib/email/cliente'
import { emailTesteContato } from '@/lib/email/templates'
import { emailDeContato, getInfoCasa } from '@/lib/queries/casa'
import { LIMITES, consumirLimite } from '@/lib/rate-limit'
import { numeroParaWhatsApp } from '@/lib/whatsapp/cliente'
import { normalizarTelefone } from '@/lib/utils/phone'
import { MODALIDADES, linkSalaValido, type Modalidade } from '@/lib/agendamento/sala'

export type EstadoFormCasa = { erro?: string; campo?: string; ok?: boolean } | null

// Texto opcional: vazio vira null
const texto = (max: number, rotulo: string) =>
  z
    .string()
    .trim()
    .max(max, `${rotulo}: no máximo ${max} caracteres`)
    .transform((v) => v || null)

const schemaCasa = z.object({
  endereco: texto(300, 'Endereço'),
  link_mapa: texto(500, 'Link do mapa').refine(
    (v) => v === null || /^https:\/\/\S+$/.test(v),
    'Link do mapa: cole o endereço completo, começando com https://'
  ),
  email_contato: texto(254, 'E-mail').refine(
    (v) => v === null || z.email().safeParse(v).success,
    'E-mail de contato inválido'
  ),
  telefone_contato: texto(30, 'Telefone'),
  orientacoes: texto(2000, 'Orientações'),
  politica_cancelamento: texto(1000, 'Política de cancelamento'),
  responsavel_dados: texto(200, 'Responsável pelos dados'),
  email_repasse: texto(254, 'E-mail para repasse').refine(
    (v) => v === null || z.email().safeParse(v).success,
    'E-mail para repasse inválido'
  ),
  whatsapp_avisos: z.string().transform((v) => v === 'sim'),
  whatsapp_dono: texto(30, 'Celular').refine(
    (v) => v === null || numeroParaWhatsApp(v) !== null,
    'Celular do WhatsApp: informe DDD e número, ex.: (11) 99999-9999'
  ),
  // Formulário antigo (sem o campo) segue presencial
  modalidade: z
    .string()
    .transform((v) => v || 'presencial')
    .refine((v): v is Modalidade => (MODALIDADES as readonly string[]).includes(v), 'Escolha como você atende'),
  link_sala: texto(500, 'Link da sala').refine(
    (v) => v === null || linkSalaValido(v),
    'Link da sala: cole o endereço completo, começando com https://'
  ),
  agenda_detalhada: z.string().transform((v) => v === 'sim'),
})

export async function salvarInfoCasa(_estado: EstadoFormCasa, formData: FormData): Promise<EstadoFormCasa> {
  const erroAuth = await verificarAdmin()
  if (erroAuth) return { erro: erroAuth }

  const campos = Object.keys(schemaCasa.shape)
  const dados = Object.fromEntries(campos.map((c) => [c, String(formData.get(c) ?? '')]))
  const resultado = schemaCasa.safeParse(dados)
  if (!resultado.success) {
    const primeiro = resultado.error.issues[0]
    return { erro: primeiro.message, campo: String(primeiro.path[0]) }
  }

  const v = resultado.data
  const valores = {
    endereco: v.endereco,
    linkMapa: v.link_mapa,
    emailContato: v.email_contato?.toLowerCase() ?? null,
    telefoneContato: v.telefone_contato,
    orientacoes: v.orientacoes,
    politicaCancelamento: v.politica_cancelamento,
    responsavelDados: v.responsavel_dados,
    emailRepasse: v.email_repasse?.toLowerCase() ?? null,
    whatsappAvisos: v.whatsapp_avisos,
    whatsappDono: v.whatsapp_dono ? normalizarTelefone(v.whatsapp_dono) : null,
    modalidade: v.modalidade as Modalidade,
    linkSala: v.link_sala,
    agendaDetalhada: v.agenda_detalhada,
    atualizadoEm: new Date(),
  }

  try {
    await db
      .insert(configuracoesCasa)
      .values({ negocioId: negocioDaConsulta(), ...valores })
      .onConflictDoUpdate({ target: configuracoesCasa.negocioId, set: valores })
  } catch (erro) {
    return { erro: mensagemErro(erro) }
  }

  // O layout do painel mostra o aviso de Privacidade incompleta: atualiza todas as telas
  revalidatePath('/admin', 'layout')
  return { ok: true }
}

// ─── E-mail de teste ──────────────────────────────────────────

export type EstadoTesteEmail = { erro?: string; ok?: boolean; para?: string } | null

// Arquivo 'use server' só pode exportar funções assíncronas: a mensagem fica interna.
const MENSAGEM_LIMITE_TESTE = `Já foram enviados ${LIMITES.testeEmailContato.max} e-mails de teste na última hora. Aguarde um pouco e tente novamente.`

/**
 * Manda uma mensagem curta para o e-mail de contato (o mesmo que aparece na
 * página de Privacidade), para conferir se ele recebe. Envia na hora, sem fila:
 * quem clicou quer saber se deu certo.
 */
export async function enviarEmailTesteContato(_estado: EstadoTesteEmail): Promise<EstadoTesteEmail> {
  const admin = await getAdminUser()
  if (!admin) return { erro: 'Não autorizado.' }

  const para = emailDeContato(await getInfoCasa())
  if (!para) return { erro: 'Nenhum e-mail de contato cadastrado. Preencha o campo acima e salve antes de testar.' }

  if (!emailConfigurado()) {
    return { erro: 'O envio de e-mails não está configurado no servidor. Peça ajuda a quem cuida do site.' }
  }

  if (!consumirLimite('teste-email-contato', LIMITES.testeEmailContato)) {
    return { erro: MENSAGEM_LIMITE_TESTE }
  }

  try {
    const resultado = await enviarEmail([para], emailTesteContato({ enviadoPor: admin.email, casa: await getInfoCasa() }))
    if (!resultado.sucesso) {
      console.error('[E-mail] Teste do e-mail de contato recusado:', resultado.erro)
      return { erro: `O envio falhou: ${resultado.erro ?? 'erro desconhecido'}. Confira o endereço e tente de novo.` }
    }
  } catch (erro) {
    console.error('[E-mail] Falha no teste do e-mail de contato:', mensagemErro(erro))
    return { erro: 'Não foi possível enviar agora (o serviço de e-mail não respondeu). Tente de novo em alguns minutos.' }
  }

  return { ok: true, para }
}
