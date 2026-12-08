// Informações da Casa (endereço, contato, orientações), editadas em /admin/negocio.
// Campos vazios ficam null; quem exibe esconde o bloco correspondente.

import { cache } from 'react'
import { eq } from 'drizzle-orm'
import { db } from '@/lib/db'
import { configuracoesCasa } from '@/lib/db/schema'
import { negocioAtual } from '@/lib/negocio/atual'
import { negocioPadraoId } from '@/lib/negocio/contexto'
import { identidadeDoNegocio } from '@/lib/negocio/identidade-servidor'
import { IDENTIDADE_NEUTRA, type Identidade } from '@/lib/negocio/identidade'
import { modalidadeValida, type Modalidade } from '@/lib/agendamento/sala'

export interface InfoCasa {
  endereco: string | null
  linkMapa: string | null
  emailContato: string | null
  telefoneContato: string | null
  orientacoes: string | null
  politicaCancelamento: string | null
  responsavelDados: string | null
  /** Só para o painel e o repasse: nunca aparece no site. */
  emailRepasse: string | null
  /** Avisos de agendamento pelo WhatsApp ligados pelo negócio (lib/whatsapp). */
  whatsappAvisos: boolean
  /** Celular do negócio que recebe os avisos pelo WhatsApp. Não aparece no site. */
  whatsappDono: string | null
  /** Atendimento presencial, online ou os dois (lib/agendamento/sala.ts). */
  modalidade: Modalidade
  /** Link fixo da sala online do negócio; cada profissional pode ter o seu. */
  linkSala: string | null
  /** Links de assinatura da agenda com nome completo, telefone e observações (padrão: discreto). */
  agendaDetalhada: boolean
  /** Nome, artigo, logo e textos do negócio (lib/negocio/identidade). */
  identidade: Identidade
  /** É o negócio padrão do servidor (a Casa): os e-mails saem do endereço dele, e não do da Calmarca. */
  negocioPadrao?: boolean
}

export const INFO_CASA_VAZIA: InfoCasa = {
  endereco: null,
  linkMapa: null,
  emailContato: null,
  telefoneContato: null,
  orientacoes: null,
  politicaCancelamento: null,
  responsavelDados: null,
  emailRepasse: null,
  whatsappAvisos: false,
  whatsappDono: null,
  modalidade: 'presencial',
  linkSala: null,
  agendaDetalhada: false,
  identidade: IDENTIDADE_NEUTRA,
}

/**
 * Informações do negócio atual. Uma consulta por requisição e por negócio; se o
 * banco falhar, segue sem as informações (o site não cai).
 */
export async function getInfoCasa(): Promise<InfoCasa> {
  const negocioId = await negocioAtual()
  const [info, identidade] = await Promise.all([infoDoNegocio(negocioId), identidadeDoNegocio(negocioId)])
  return { ...info, identidade, negocioPadrao: negocioId === negocioPadraoId() }
}

const infoDoNegocio = cache(async (negocioId: string): Promise<Omit<InfoCasa, 'identidade'>> => {
  try {
    const [linha] = await db
      .select()
      .from(configuracoesCasa)
      .where(eq(configuracoesCasa.negocioId, negocioId))
      .limit(1)
    if (!linha) return INFO_CASA_VAZIA
    return {
      endereco: linha.endereco,
      linkMapa: linha.linkMapa,
      emailContato: linha.emailContato,
      telefoneContato: linha.telefoneContato,
      orientacoes: linha.orientacoes,
      politicaCancelamento: linha.politicaCancelamento,
      responsavelDados: linha.responsavelDados,
      emailRepasse: linha.emailRepasse,
      whatsappAvisos: linha.whatsappAvisos,
      whatsappDono: linha.whatsappDono,
      modalidade: modalidadeValida(linha.modalidade),
      linkSala: linha.linkSala,
      agendaDetalhada: linha.agendaDetalhada,
    }
  } catch (erro) {
    console.error('[Casa] Falha ao ler as informações da Casa:', erro instanceof Error ? erro.message : erro)
    return INFO_CASA_VAZIA
  }
})

/**
 * E-mail de contato público: o da tela do negócio ou, só no negócio padrão (a Casa), o
 * EMAIL_REPLY_TO do servidor. Os outros negócios nunca mostram o endereço da Casa.
 */
export function emailDeContato(info: InfoCasa): string | null {
  if (info.emailContato) return info.emailContato
  if (!info.negocioPadrao) return null
  const valor = process.env.EMAIL_REPLY_TO?.trim()
  if (!valor) return null
  return valor.match(/<([^>]+)>/)?.[1] ?? valor
}

/**
 * Link do WhatsApp (wa.me) para o telefone de contato, se for celular brasileiro, com ou
 * sem +55: DDD + 9 dígitos começando com 9, ou o formato antigo de 8 dígitos começando
 * com 6 a 9 (o WhatsApp ainda mostra muitos números assim). Fixo ou formato estranho: null.
 */
export function linkWhatsApp(telefone: string | null): string | null {
  if (!telefone) return null
  let digitos = telefone.replace(/\D/g, '')
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) digitos = digitos.slice(2)
  const celular = digitos.length === 11 ? digitos[2] === '9' : digitos.length === 10 && /[6-9]/.test(digitos[2])
  return celular ? `https://wa.me/55${digitos}` : null
}
