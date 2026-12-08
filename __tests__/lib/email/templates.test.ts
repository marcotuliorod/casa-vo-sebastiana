import { describe, it, expect } from 'vitest'
import { identidadeSimples } from '@/lib/negocio/identidade'
import { IDENTIDADE_CASA } from '../../fixtures/casa'
import { INFO_CASA_VAZIA } from '@/lib/queries/casa'
import {
  emailAgendamentoAlterado,
  emailAgendamentoConfirmado,
  emailAtribuicaoMedium,
  emailCancelamento,
  emailCancelamentoAdmin,
  emailConfirmacao,
  emailConfirmacaoEvento,
  emailLembrete24h,
  emailLembreteEvento,
  emailNovoAgendamentoAdmin,
  emailTesteContato,
} from '@/lib/email/templates'

// Os testes partem da Casa (negócio nº 1); "outros negócios" troca a identidade
const CASA = { ...INFO_CASA_VAZIA, identidade: IDENTIDADE_CASA }
const BASE = { casa: CASA, nomeCliente: 'Maria', dataAgendada: '2025-07-15', horaInicio: '09:00', tokenPublico: 'tok-1', baseUrl: 'https://agenda.exemplo.com' }

describe('templates de e-mail', () => {
  it('confirmação: data por extenso, horário e link do agendamento', () => {
    const e = emailConfirmacao(BASE)
    expect(e.assunto).toMatch(/Agendamento recebido/)
    expect(e.texto).toContain('terça-feira, 15 de julho de 2025')
    expect(e.texto).toContain('09:00')
    expect(e.texto).toContain('https://agenda.exemplo.com/agendamento/tok-1')
    expect(e.html).toContain('href="https://agenda.exemplo.com/agendamento/tok-1"')
  })

  it('pedido recebido: avisa que ainda falta a confirmação da Casa e mostra o horário completo', () => {
    const e = emailConfirmacao({ ...BASE, horaFim: '09:30' })
    expect(e.texto).toContain('precisa ser confirmado pela Casa')
    expect(e.texto).toContain('09:00 às 09:30')
  })

  it('confirmado: assunto, horário e link do agendamento', () => {
    const e = emailAgendamentoConfirmado({ ...BASE, horaFim: '09:30' })
    expect(e.assunto).toBe('Agendamento confirmado — Casa de Vó Sebastiana')
    expect(e.texto).toContain('Seu agendamento na Casa de Vó Sebastiana está confirmado.')
    expect(e.texto).toContain('09:00 às 09:30')
    expect(e.texto).toContain('https://agenda.exemplo.com/agendamento/tok-1')
  })

  it('confirmado (evento): título no assunto e nos detalhes', () => {
    const e = emailAgendamentoConfirmado({ ...BASE, tituloEvento: 'Gira' })
    expect(e.assunto).toBe('Inscrição confirmada: Gira — Casa de Vó Sebastiana')
    expect(e.texto).toContain('Evento: Gira')
  })

  it('alterado: mostra data anterior e nova', () => {
    const e = emailAgendamentoAlterado({
      ...BASE,
      dataAgendada: '2025-07-22',
      horaFim: '09:30',
      dataAnterior: '2025-07-15',
      horaAnterior: '10:00',
    })
    expect(e.texto).toContain('terça-feira, 15 de julho às 10:00')
    expect(e.texto).toContain('Nova data: terça-feira, 22 de julho de 2025')
    expect(e.texto).toContain('Novo horário: 09:00 às 09:30')
  })

  it('cancelamento: inclui o motivo quando informado, escapado no HTML', () => {
    expect(emailCancelamento({ ...BASE, motivo: 'Casa <fechada>' }).texto).toContain('Motivo: Casa <fechada>')
    expect(emailCancelamento({ ...BASE, motivo: 'Casa <fechada>' }).html).toContain('Motivo: Casa &lt;fechada&gt;')
    expect(emailCancelamento(BASE).texto).not.toContain('Motivo')
  })

  describe('informações da Casa nos e-mails', () => {
    const casa = {
      endereco: 'Rua das Flores, 10',
      linkMapa: 'https://maps.app.goo.gl/abc',
      emailContato: 'casa@exemplo.com',
      telefoneContato: null,
      orientacoes: 'Chegue 15 minutos antes.\nUse roupa clara.',
      politicaCancelamento: 'Cancele pelo link.',
      responsavelDados: null,
      emailRepasse: null,
      whatsappAvisos: false,
      whatsappDono: null,
      modalidade: 'presencial' as const,
      linkSala: null,
      agendaDetalhada: false,
      identidade: IDENTIDADE_CASA,
    }

    it('pedido recebido: endereço, mapa clicável, contato e orientações', () => {
      const e = emailConfirmacao({ ...BASE, casa })
      expect(e.texto).toContain('Endereço: Rua das Flores, 10')
      expect(e.texto).toContain('Mapa: https://maps.app.goo.gl/abc')
      expect(e.texto).toContain('Contato: casa@exemplo.com')
      expect(e.texto).toContain('Chegue 15 minutos antes.\nUse roupa clara.')
      expect(e.html).toContain('<a href="https://maps.app.goo.gl/abc"')
      expect(e.html).toContain('Abrir no mapa')
      expect(e.texto).not.toContain('Cancele pelo link.')
    })

    it('botão e links na cor principal do negócio; sem ela, na da Calmarca', () => {
      expect(emailConfirmacao({ ...BASE, casa }).html).toContain('background:#2D69AA')
      const semCor = { ...casa, identidade: { ...IDENTIDADE_CASA, corPrincipal: null } }
      expect(emailConfirmacao({ ...BASE, casa: semCor }).html).toContain('background:#2F5D55')
    })

    it('confirmado: inclui também a política de cancelamento', () => {
      expect(emailAgendamentoConfirmado({ ...BASE, casa }).texto).toContain('Cancele pelo link.')
    })

    it('alteração e eventos: endereço sem as orientações do atendimento', () => {
      const alt = emailAgendamentoAlterado({ ...BASE, dataAnterior: '2025-07-01', horaAnterior: '10:00', casa })
      expect(alt.texto).toContain('Endereço: Rua das Flores, 10')
      expect(alt.texto).not.toContain('Chegue 15 minutos')
      const ev = emailLembreteEvento({ nomeCliente: 'Maria', tituloEvento: 'Gira', dataEvento: '2025-07-15', horaInicio: '19:00', tokenPublico: 't', baseUrl: 'https://x', casa })
      expect(ev.texto).toContain('Endereço: Rua das Flores, 10')
      expect(ev.texto).not.toContain('Chegue 15 minutos')
    })

    it('sem informações da Casa, nada muda', () => {
      expect(emailConfirmacao(BASE).texto).not.toContain('Endereço')
    })
  })

  it('lembrete: menciona amanhã e o link para cancelar', () => {
    const e = emailLembrete24h(BASE)
    expect(e.assunto).toMatch(/amanhã/)
    expect(e.texto).toContain('/agendamento/tok-1')
  })

  it('cancelamento: aponta para novo agendamento', () => {
    const e = emailCancelamento(BASE)
    expect(e.assunto).toMatch(/cancelado/)
    expect(e.texto).toContain('https://agenda.exemplo.com/agendar')
  })

  it('evento: título no assunto e intervalo de horário', () => {
    const info = { nomeCliente: 'Maria', tituloEvento: 'Gira', dataEvento: '2025-07-15', horaInicio: '19:00', horaFim: '21:00', tokenPublico: 'tok-1', baseUrl: 'https://x', casa: CASA }
    expect(emailConfirmacaoEvento(info).assunto).toContain('Gira')
    expect(emailConfirmacaoEvento(info).texto).toContain('19:00 às 21:00')
    expect(emailConfirmacaoEvento(info).texto).toContain('precisa ser confirmada pela Casa')
    expect(emailLembreteEvento(info).assunto).toContain('Gira')
  })

  it('aviso à Casa: dados de contato do consulente e evento quando houver', () => {
    const info = { nomeCliente: 'Maria', telefoneCliente: '+5511999999999', emailCliente: 'maria@x.com', dataAgendada: '2025-07-15', horaInicio: '09:00', horaFim: '10:00' }
    const novo = emailNovoAgendamentoAdmin(info)
    expect(novo.assunto).toBe('Novo agendamento: Maria em 15/07')
    expect(novo.texto).toContain('Telefone: +5511999999999')
    expect(novo.texto).toContain('E-mail: maria@x.com')
    expect(emailNovoAgendamentoAdmin({ ...info, tituloEvento: 'Gira' }).texto).toContain('Evento: Gira')
    expect(emailCancelamentoAdmin(info).assunto).toBe('Cancelamento: Maria em 15/07')
  })

  it('médium: nome do consulente e horário', () => {
    const e = emailAtribuicaoMedium({ nomeMedium: 'João', nomeCliente: 'Ana', dataAgendada: '2025-07-15', horaInicio: '09:00', horaFim: '10:00', casa: CASA })
    expect(e.texto).toContain('Olá, João!')
    expect(e.texto).toContain('Consulente: Ana')
  })

  it('escapa dados do usuário no HTML (sem injeção de tags)', () => {
    const e = emailConfirmacao({ ...BASE, nomeCliente: '<script>alert(1)</script> & "x"' })
    expect(e.html).not.toContain('<script>')
    expect(e.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;x&quot;')
    // O texto puro mantém o nome como digitado
    expect(e.texto).toContain('<script>alert(1)</script>')
  })

  it('teste do e-mail de contato: mensagem curta com quem enviou (escapado no HTML)', () => {
    const e = emailTesteContato({ enviadoPor: 'admin<x>@casa.org' })
    expect(e.assunto).toMatch(/E-mail de teste/)
    expect(e.texto).toContain('mensagem de teste')
    expect(e.texto).toContain('Enviado por: admin<x>@casa.org')
    expect(e.html).toContain('admin&lt;x&gt;@casa.org')
    expect(emailTesteContato({ enviadoPor: null }).texto).not.toContain('Enviado por')
  })

  it('sem negócio informado, usa a identidade da plataforma (nada da Casa)', () => {
    const e = emailConfirmacao({ ...BASE, casa: undefined })
    expect(e.texto + e.html).not.toMatch(/Casa|Orixá/)
    expect(e.remetenteNome).toBe('Calmarca')
  })

  it('despedida aos profissionais: a do negócio ou "Bom trabalho!"', () => {
    const aviso = { nomeMedium: 'João', nomeCliente: 'Ana', dataAgendada: '2025-07-15', horaInicio: '09:00', horaFim: '10:00' }
    expect(emailAtribuicaoMedium({ ...aviso, casa: CASA }).texto).toContain('Que a energia guie seu trabalho!')
    const estudio = { ...INFO_CASA_VAZIA, identidade: identidadeSimples('Estúdio Luz') }
    expect(emailAtribuicaoMedium({ ...aviso, casa: estudio }).texto).toContain('Bom trabalho!')
  })

  describe('outros negócios', () => {
    const estudio = {
      ...INFO_CASA_VAZIA,
      identidade: { ...identidadeSimples('Estúdio Luz'), genero: 'm' as const, despedida: 'Até logo!' },
    }
    const semArtigo = { ...INFO_CASA_VAZIA, identidade: identidadeSimples('Ana Souza Terapias') }

    it('usam o nome, o artigo e a despedida do negócio, sem nada da Casa', () => {
      const e = emailConfirmacao({ ...BASE, casa: estudio })
      expect(e.assunto).toBe('Agendamento recebido — Estúdio Luz')
      expect(e.texto).toContain('Recebemos seu pedido de agendamento no Estúdio Luz.')
      expect(e.texto).toContain('Ele ainda precisa ser confirmado pelo Estúdio Luz.')
      expect(e.texto).toContain('Até logo!')
      expect(e.texto.trimEnd().endsWith('Estúdio Luz')).toBe(true)
      expect(e.texto + e.html).not.toMatch(/Casa|Orixá/)
    })

    it('o remetente leva o nome do negócio', () => {
      expect(emailConfirmacao({ ...BASE, casa: estudio }).remetenteNome).toBe('Estúdio Luz')
      expect(emailConfirmacao(BASE).remetenteNome).toBe(IDENTIDADE_CASA.nome)
    })

    it('nome sem artigo fica natural', () => {
      const e = emailAgendamentoAlterado({ ...BASE, dataAnterior: '2026-05-10', horaAnterior: '10:00', casa: semArtigo })
      expect(e.texto).toContain('Ana Souza Terapias alterou seu agendamento')
      const l = emailLembrete24h({ ...BASE, casa: semArtigo })
      expect(l.texto).toContain('seu atendimento em Ana Souza Terapias é amanhã')
    })

    it('usam os termos do negócio nos avisos à equipe', () => {
      const clinica = {
        ...INFO_CASA_VAZIA,
        identidade: {
          ...identidadeSimples('Clínica Bem'),
          termos: { profissional: 'terapeuta', profissionais: 'terapeutas', cliente: 'paciente', clientes: 'pacientes' },
        },
      }
      const aviso = { nomeCliente: 'Maria', telefoneCliente: '11999999999', dataAgendada: '2025-07-15', horaInicio: '09:00', horaFim: '10:00', casa: clinica }
      expect(emailNovoAgendamentoAdmin(aviso).texto).toContain('Paciente')
      expect(emailCancelamentoAdmin(aviso).texto).toContain('cancelado pelo paciente')
      const m = emailAtribuicaoMedium({ ...aviso, nomeMedium: 'Ana' })
      expect(m.texto).toContain('Paciente')
      expect(m.texto).toContain('Bom trabalho!')
      expect(m.texto + emailNovoAgendamentoAdmin(aviso).texto).not.toMatch(/[Cc]onsulente|energia/)
    })

    it('sem termos escolhidos, usam profissional e cliente', () => {
      const aviso = { nomeCliente: 'Maria', telefoneCliente: '11999999999', dataAgendada: '2025-07-15', horaInicio: '09:00', horaFim: '10:00', casa: semArtigo }
      expect(emailNovoAgendamentoAdmin(aviso).texto).toContain('Cliente')
    })

    it('sem despedida cadastrada, o e-mail termina sem ela', () => {
      const e = emailConfirmacao({ ...BASE, casa: semArtigo })
      expect(e.texto).not.toContain('Orixá')
    })
  })
})

describe('remetente e "responder para"', () => {
  it('e-mail da Casa (negócio padrão) sai do endereço dela, com respostas para o contato dela', () => {
    const e = emailConfirmacao({ ...BASE, casa: { ...CASA, negocioPadrao: true, emailContato: 'contato@casa.org' } })
    expect(e.doNegocioPadrao).toBe(true)
    expect(e.responderPara).toBe('contato@casa.org')
  })

  it('e-mail de outro negócio sai pela Calmarca, com respostas para o contato do negócio', () => {
    const e = emailConfirmacao({ ...BASE, casa: { ...CASA, emailContato: 'oi@respiro.com' } })
    expect(e.doNegocioPadrao).toBe(false)
    expect(e.responderPara).toBe('oi@respiro.com')
  })

  it('sem contato no negócio, deixa o "responder para" com o padrão do envio', () => {
    expect(emailConfirmacao(BASE).responderPara).toBeNull()
  })

  it('aviso ao negócio responde direto para o cliente', () => {
    const e = emailNovoAgendamentoAdmin({
      nomeCliente: 'Maria',
      telefoneCliente: '31999999999',
      emailCliente: 'maria@exemplo.com',
      dataAgendada: '2025-07-15',
      horaInicio: '09:00',
      horaFim: '10:00',
      casa: { ...CASA, emailContato: 'oi@respiro.com' },
    })
    expect(e.responderPara).toBe('maria@exemplo.com')
  })
})
