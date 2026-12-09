// Termos de uso da Calmarca, a partir do rascunho aprovado pelo Marco em 04/12/2026.
// Versão provisória até a revisão do advogado. Ao mudar o texto, mude VERSAO_TERMOS e
// DATA_TERMOS em lib/termos/versao.ts: quem administra um negócio aceita de novo.
import { LIMITES, PACOTE_WHATSAPP, PLANOS, PROFISSIONAL_EXTRA_CENTAVOS, reais } from '@/lib/cobranca/planos'
import { PRAZO_EXCLUSAO_DIAS, PRAZO_EXPORTACAO_DIAS } from '@/lib/negocio/encerramento'
import { PRAZO_SUSPENSAO_DIAS } from '@/lib/negocio/suspensao'
import { EMAIL_CALMARCA } from '@/lib/termos/versao'
import { LinkEmail, Lista, Secao, Titulo, Versao } from './_partes'

export const metadata = {
  title: 'Termos de uso',
  description: 'Termos de uso da Calmarca, a agenda online para terapeutas e espaços de bem-estar.',
}

export default function TermosPage() {
  return (
    <article className="space-y-8">
      <header>
        <Titulo>Termos de uso da Calmarca</Titulo>
        <Versao />
      </header>

      <p className="text-[15px] leading-relaxed text-[#2E4A44]">
        Estes termos são um contrato entre a Calmarca (&ldquo;Calmarca&rdquo;, &ldquo;nós&rdquo;) e a pessoa ou empresa
        que cria uma conta para usar a Calmarca (&ldquo;assinante&rdquo;, &ldquo;você&rdquo;). Ao aceitar estes termos
        no painel, você concorda com eles e com a{' '}
        <a href="/termos/privacidade" className="text-[#2F5D55] underline underline-offset-2">
          Política de privacidade
        </a>
        .
      </p>

      <Secao titulo="1. O que é a Calmarca">
        <p>
          A Calmarca é uma agenda online para profissionais e espaços de terapia e bem-estar. Com ela, você publica uma
          página de agendamento no endereço calmarca.com/seu-nome, recebe pedidos de horário e inscrições em
          eventos e envia confirmações e lembretes por e-mail aos seus clientes.
        </p>
        <p>
          A Calmarca é só a ferramenta. Ela não presta o atendimento, não indica profissionais, não intermedeia
          pagamentos dos seus clientes e não responde pelo serviço que você oferece a eles.
        </p>
      </Secao>

      <Secao titulo="2. Quem pode assinar">
        <Lista>
          <li>Maiores de 18 anos ou empresas regularmente constituídas, com CPF ou CNPJ válido.</li>
          <li>
            Até o início da cobrança, previsto para março de 2027, a conta só é criada por convite da Calmarca.
            Enquanto durar essa fase, podemos recusar um pedido de conta ou encerrar uma conta criada por convite, sem
            justificativa.
          </li>
          <li>
            Você responde pelas informações que fornecer no cadastro e por manter atualizado o e-mail de acesso.
          </li>
        </Lista>
      </Secao>

      <Secao titulo="3. Sua conta e o acesso">
        <Lista>
          <li>
            O acesso ao painel é feito por um link enviado ao e-mail cadastrado. Não compartilhe o acesso a esse
            e-mail nem os links de entrada recebidos.
          </li>
          <li>Você pode pedir acesso ao painel para pessoas da sua equipe e responde pelo que elas fizerem nele.</li>
          <li>
            Se suspeitar de acesso indevido, avise o quanto antes em <LinkEmail email={EMAIL_CALMARCA} />.
          </li>
        </Lista>
      </Secao>

      <Secao titulo="4. Planos, preço e cobrança">
        {/* Lista em vez de tabela: no celular, o que cada plano inclui cabe sem rolar para o lado */}
        <ul className="divide-y rounded-lg border">
          {[
            {
              plano: PLANOS.solo,
              inclui: `1 vaga de profissional e acesso ao painel para até ${LIMITES.solo.acessosPainel} pessoas.`,
            },
            {
              plano: PLANOS.espaco,
              inclui: `${LIMITES.espaco.profissionaisIncluidas} vagas de profissional e acesso ao painel para até ${LIMITES.espaco.acessosPainel} pessoas. Vaga extra: ${reais(PROFISSIONAL_EXTRA_CENTAVOS)} por mês cada, até ${LIMITES.espaco.profissionaisMax} no total.`,
            },
            {
              plano: PLANOS.fundador,
              inclui: `O mesmo que o ${PLANOS.solo.nome}, para os 30 primeiros assinantes, enquanto a assinatura estiver em dia.`,
            },
          ].map(({ plano, inclui }) => (
            <li key={plano.nome} className="p-3">
              <p className="font-semibold">
                {plano.nome}: <span className="whitespace-nowrap">{reais(plano.valorCentavos)}</span> por mês
              </p>
              <p className="mt-0.5">{inclui}</p>
            </li>
          ))}
        </ul>
        <Lista>
          <li>
            A cobrança é mensal e antecipada, feita pelo Asaas, empresa de pagamentos (Pix, cartão ou boleto). Para emitir a cobrança, o Asaas
            recebe seu nome, e-mail e CPF ou CNPJ.
          </li>
          <li>
            Os planos não limitam agendamentos, eventos nem e-mails de confirmação e lembrete, desde que o uso seja o
            normal de um negócio (sem envio em massa).
          </li>
          <li>
            Vaga extra no plano {PLANOS.espaco.nome}: ao cadastrar ou reativar alguém que atende além das{' '}
            {LIMITES.espaco.profissionaisIncluidas} vagas incluídas, o painel pede a sua confirmação, e o valor entra
            na mensalidade a partir da próxima cobrança ainda não paga. Ao desativar ou excluir quem ocupa uma vaga
            extra, o valor sai da mensalidade. Mudar de plano nunca apaga dados nem cancela atendimentos já marcados.
          </li>
          <li>
            Quando os avisos por WhatsApp estiverem disponíveis, cada plano terá uma cota mensal (
            {LIMITES.solo.avisosWhatsapp} avisos no {PLANOS.solo.nome} e no {PLANOS.fundador.nome};{' '}
            {LIMITES.espaco.avisosWhatsapp.toLocaleString('pt-BR')} no {PLANOS.espaco.nome}, mais{' '}
            {LIMITES.espaco.avisosPorExtra} por profissional extra). Acabada a cota, os avisos seguem por e-mail até o
            mês seguinte, ou você compra um pacote de {PACOTE_WHATSAPP.avisos} avisos por{' '}
            {reais(PACOTE_WHATSAPP.valorCentavos)}. Nada é cobrado sem a sua confirmação.
          </li>
          <li>Não há fidelidade nem multa de cancelamento.</li>
          <li>
            Com mais de {PRAZO_SUSPENSAO_DIAS} dias de atraso, a conta fica suspensa até o pagamento: a página de
            agendamento sai do ar e o painel mostra só a assinatura, a exportação de dados e o canal para relatar
            problemas ao suporte. Os dados não são apagados durante a suspensão, e tudo volta a funcionar assim que o
            pagamento é confirmado.
          </li>
          <li>
            Podemos reajustar os preços avisando com pelo menos 30 dias de antecedência. O novo valor vale a partir da
            primeira cobrança depois desse prazo. O plano Fundador mantém o valor enquanto a assinatura não for cancelada.
          </li>
          <li>
            Se você assinou como pessoa física pela internet, pode desistir em até 7 dias da contratação e receber de
            volta o valor pago (Código de Defesa do Consumidor, art. 49).
          </li>
        </Lista>
      </Secao>

      <Secao titulo="5. O que você pode e não pode fazer">
        <p>Você pode usar a Calmarca para organizar a agenda e os eventos do seu negócio. Você não pode:</p>
        <Lista>
          <li>
            usar a Calmarca para guardar prontuário, laudo, diagnóstico, receita ou anotação clínica (o campo de
            observações serve só para recados práticos do agendamento);
          </li>
          <li>
            cadastrar clientes sem que eles tenham pedido o agendamento, ou mandar mensagens que eles não esperam
            (propaganda, correntes);
          </li>
          <li>oferecer serviços ilegais, enganosos ou que exijam registro profissional que você não tem;</li>
          <li>
            tentar acessar dados de outros negócios, testar falhas de segurança sem autorização ou sobrecarregar o
            sistema;
          </li>
          <li>revender ou sublicenciar o acesso.</li>
        </Lista>
        <p>
          Se isso acontecer, podemos suspender a conta depois de avisar você, ou imediatamente quando houver risco para
          outras pessoas.
        </p>
      </Secao>

      <Secao titulo="6. Os dados dos seus clientes">
        <p>
          Os dados dos seus clientes são seus. Para a Lei Geral de Proteção de Dados (LGPD), você é o{' '}
          <strong>controlador</strong> desses dados e a Calmarca é a <strong>operadora</strong>: guardamos e
          processamos os dados apenas para fazer a agenda funcionar, seguindo estes termos. As regras completas estão
          no Anexo A, que faz parte destes termos.
        </p>
        <p>Cabe a você:</p>
        <Lista>
          <li>
            manter atualizados, no painel, o nome do responsável pelos dados e o contato para pedidos dos clientes.
            Eles aparecem na página de privacidade do seu negócio;
          </li>
          <li>
            responder aos pedidos dos seus clientes (para ver, corrigir ou apagar os dados). O painel tem as ferramentas para isso, e
            ajudamos quando for preciso;
          </li>
          <li>não pedir aos clientes mais dados do que o necessário para o atendimento.</li>
        </Lista>
      </Secao>

      <Secao titulo="7. Conteúdo que você publica">
        <p>
          Nome, logotipo, textos e fotos da sua página continuam sendo seus. Você nos autoriza a exibi-los na sua
          página e nas mensagens enviadas aos seus clientes enquanto a conta estiver ativa, e garante que tem o direito
          de usar esse conteúdo.
        </p>
      </Secao>

      <Secao titulo="8. Disponibilidade e suporte">
        <Lista>
          <li>
            Buscamos manter a Calmarca no ar o tempo todo, mas pode haver paradas para manutenção ou por falhas de
            fornecedores. Avisaremos com antecedência as paradas planejadas.
          </li>
          <li>Fazemos cópias de segurança diárias.</li>
          <li>
            Suporte pelo e-mail <LinkEmail email={EMAIL_CALMARCA} />, em dias úteis, com resposta em até 2 dias
            úteis.
          </li>
        </Lista>
      </Secao>

      <Secao titulo="9. Responsabilidade">
        <Lista>
          <li>
            A Calmarca não responde pelo atendimento que você presta, por faltas de clientes nem por e-mails que não
            cheguem por problemas no serviço de e-mail de quem os recebe.
          </li>
          <li>
            Se houver dano causado por falha da Calmarca, nossa responsabilidade fica limitada ao valor pago por você
            nos 12 meses anteriores ao fato, exceto em caso de dolo ou culpa grave e sem prejuízo dos direitos
            garantidos pelo Código de Defesa do Consumidor.
          </li>
        </Lista>
      </Secao>

      <Secao titulo="10. Cancelamento e saída">
        <Lista>
          <li>Você pode cancelar a qualquer momento no painel. O acesso continua até o fim do período já pago.</li>
          <li>
            Depois do fim da conta, você tem {PRAZO_EXPORTACAO_DIAS} dias para baixar seus dados (clientes,
            agendamentos, profissionais e eventos, em planilha), na tela &ldquo;Exportar dados&rdquo; do painel.
          </li>
          <li>
            Passados {PRAZO_EXCLUSAO_DIAS} dias do fim da conta, apagamos os dados do seu negócio e dos seus clientes.
            Nas cópias de segurança, eles somem à medida que as cópias antigas são substituídas. Guardamos só o que a
            lei obrigar.
          </li>
          <li>
            Podemos encerrar o serviço como um todo avisando com pelo menos 60 dias de antecedência e devolvendo o valor
            proporcional dos períodos já pagos e não usados.
          </li>
        </Lista>
      </Secao>

      <Secao titulo="11. Mudanças nestes termos">
        <p>
          Avisaremos por e-mail e no painel, com pelo menos 30 dias de antecedência, qualquer mudança que afete seus
          direitos ou o preço. Se não concordar, você pode cancelar sem custo antes de a mudança valer.
        </p>
      </Secao>

      <Secao titulo="12. Lei aplicável">
        <p>
          Estes termos seguem a lei brasileira. Se você contratou como consumidor, pode propor ação no foro do seu
          próprio domicílio.
        </p>
      </Secao>

      <Secao titulo="Anexo A: Acordo de tratamento de dados">
        <p>Neste anexo, você é o controlador dos dados dos seus clientes e a Calmarca é a operadora.</p>
        <Lista numerada>
          <li>
            <strong>Objeto.</strong> A Calmarca trata os dados dos seus clientes (nome, telefone, e-mail, observações,
            histórico de agendamentos e inscrições, data e versão da autorização) apenas para operar a agenda:
            registrar pedidos, avisar você e sua equipe, enviar confirmações, lembretes e avisos de mudança, e mostrar
            ao cliente o histórico dele.
          </li>
          <li>
            <strong>Instruções.</strong> A Calmarca só trata esses dados conforme estes termos e o que você configurar
            no painel. Não usa os dados para fins próprios, não os vende, não faz publicidade e não cruza dados entre
            negócios.
          </li>
          <li>
            <strong>Dados sensíveis.</strong> Como o pedido de agendamento pode revelar que a pessoa procura terapia,
            os dados podem ser sensíveis (LGPD, art. 11). O sistema pede a autorização específica do cliente antes de
            cada cadastro e guarda a data e a versão do texto aceito. Você não deve inserir outros dados de saúde.
          </li>
          <li>
            <strong>Separação.</strong> Os dados de cada negócio ficam separados no banco de dados por uma barreira que
            impede que um negócio veja os dados de outro.
          </li>
          <li>
            <strong>Suboperadores.</strong> Você autoriza a Calmarca a usar os fornecedores listados na Política de privacidade
            (hospedagem, envio de e-mail, cópias de segurança e, quando você ativa, avisos por WhatsApp). Avisaremos com
            30 dias de antecedência a troca ou a inclusão de fornecedor que receba dados dos seus clientes; se não
            concordar, você pode cancelar.
          </li>
          <li>
            <strong>Transferência internacional.</strong> Alguns desses fornecedores guardam dados fora do Brasil, como
            explica a Política de privacidade.
          </li>
          <li>
            <strong>Sigilo e acesso.</strong> Só têm acesso a esses dados as pessoas da Calmarca que precisam desse
            acesso para suporte ou manutenção, sob dever de sigilo.
          </li>
          <li>
            <strong>Incidentes.</strong> Se houver incidente de segurança com dados dos seus clientes, avisaremos você
            em até 48 horas depois de tomarmos conhecimento, com o que se souber até o momento, para que você possa
            comunicar o incidente à ANPD e aos clientes no prazo de 3 dias úteis (Resolução CD/ANPD nº 15/2024). Ajudaremos com as
            informações técnicas.
          </li>
          <li>
            <strong>Direitos dos clientes.</strong> Se um cliente seu fizer um pedido diretamente à Calmarca,
            encaminharemos o pedido a você em até 2 dias úteis e não responderemos no seu lugar, a não ser que você
            peça.
          </li>
          <li>
            <strong>Fim do contrato.</strong> Ao fim da conta, os dados são devolvidos (pela exportação) e depois
            apagados, conforme o item 10 destes termos.
          </li>
          <li>
            <strong>Comprovação.</strong> Mediante pedido justificado, a Calmarca informa as medidas de segurança
            adotadas e a lista atual de fornecedores.
          </li>
        </Lista>
      </Secao>

      <p className="text-sm text-[#4A6660]">
        Dúvidas sobre estes termos: <LinkEmail email={EMAIL_CALMARCA} />.
      </p>
    </article>
  )
}
