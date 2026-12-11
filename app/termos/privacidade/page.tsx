// Política de privacidade da Calmarca (a plataforma), a partir do rascunho aprovado
// pelo Marco em 04/12/2026. Versão provisória até a revisão do advogado. Ela não
// substitui a página /privacidade de cada negócio, que é a dos clientes dele.
// Ao mudar o texto, mude VERSAO_TERMOS e DATA_TERMOS em lib/termos/versao.ts.
import { PRAZO_EXCLUSAO_DIAS } from '@/lib/negocio/encerramento'
import { EMAIL_CALMARCA, EMAIL_LGPD, SETOR_PRIVACIDADE } from '@/lib/termos/versao'
import { LinkEmail, Lista, Secao, Tabela, Titulo, Versao } from '../_partes'
import { MudarEscolhaCookies } from '@/components/analise/MudarEscolhaCookies'

export const metadata = {
  title: 'Política de privacidade',
  description: 'Como a Calmarca trata os dados de quem assina e dos clientes dos negócios que usam a agenda.',
}

export default function PrivacidadeCalmarcaPage() {
  return (
    <article className="space-y-8">
      <header>
        <Titulo>Política de privacidade da Calmarca</Titulo>
        <Versao />
      </header>

      <p className="text-[15px] leading-relaxed text-[#2E4A44]">
        Esta política explica como a Calmarca trata dados pessoais. Ela complementa, e não substitui, a página de
        privacidade de cada negócio que usa a Calmarca. As regras de uso estão nos{' '}
        <a href="/termos" className="text-[#2F5D55] underline underline-offset-2">
          Termos de uso
        </a>
        .
      </p>

      <Secao titulo="1. Dois papéis diferentes">
        <Tabela
          colunas={['De quem são os dados', 'Quem decide sobre os dados (controlador)', 'Papel da Calmarca']}
          linhas={[
            ['Profissionais e equipes que assinam a Calmarca ou entram na lista de espera', 'Calmarca', 'Controladora'],
            [
              'Clientes que agendam ou se inscrevem pela página de um negócio',
              'O negócio que atende o cliente',
              'Operadora: segue as instruções do negócio',
            ],
          ]}
        />
        <p>
          Se você é cliente de um negócio, a página de privacidade dele (no endereço calmarca.com/nome-do-negocio/privacidade)
          diz quem é o responsável e como fazer pedidos sobre seus dados. Se você escrever para a Calmarca, encaminharemos o pedido
          ao negócio.
        </p>
      </Secao>

      <Secao titulo="2. Dados dos assinantes que tratamos">
        <Tabela
          colunas={['Dado', 'Para quê', 'Base legal (LGPD, art. 7º)', 'Por quanto tempo']}
          linhas={[
            [
              'Nome e e-mail de quem acessa o painel, a data do aceite e a versão dos textos aceita',
              'Criar a conta, enviar o link de acesso, enviar avisos de agendamento e da conta, e provar o aceite',
              'Execução do contrato (inciso V)',
              `Enquanto a conta existir, mais ${PRAZO_EXCLUSAO_DIAS} dias`,
            ],
            [
              'Dados do negócio (nome, endereço, telefone, logotipo, textos)',
              'Montar a página pública de agendamento',
              'Execução do contrato',
              `Enquanto a conta existir, mais ${PRAZO_EXCLUSAO_DIAS} dias`,
            ],
            [
              'Nome, e-mail e CPF ou CNPJ de quem paga',
              'Emitir a cobrança no Asaas. O CPF ou CNPJ vai direto para o Asaas e não fica guardado no nosso banco de dados',
              'Execução do contrato e obrigação legal (inciso II)',
              'O CPF ou CNPJ não fica conosco. A situação da assinatura e as datas de pagamento ficam guardadas pelo prazo exigido pela lei fiscal',
            ],
            [
              'Registros de acesso (data, hora, endereço IP)',
              'Segurança e cumprimento do Marco Civil da Internet (art. 15)',
              'Obrigação legal',
              '6 meses',
            ],
            ['Mensagens trocadas com o suporte', 'Atender o pedido', 'Legítimo interesse (inciso IX)', '2 anos'],
            [
              'Chamados abertos pela opção "Relatar problema", por assinantes, clientes dos negócios ou visitantes: descrição, nome e e-mail (opcionais nas páginas públicas), página de onde veio, navegador e, se a pessoa enviar, a imagem da tela',
              'Resolver o problema e responder a quem abriu',
              'Legítimo interesse (inciso IX)',
              'Enquanto estiver aberto e até 1 ano depois de resolvido (a imagem da tela, até 30 dias depois de o chamado ser resolvido, ou 180 dias depois de aberto)',
            ],
            [
              'Registros de erros do sistema (mensagem do erro, página e navegador), com e-mails, telefones, números de documentos e códigos de acesso cobertos antes de gravar',
              'Encontrar e corrigir falhas',
              'Legítimo interesse (inciso IX)',
              '90 dias depois da última ocorrência',
            ],
            [
              'Como o site e o painel são usados: páginas visitadas e, só com o seu aceite no aviso de cookies, cliques e gravações da tela com todos os textos e campos cobertos',
              'Entender onde as pessoas têm dificuldade e melhorar a Calmarca',
              'Consentimento (inciso I) para cookies, cliques e gravações; legítimo interesse (inciso IX) para a contagem de visitas sem cookies',
              'Gravações: 30 dias. Estatísticas: até 1 ano',
            ],
            [
              'Nome, e-mail, WhatsApp, atividade e cidade de quem entra na lista de espera, e a data em que autorizou receber novidades',
              'Enviar o convite e, só para quem marcou a caixa de novidades, mandar novidades da Calmarca por e-mail',
              'Consentimento (inciso I)',
              'Até a pessoa pedir a exclusão. As novidades param assim que ela pedir para sair',
            ],
          ]}
        />
        <p>
          Não usamos esses dados para publicidade de terceiros e não vendemos dados. Podemos mandar novidades da
          Calmarca por e-mail aos assinantes e a quem autorizou na lista de espera; você pode deixar de recebê-las a
          qualquer momento pelo link no rodapé da mensagem.
        </p>
      </Secao>

      <Secao titulo="3. Dados dos clientes dos negócios">
        <p>
          Como operadora, tratamos esses dados só para fazer a agenda funcionar, seguindo as regras do Anexo A dos Termos
          de uso. Em resumo:
        </p>
        <Lista>
          <li>
            <strong>O que guardamos:</strong> nome, telefone, e-mail, observações escritas pelo cliente, agendamentos e
            inscrições, e a data e a versão da autorização aceita.
          </li>
          <li>
            <strong>Base legal escolhida pelo negócio:</strong> o consentimento do cliente, pedido no formulário. Como
            o pedido pode revelar a procura por terapia, tratamos esses dados como sensíveis (art. 11, I).
          </li>
          <li>
            <strong>Prazo:</strong> o definido na página de privacidade do negócio (hoje, até 2 anos depois do último
            atendimento) ou até {PRAZO_EXCLUSAO_DIAS} dias depois do fim da conta do negócio, o que vier
            primeiro.
          </li>
          <li>
            <strong>Separação:</strong> cada negócio só vê os próprios clientes; o banco de dados bloqueia o acesso
            cruzado.
          </li>
          <li>
            <strong>Pedidos sobre os dados:</strong> o cliente vê os próprios dados na página Meus agendamentos do
            negócio, depois de entrar pelo link enviado ao e-mail dele, e pode pedir a correção ou a exclusão. O pedido
            fica registrado e vai para o painel do negócio, que decide e responde em até 15 dias. O registro do pedido
            fica guardado enquanto a conta do negócio existir, como prova do atendimento.
          </li>
        </Lista>
      </Secao>

      <Secao titulo="4. Com quem compartilhamos (fornecedores)">
        <Tabela
          colunas={['Fornecedor', 'O que faz', 'Onde guarda', 'Recebe dados de']}
          linhas={[
            ['Hostinger', 'Servidor onde ficam o site e o banco de dados', 'Brasil (Campinas, SP)', 'Assinantes e clientes'],
            [
              'Resend',
              'Envio e recebimento de e-mails',
              'Estados Unidos',
              'Assinantes e clientes (endereço e texto da mensagem)',
            ],
            [
              'Google',
              'Cópias de segurança criptografadas (Google Drive) e caixa de e-mail do suporte e dos pedidos sobre dados pessoais (Gmail)',
              'Estados Unidos',
              'Assinantes e clientes (no Gmail, só de quem escreve para a Calmarca)',
            ],
            ['Asaas', 'Cobrança da assinatura (Pix, cartão, boleto)', 'Brasil', 'Só assinantes'],
            [
              'PostHog',
              'Estatísticas de uso do site e do painel, mapas de cliques e gravações de tela com textos cobertos',
              'União Europeia (Alemanha)',
              'Assinantes e visitantes de calmarca.com. Dos clientes dos negócios, só as etapas da marcação, sem nome, e-mail ou telefone',
            ],
            [
              'Meta (WhatsApp)',
              'Avisos de agendamento por WhatsApp, só quando o negócio ativa essa opção',
              'Estados Unidos',
              'Clientes que escolhem receber avisos por WhatsApp (telefone e texto do aviso)',
            ],
          ]}
        />
        <p>
          Todos tratam os dados apenas para prestar esse serviço à Calmarca. A Vercel cuida só do endereço
          calmarca.com (o registro do domínio) e não recebe dados de assinantes nem de clientes, por isso não aparece
          na tabela. Também podemos entregar dados a
          autoridades quando a lei ou uma ordem judicial exigir.
        </p>
        <p>
          <strong>Agenda no Google ou no celular e salas de vídeo, por escolha do negócio.</strong> Quando o negócio ou
          {' '}um profissional assina a própria agenda pelo link que recebe na Calmarca, o serviço de agenda que essa pessoa escolheu
          (Google, Apple ou Microsoft, por exemplo) passa a copiar os atendimentos e a guardar essa cópia, com as regras
          desse serviço e fora do Brasil. Por padrão, cada compromisso leva só o horário e o primeiro nome do cliente; nome completo,
          telefone e observações só entram se o negócio ligar essa opção. No atendimento online, a conversa acontece no serviço de
          vídeo escolhido pelo negócio (Google Meet, Zoom ou outro); a Calmarca só guarda e envia o link da sala. Esses
          serviços não são fornecedores da Calmarca: quem decide usá-los é o negócio. O link da agenda é secreto e pode
          ser trocado a qualquer momento no painel.
        </p>
      </Secao>

      <Secao titulo="5. Segurança">
        <Lista>
          <li>Acesso ao painel por link enviado ao e-mail, sem senha guardada.</li>
          <li>Barreira no banco de dados separando os negócios.</li>
          <li>
            Conexão criptografada (HTTPS) e cópias de segurança diárias, criptografadas antes de sair do servidor.
          </li>
          <li>Acesso interno restrito a quem cuida da manutenção.</li>
        </Lista>
      </Secao>

      <Secao titulo="6. Incidentes">
        <p>
          Se houver um incidente que possa trazer risco relevante, comunicaremos o incidente à ANPD e às pessoas
          afetadas em até 3 dias úteis, como exige a Resolução CD/ANPD nº 15/2024. Quando envolver clientes de um negócio, avisaremos
          antes o negócio, que é o controlador, e o ajudaremos a fazer a comunicação.
        </p>
      </Secao>

      <Secao titulo="7. Cookies e estatísticas de uso" id="cookies">
        <p>
          Usamos cookies necessários: o de login no painel, o que lembra qual negócio você está vendo e o que deixa o
          cliente ver o próprio histórico de agendamentos por 1 hora sem precisar entrar de novo.
        </p>
        <p>
          Em calmarca.com, no login e no painel, também usamos o PostHog para entender como o site é usado. Antes de
          usar qualquer cookie de análise, mostramos um aviso para você aceitar ou recusar:
        </p>
        <Lista>
          <li>
            <strong>Se você aceitar:</strong> registramos as páginas visitadas e os cliques, montamos mapas de cliques e
            gravamos a tela para ver onde as pessoas têm dificuldade. Nas gravações, todos os textos e campos aparecem
            cobertos, então nada do que está escrito ou é digitado na tela fica visível, e links com telefone ou e-mail
            não aparecem. As páginas de login não são medidas. As gravações são apagadas depois de 30 dias, e as
            estatísticas ficam guardadas por até 1 ano.
          </li>
          <li>
            <strong>Se você recusar:</strong> nenhum cookie de análise fica guardado no seu navegador (só a sua
            escolha, para não perguntarmos de novo). Contamos só as páginas visitadas,
            sem identificar você, e tudo continua funcionando normalmente.
          </li>
        </Lista>
        <p>
          Nas páginas de agendamento dos negócios, não há aviso porque não usamos cookies de análise nem gravamos a
          tela: contamos só quantas pessoas passam por cada etapa da marcação (data, horário, confirmação e agendamento concluído),
          sem nome, e-mail, telefone ou o que foi escrito. Quando o endereço da página tem um código de acesso (como o
          link de um agendamento), ele é enviado sem esse código, e o endereço IP é descartado. Não usamos cookies de publicidade.
        </p>
        <p>
          <MudarEscolhaCookies />
        </p>
      </Secao>

      <Secao titulo="8. Seus direitos">
        <p>
          Você pode pedir, sem custo: confirmação de que tratamos seus dados, acesso, correção, cópia (portabilidade),
          informação sobre compartilhamento, exclusão de dados tratados com consentimento e revisão de decisões
          automatizadas (não tomamos nenhuma). Respondemos em até 15 dias. Se a resposta não resolver, você pode reclamar à
          ANPD em{' '}
          <a
            href="https://www.gov.br/anpd"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#2F5D55] underline underline-offset-2"
          >
            gov.br/anpd
          </a>
          .
        </p>
      </Secao>

      <Secao titulo="9. Canal de privacidade e contato">
        <p>
          Os pedidos e as dúvidas sobre dados pessoais são atendidos pelo setor de {SETOR_PRIVACIDADE}, no
          e-mail <LinkEmail email={EMAIL_LGPD} />. Este é o canal para você e para a ANPD.
        </p>
        <p>
          Como agente de tratamento de pequeno porte, a Calmarca está dispensada de indicar um encarregado, a pessoa que a LGPD prevê para cuidar dos
          dados pessoais (Resolução CD/ANPD nº 2/2022, art. 11) e mantém este canal para atender os pedidos.
        </p>
        <p>
          Para outros assuntos, escreva para <LinkEmail email={EMAIL_CALMARCA} />.
        </p>
      </Secao>

      <Secao titulo="10. Mudanças">
        <p>
          Avisaremos mudanças relevantes por e-mail aos assinantes e no painel, com pelo menos 30 dias de antecedência
          quando afetarem direitos.
        </p>
      </Secao>
    </article>
  )
}
