// Página de apresentação da Calmarca, o sistema de agendamento para terapeutas e
// espaços de bem-estar. Fica fora do endereço de qualquer negócio ("calmarca" é
// reservado em lib/negocio/rotas.ts) e não usa a identidade do negócio aberto.
// Até o lançamento pago (março de 2027) a entrada é por convite: o chamado é a
// lista de espera, não um cadastro.

import type { Metadata } from 'next'
import {
  BellRing,
  CalendarClock,
  Check,
  CalendarRange,
  Clock,
  Link2,
  MailCheck,
  MessageSquareOff,
  Palette,
  Repeat,
  ShieldCheck,
  Ticket,
  Unlock,
  UserCheck,
  Users,
  Video,
} from 'lucide-react'
import { MarcaCalmarca as Marca } from '@/components/shared/MarcaCalmarca'
import {
  ICONES_CALMARCA,
  IMAGEM_COMPARTILHAR_CALMARCA,
  INSTAGRAM_CALMARCA,
  TELEFONE_CALMARCA,
  WHATSAPP_CALMARCA,
} from '@/lib/negocio/calmarca'
import { EMAIL_CALMARCA } from '@/lib/termos/versao'
import { dominiosConfigurados, urlDaCalmarca } from '@/lib/negocio/dominios'
import { LIMITES, PLANOS, PROFISSIONAL_EXTRA_CENTAVOS, reais } from '@/lib/cobranca/planos'
import { FormListaEspera } from './FormListaEspera'

const TITULO = 'Calmarca · Agenda online para quem cuida'
const DESCRICAO =
  'Agenda online para terapeutas e espaços de bem-estar. Seus clientes pedem o horário num link com o seu nome, você confirma, e eles recebem a confirmação e o lembrete por e-mail.'

const METADADOS: Metadata = {
  title: { absolute: TITULO },
  description: DESCRICAO,
  applicationName: 'Calmarca',
  icons: ICONES_CALMARCA,
  openGraph: {
    title: TITULO,
    description: DESCRICAO,
    type: 'website',
    locale: 'pt_BR',
    siteName: 'Calmarca',
    images: [IMAGEM_COMPARTILHAR_CALMARCA],
  },
  twitter: {
    card: 'summary_large_image',
    title: TITULO,
    description: DESCRICAO,
    images: [IMAGEM_COMPARTILHAR_CALMARCA.url],
  },
}

// Endereço da Calmarca lido a cada visita (o .env do servidor não entra no build)
export function generateMetadata(): Metadata {
  // Com dois endereços (lib/negocio/dominios.ts) esta página é a raiz de calmarca.com
  const endereco = dominiosConfigurados() ? '/' : '/calmarca'
  return {
    ...METADADOS,
    metadataBase: new URL(urlDaCalmarca()),
    alternates: { canonical: endereco },
    openGraph: { ...METADADOS.openGraph, url: endereco },
  }
}

const PUBLICO = [
  'Psicólogas e psicólogos',
  'Terapeutas holísticos',
  'Massoterapeutas',
  'Reiki e terapias integrativas',
  'Professores de yoga e meditação',
  'Espaços terapêuticos com equipe',
]

const PASSOS = [
  {
    titulo: 'Monte sua agenda',
    texto: 'Diga os dias e horários em que atende e marque as datas de folga.',
  },
  {
    titulo: 'Compartilhe seu link',
    texto: 'Mande pelo WhatsApp, coloque na bio do Instagram ou no cartão. A página tem o seu nome e o seu logo.',
  },
  {
    titulo: 'Receba os pedidos e confirme',
    texto: 'O cliente escolhe o horário e faz o pedido. Você confirma com um toque, e ele recebe a confirmação por e-mail e um lembrete na véspera.',
  },
]

const RECURSOS = [
  {
    icone: Link2,
    titulo: 'Seu link de agendamento',
    texto: 'Uma página com o nome do seu consultório ou espaço, aberta 24 horas, sem o cliente precisar criar conta.',
  },
  {
    icone: Clock,
    titulo: 'Horários do seu jeito',
    texto: 'Horários de cada dia por faixa, como das 9h às 12h e das 14h às 18h, e bloqueio de datas para férias, feriados e imprevistos.',
  },
  {
    icone: MailCheck,
    titulo: 'Você aprova cada horário',
    texto: 'Quando alguém pede um horário, você recebe um aviso. Você confirma com um toque no painel, e o cliente recebe na hora um e-mail com data, horário e endereço.',
  },
  {
    icone: BellRing,
    titulo: 'Lembrete antes da sessão',
    texto: 'Na véspera, o cliente recebe um lembrete por e-mail, o que reduz as faltas. Se não puder ir, remarca ou cancela pelo próprio link.',
  },
  {
    icone: Video,
    titulo: 'Presencial ou online',
    texto: 'Atende por vídeo? Cadastre o link da sua sala no Google Meet ou no Zoom. Ele chega ao cliente com a confirmação e no lembrete. Se atende dos dois jeitos, o cliente escolhe ao agendar.',
  },
  {
    icone: CalendarClock,
    titulo: 'Na agenda que você já usa',
    texto: 'Assine sua agenda no Google ou no celular, e os atendimentos aparecem lá sozinhos. Cada profissional tem o próprio link, discreto por padrão.',
  },
  {
    icone: CalendarRange,
    titulo: 'Grupos e vivências',
    texto: 'Rodas, workshops e práticas em grupo com número de vagas e inscrição pela mesma página.',
  },
  {
    icone: Users,
    titulo: 'Várias pessoas atendendo',
    texto: 'Cadastre quem atende no espaço. Cada profissional acompanha os próprios atendimentos, e você vê tudo num só painel.',
  },
  {
    icone: Palette,
    titulo: 'Com a sua cara',
    texto: 'Logo, descrição e até as palavras: paciente, cliente ou consulente, você escolhe como chamar.',
  },
  {
    icone: ShieldCheck,
    titulo: 'Privacidade levada a sério',
    texto: 'Cada negócio só enxerga os próprios dados, com proteção no próprio banco. Seus clientes veem os próprios dados e pedem correção ou exclusão pelo site, como manda a LGPD.',
  },
]

// Diferenciais aprovados no estudo de benchmark (09/12/2026): comparar por categoria, sem citar marcas
const DIFERENCIAIS = [
  {
    icone: Unlock,
    titulo: 'Sem fidelidade',
    texto:
      'Há plataformas que prendem você num contrato de 12 meses. Aqui a assinatura é mensal, e você cancela quando quiser, sem multa.',
  },
  {
    icone: MessageSquareOff,
    titulo: 'Sem taxa por mensagem',
    texto:
      'Há agendas que cobram à parte por lembrete enviado. Na Calmarca, a confirmação e o lembrete por e-mail já estão no preço.',
  },
  {
    icone: Link2,
    titulo: 'Seu endereço, só seu',
    texto:
      'Em calmarca.com/seu-nome, o cliente vê só você ou o seu espaço, sem profissionais de fora disputando a atenção na mesma página.',
  },
]

const GRUPOS = [
  { icone: Users, texto: 'Rodas, vivências, workshops e aulas em grupo' },
  {
    icone: Repeat,
    texto: 'Datas únicas ou que se repetem toda semana, a cada quinze dias ou todo mês',
  },
  {
    icone: Ticket,
    texto: 'Número de vagas por data: quando acabam, a inscrição se encerra',
  },
  {
    icone: UserCheck,
    texto: 'Inscrição pela mesma página da sua agenda, sem o cliente precisar criar conta',
  },
]

// Plano Grátis e teste do Espaço (estudo aprovado em 09/12/2026; no ar em 01/03/2027)
const GRATIS_AGENDAMENTOS_MES = 40
const TESTE_ESPACO_DIAS = 14

const PERGUNTAS = [
  {
    p: 'Quando posso começar a usar?',
    r: 'O lançamento é em março de 2027. Até lá estamos abrindo aos poucos, por convite, para quem está na lista de espera. Quem entra agora ajuda a decidir os próximos passos.',
  },
  {
    p: 'Meus clientes precisam baixar aplicativo ou criar conta?',
    r: 'Não. Eles abrem o seu link, escolhem o horário e informam nome, e-mail e telefone. Funciona no celular e no computador.',
  },
  {
    p: 'Funciona com o Google Agenda, o Google Meet e o Zoom?',
    r: 'Sim. Os atendimentos aparecem no seu Google Agenda ou na agenda do celular por um link de assinatura, e o link fixo da sua sala no Meet ou no Zoom vai para o cliente junto com a confirmação. A ligação direta com a conta do Google, com o link do Meet criado automaticamente, está nos próximos passos.',
  },
  {
    p: 'Preciso instalar alguma coisa?',
    r: 'Não. Você entra no painel pelo navegador, com um link de acesso enviado ao seu e-mail, sem senha para lembrar.',
  },
  {
    p: 'Tem plano grátis?',
    r: `Sim. O plano Grátis não tem prazo para acabar e inclui até ${GRATIS_AGENDAMENTOS_MES} agendamentos confirmados por mês, com 1 profissional. Se o seu espaço tem mais gente atendendo, teste o plano Espaço por ${TESTE_ESPACO_DIAS} dias, sem cartão. No fim do teste, você assina ou volta para o Grátis, e nada é apagado.`,
  },
  {
    p: 'Como funciona o pagamento?',
    r: 'Nos planos pagos, a assinatura é mensal, por Pix, cartão ou boleto, sem fidelidade e sem multa. Você pode cancelar quando quiser.',
  },
  {
    p: 'E se eu precisar de ajuda?',
    r: 'Use "Relatar problema", no painel ou no fim desta página, ou escreva para o nosso e-mail. Respondemos em até 2 dias úteis.',
  },
  {
    p: 'E o WhatsApp?',
    r: 'Hoje as confirmações e os lembretes vão por e-mail. Os avisos por WhatsApp estão nos próximos passos.',
  },
]

export default function CalmarcaPage() {
  const solo = PLANOS.solo
  const espaco = PLANOS.espaco

  return (
    <div className="min-h-screen bg-[#F7F4EE] text-[#1E3833]">
      {/* Topo */}
      <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-5 sm:px-6">
        <Marca className="text-2xl text-[#1E3833]" />
        <a
          href="#lista"
          className="rounded-full border border-[#2F5D55] px-4 py-2 text-sm font-semibold text-[#2F5D55] transition-colors hover:bg-[#2F5D55] hover:text-white"
        >
          Lista de espera
        </a>
      </header>

      <main>
        {/* Abertura */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-16 pt-8 sm:px-6 lg:grid-cols-[1.1fr_1fr] lg:pb-24 lg:pt-14">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#3F6B60]">
              Para terapeutas e espaços de bem‑estar
            </p>
            <h1 className="mt-4 font-serif text-4xl leading-[1.1] text-[#1E3833] sm:text-5xl lg:text-6xl">
              Agenda online para quem cuida
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-[#4A6660]">
              Seus clientes escolhem o horário e fazem o pedido num link com o seu nome. Você confirma com um toque, e
              eles recebem a confirmação e o lembrete por e-mail. Sem trocar dez mensagens para achar um horário.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a
                href="#lista"
                className="inline-flex items-center justify-center rounded-xl bg-[#2F5D55] px-6 py-3.5 font-semibold text-white shadow-sm transition-colors hover:bg-[#244A43]"
              >
                Quero meu convite
              </a>
              <a
                href="#como-funciona"
                className="inline-flex items-center justify-center rounded-xl px-6 py-3.5 font-semibold text-[#2F5D55] hover:bg-[#2F5D55]/5"
              >
                Ver como funciona
              </a>
            </div>
            <ul aria-label="Diferenciais" className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
              {DIFERENCIAIS.map((d) => (
                <li key={d.titulo} className="flex items-center gap-1.5 text-sm font-medium text-[#2F5D55]">
                  <Check className="h-4 w-4 shrink-0 text-[#5E8A7E]" aria-hidden />
                  {d.titulo}
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-[#4F6B64]">
              Lançamento em março de 2027. Até lá, a entrada é por convite.
            </p>
          </div>

          <ExemploAgenda />
        </section>

        {/* Para quem */}
        <section className="border-y border-[#E3E9E4] bg-white/60">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
            <p className="text-center text-sm font-medium text-[#4F6B64]">Feita para quem atende com hora marcada</p>
            <ul className="mt-5 flex flex-wrap justify-center gap-2">
              {PUBLICO.map((item) => (
                <li key={item} className="rounded-full bg-[#EEF4F1] px-4 py-2 text-sm text-[#2F5D55]">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Como funciona */}
        <section id="como-funciona" className="mx-auto max-w-6xl scroll-mt-6 px-4 py-20 sm:px-6">
          <h2 className="font-serif text-3xl text-[#1E3833] sm:text-4xl">Como funciona</h2>
          <ol className="mt-10 grid gap-6 md:grid-cols-3">
            {PASSOS.map((passo, i) => (
              <li key={passo.titulo} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-[#E3E9E4]">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#2F5D55] font-semibold text-white">
                  {i + 1}
                </span>
                <h3 className="mt-4 text-lg font-semibold">{passo.titulo}</h3>
                <p className="mt-2 leading-relaxed text-[#4A6660]">{passo.texto}</p>
              </li>
            ))}
          </ol>
        </section>

        {/* Recursos */}
        <section className="bg-[#1E3833] text-[#F7F4EE]">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <h2 className="max-w-2xl font-serif text-3xl sm:text-4xl">
              Menos tempo organizando a agenda, mais tempo com quem você atende
            </h2>
            <ul className="mt-12 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {RECURSOS.map((r) => (
                <li key={r.titulo}>
                  <r.icone className="h-6 w-6 text-[#A9CBBE]" aria-hidden />
                  <h3 className="mt-3 font-semibold">{r.titulo}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#C8D8D1]">{r.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Grupos e vivências */}
        <section
          id="grupos"
          className="mx-auto grid max-w-6xl scroll-mt-6 items-center gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.1fr]"
        >
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-[#3F6B60]">Grupos e vivências</p>
            <h2 className="mt-3 text-balance font-serif text-3xl sm:text-4xl">
              Sua roda de sexta com as vagas contadas
            </h2>
            <p className="mt-4 leading-relaxed text-[#4A6660]">
              Rodas, workshops e aulas em grupo são parte do dia a dia do bem-estar, e muitas agendas de consultório
              deixam isso de fora. Na Calmarca, elas ficam na mesma página das sessões individuais.
            </p>
          </div>
          <div className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-[#E3E9E4] sm:p-8">
            <ExemploEvento />
            <ul className="mt-6 space-y-3 border-t border-[#E3E9E4] pt-6">
              {GRUPOS.map((item) => (
                <li key={item.texto} className="flex gap-3 text-sm leading-relaxed text-[#2F5D55]">
                  <item.icone className="mt-0.5 h-5 w-5 shrink-0" aria-hidden />
                  {item.texto}
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Diferenciais */}
        <section className="border-y border-[#E3E9E4] bg-white/60">
          <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6">
            <h2 className="max-w-2xl text-balance font-serif text-3xl sm:text-4xl">Sem letra miúda</h2>
            <ul className="mt-10 grid gap-6 md:grid-cols-3">
              {DIFERENCIAIS.map((d) => (
                <li key={d.titulo} className="rounded-2xl bg-white p-6 shadow-sm ring-1 ring-[#E3E9E4]">
                  <d.icone className="h-6 w-6 text-[#2F5D55]" aria-hidden />
                  <h3 className="mt-3 text-lg font-semibold">{d.titulo}</h3>
                  <p className="mt-2 leading-relaxed text-[#4A6660]">{d.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Planos (a partir do lançamento de 01/03/2027: Grátis e teste do Espaço, estudo aprovado em 09/12/2026) */}
        <section id="planos" className="mx-auto max-w-6xl scroll-mt-6 px-4 py-20 sm:px-6">
          <h2 className="font-serif text-3xl sm:text-4xl">Planos</h2>
          <p className="mt-3 max-w-2xl text-[#4A6660]">
            Comece grátis e mude de plano quando precisar. Sem fidelidade e sem taxa por agendamento ou por mensagem.
            Pix, cartão ou boleto, e você cancela quando quiser.
          </p>
          <div className="mt-10 grid gap-6 lg:grid-cols-3">
            <Plano
              nome="Grátis"
              valor="R$ 0"
              para="Para começar, sem prazo para acabar."
              itens={[
                `Até ${GRATIS_AGENDAMENTOS_MES} agendamentos confirmados por mês, contando as inscrições em grupos`,
                '1 profissional e 1 acesso ao painel',
                '1 grupo ou vivência com inscrições abertas por vez',
                'Confirmação e lembrete por e-mail',
                'Marca da Calmarca no rodapé da sua página',
              ]}
            />
            <Plano
              nome={solo.nome}
              valor={reais(solo.valorCentavos)}
              para="Para quem atende sem equipe."
              itens={[
                'Agendamentos sem limite',
                'Grupos e vivências com vagas',
                'Confirmação e lembrete por e-mail',
                `Painel no celular e no computador, com acesso para até ${LIMITES.solo.acessosPainel} pessoas`,
                'Sua página sem a marca da Calmarca',
              ]}
            />
            <Plano
              destaque
              selo={`Teste grátis de ${TESTE_ESPACO_DIAS} dias`}
              nome={espaco.nome}
              valor={reais(espaco.valorCentavos)}
              para="Para espaços com equipe."
              itens={[
                'Tudo do Solo',
                `${LIMITES.espaco.profissionaisIncluidas} profissionais incluídas, cada uma com a própria agenda`,
                `Profissional extra: ${reais(PROFISSIONAL_EXTRA_CENTAVOS)} por mês cada, até ${LIMITES.espaco.profissionaisMax} no total`,
                'Cada profissional vê os próprios atendimentos',
                `Tudo num só painel, com acesso para até ${LIMITES.espaco.acessosPainel} pessoas`,
              ]}
            />
          </div>
          <div className="mt-6 rounded-2xl border border-dashed border-[#5E8A7E] bg-[#EEF4F1] p-6">
            <p className="font-semibold">Teste o Espaço por {TESTE_ESPACO_DIAS} dias, sem cartão</p>
            <p className="mt-1 text-sm text-[#4A6660]">
              Cadastre a sua equipe e veja cada profissional com a própria agenda. No fim do teste, você assina ou volta
              para o Grátis, e nada é apagado.
            </p>
          </div>
        </section>

        {/* Lista de espera */}
        <section id="lista" className="scroll-mt-6 border-t border-[#E3E9E4] bg-[#EEF4F1]">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-20 sm:px-6 lg:grid-cols-[1fr_1.2fr]">
            <div>
              <h2 className="font-serif text-3xl sm:text-4xl">Entre na lista de espera</h2>
              <p className="mt-4 leading-relaxed text-[#4A6660]">
                Estamos abrindo aos poucos, para acompanhar de perto cada pessoa que começa a usar. Deixe seu contato e
                nós chamamos você para conhecer a Calmarca e montar sua agenda junto.
              </p>
              <ul className="mt-6 space-y-3 text-[#2F5D55]">
                <li className="flex gap-3"><Check className="h-5 w-5 shrink-0" aria-hidden /> Ajuda para montar a primeira agenda</li>
                <li className="flex gap-3"><Check className="h-5 w-5 shrink-0" aria-hidden /> Ajuda para escolher o plano certo</li>
                <li className="flex gap-3"><Check className="h-5 w-5 shrink-0" aria-hidden /> Sua opinião entra no que vem a seguir</li>
              </ul>
            </div>
            <FormListaEspera />
          </div>
        </section>

        {/* Perguntas */}
        <section className="mx-auto max-w-3xl px-4 py-20 sm:px-6">
          <h2 className="font-serif text-3xl sm:text-4xl">Perguntas frequentes</h2>
          <div className="mt-8 divide-y divide-[#E3E9E4] border-y border-[#E3E9E4]">
            {PERGUNTAS.map((q) => (
              <details key={q.p} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {q.p}
                  <span className="text-xl text-[#3F6B60] transition-transform group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-[#4A6660]">{q.r}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-[#E3E9E4]">
        <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-[#4A6660] sm:px-6 xl:flex-row xl:items-center xl:justify-between xl:gap-8">
          <div className="flex shrink-0 items-center gap-2">
            <Marca className="text-lg text-[#1E3833]" />
            <span className="whitespace-nowrap">Agenda online para quem cuida</span>
          </div>
          <nav aria-label="Contato da Calmarca" className="flex flex-col sm:grid sm:grid-cols-[auto_auto] sm:gap-x-6">
            <a href={`mailto:${EMAIL_CALMARCA}`} className="inline-block py-2 hover:underline">
              {EMAIL_CALMARCA}
            </a>
            <a
              href={`https://www.instagram.com/${INSTAGRAM_CALMARCA}/`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block py-2 hover:underline"
            >
              Instagram @{INSTAGRAM_CALMARCA}
            </a>
            <a href={WHATSAPP_CALMARCA} target="_blank" rel="noopener noreferrer" className="inline-block py-2 hover:underline">
              WhatsApp {TELEFONE_CALMARCA}
            </a>
            <a href="/suporte" className="inline-block py-2 hover:underline">
              Relatar problema
            </a>
          </nav>
          <nav
            aria-label="Documentos da Calmarca"
            className="flex flex-wrap gap-x-4 xl:border-l xl:border-[#E3E9E4] xl:pl-8"
          >
            <a href="/termos" className="inline-block py-2 hover:underline">
              Termos de uso
            </a>
            <a href="/termos/privacidade" className="inline-block py-2 hover:underline">
              Privacidade
            </a>
          </nav>
        </div>
      </footer>
    </div>
  )
}

function Plano({
  nome,
  valor,
  para,
  itens,
  destaque = false,
  selo,
}: {
  selo?: string
  nome: string
  valor: string
  para: string
  itens: string[]
  destaque?: boolean
}) {
  return (
    <div
      className={`relative rounded-2xl p-7 shadow-sm ${destaque ? 'bg-[#EEF4F1] ring-2 ring-[#2F5D55]' : 'bg-white ring-1 ring-[#E3E9E4]'}`}
    >
      {selo && (
        <p className="absolute -top-3 right-6 rounded-full bg-[#2F5D55] px-3 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-white">
          {selo}
        </p>
      )}
      <h3 className="text-lg font-semibold">{nome}</h3>
      <p className="mt-1 text-sm text-[#4F6B64]">{para}</p>
      <p className="mt-5">
        <span className="font-serif text-4xl">{valor}</span>
        <span className="text-[#4F6B64]"> por mês</span>
      </p>
      <ul className="mt-6 space-y-2.5 text-[#4A6660]">
        {itens.map((item) => (
          <li key={item} className="flex gap-2.5">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#2F5D55]" aria-hidden />
            {item}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** Ilustração de como o cliente vê a página de agendamento (dados de exemplo). */
// Cartão ilustrativo de um evento com vagas, no estilo da página que o cliente vê
function ExemploEvento() {
  return (
    <figure aria-label="Exemplo de evento com vagas na página do cliente" className="rounded-xl bg-[#F7F4EE] p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-semibold text-[#1E3833]">Roda de sexta · 19h</p>
          <p className="mt-0.5 text-sm text-[#4A6660]">Toda sexta-feira · presencial</p>
        </div>
        <span className="shrink-0 rounded-full bg-[#EEF4F1] px-2.5 py-1 text-xs font-semibold text-[#2F5D55]">
          3 vagas disponíveis
        </span>
      </div>
      <div className="mt-4 h-1.5 rounded-full bg-[#E3E9E4]" aria-hidden>
        <div className="h-full w-3/4 rounded-full bg-[#2F5D55]" />
      </div>
      <p className="mt-4 rounded-xl bg-[#2F5D55] py-3 text-center font-semibold text-white" aria-hidden>
        Confirmar inscrição
      </p>
    </figure>
  )
}

function ExemploAgenda() {
  const dias = [
    { semana: 'seg', dia: 8 },
    { semana: 'ter', dia: 9, ativo: true },
    { semana: 'qua', dia: 10 },
    { semana: 'qui', dia: 11 },
    { semana: 'sex', dia: 12 },
  ]
  const horarios = [
    { h: '08:00', livre: false },
    { h: '09:00', livre: true },
    { h: '10:00', livre: true, escolhido: true },
    { h: '14:00', livre: true },
    { h: '15:00', livre: false },
    { h: '16:00', livre: true },
  ]
  return (
    <figure aria-label="Exemplo da página de agendamento que o cliente vê" className="relative mx-auto w-full max-w-md">
      <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-[#DCE8E2]" aria-hidden />
      <div className="rounded-3xl bg-white p-6 shadow-xl ring-1 ring-[#E3E9E4]">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#EEF4F1] font-serif text-lg text-[#2F5D55]">
            A
          </div>
          <div>
            <p className="font-semibold">Ana Ribeiro</p>
            <p className="text-sm text-[#4F6B64]">Psicóloga · sessão de 50 min</p>
          </div>
        </div>

        <p className="mt-6 text-sm font-medium text-[#4A6660]">Escolha o dia</p>
        <div className="mt-2 grid grid-cols-5 gap-2">
          {dias.map((d) => (
            <div
              key={d.dia}
              className={`rounded-xl py-2 text-center ${d.ativo ? 'bg-[#2F5D55] text-white' : 'bg-[#F7F4EE] text-[#4A6660]'}`}
            >
              <p className="text-xs">{d.semana}</p>
              <p className="font-semibold">{d.dia}</p>
            </div>
          ))}
        </div>

        <p className="mt-5 text-sm font-medium text-[#4A6660]">Horários livres</p>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {horarios.map((h) => (
            <div
              key={h.h}
              className={`rounded-lg py-2 text-center text-sm ${
                h.escolhido
                  ? 'bg-[#2F5D55] font-semibold text-white'
                  : h.livre
                    ? 'ring-1 ring-[#C9D8D1] text-[#1E3833]'
                    : 'text-[#7D918A] line-through'
              }`}
            >
              {h.h}
            </div>
          ))}
        </div>

        <div className="mt-6 rounded-xl bg-[#2F5D55] py-3 text-center font-semibold text-white">Pedir terça, 10:00</div>
      </div>
      <figcaption className="mt-6 flex items-center justify-center gap-2 text-sm text-[#4A6660]">
        <MailCheck className="h-4 w-4 text-[#2F5D55]" aria-hidden />
        Você confirma, e o cliente recebe tudo por e-mail
      </figcaption>
    </figure>
  )
}
