// Política de privacidade da Calmarca (a plataforma), a partir do rascunho aprovado
// pelo Marco em 04/12/2026. Versão provisória até a revisão do advogado. Ela não
// substitui a página /privacidade de cada negócio, que é a dos clientes dele.
// Ao mudar o texto, mude VERSAO_TERMOS e DATA_TERMOS em lib/termos/versao.ts.
import { PRAZO_EXCLUSAO_DIAS } from '@/lib/negocio/encerramento'
import { EMAIL_CALMARCA, EMAIL_LGPD } from '@/lib/termos/versao'
import { LinkEmail, Lista, Secao, Tabela, Titulo, Versao } from '../_partes'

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
          colunas={['Quem são as pessoas', 'Quem decide sobre os dados (controlador)', 'Papel da Calmarca']}
          linhas={[
            ['Profissionais e equipes que assinam a Calmarca', 'Calmarca', 'Controladora'],
            [
              'Clientes que agendam ou se inscrevem pela página de um negócio',
              'O negócio que atende o cliente',
              'Operadora: segue as instruções do negócio',
            ],
          ]}
        />
        <p>
          Se você é cliente de um negócio, a página de privacidade dele (no endereço agenda.mtrm.tech/nome-do-negócio/privacidade)
          diz quem é o responsável e como pedir seus dados. Se você escrever para a Calmarca, encaminharemos o pedido
          ao negócio.
        </p>
      </Secao>

      <Secao titulo="2. Dados dos assinantes que tratamos">
        <Tabela
          colunas={['Dado', 'Para quê', 'Base legal (LGPD, art. 7º)', 'Por quanto tempo']}
          linhas={[
            [
              'Nome e e-mail de quem acessa o painel, e a data e a versão em que aceitou estes textos',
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
              'Situação da assinatura e datas de pagamento: pelo prazo exigido pela lei fiscal',
            ],
            [
              'Registros de acesso (data, hora, endereço IP)',
              'Segurança e cumprimento do Marco Civil da Internet (art. 15)',
              'Obrigação legal',
              '6 meses',
            ],
            ['Mensagens trocadas com o suporte', 'Atender o pedido', 'Legítimo interesse (inciso IX)', '2 anos'],
          ]}
        />
        <p>
          Não usamos os dados dos assinantes para publicidade de terceiros e não vendemos dados. Podemos mandar
          novidades da Calmarca por e-mail; você pode deixar de recebê-las a qualquer momento pelo link no rodapé da
          mensagem.
        </p>
      </Secao>

      <Secao titulo="3. Dados dos clientes dos negócios">
        <p>
          Como operadora, tratamos esses dados só para fazer a agenda funcionar e só pelas regras do Anexo A dos Termos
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
            atendimento) ou até o fim da conta do negócio, o que vier primeiro.
          </li>
          <li>
            <strong>Separação:</strong> cada negócio só vê os próprios clientes; o banco de dados bloqueia o acesso
            cruzado.
          </li>
        </Lista>
      </Secao>

      <Secao titulo="4. Com quem compartilhamos (fornecedores)">
        <Tabela
          colunas={['Fornecedor', 'O que faz', 'Onde guarda', 'Recebe dados de']}
          linhas={[
            ['Hostinger', 'Servidor onde ficam o site e o banco de dados', 'Estados Unidos', 'Assinantes e clientes'],
            [
              'Resend',
              'Envio e recebimento de e-mails',
              'Estados Unidos',
              'Assinantes e clientes (endereço e texto da mensagem)',
            ],
            ['Google Drive', 'Cópias de segurança criptografadas', 'Estados Unidos', 'Assinantes e clientes'],
            ['Asaas', 'Cobrança da assinatura (Pix, cartão, boleto)', 'Brasil', 'Só assinantes'],
            [
              'Meta (WhatsApp)',
              'Avisos de agendamento por WhatsApp, só quando o negócio liga essa opção',
              'Estados Unidos',
              'Clientes que escolhem receber avisos por WhatsApp (telefone e texto do aviso)',
            ],
          ]}
        />
        <p>
          Todos tratam os dados apenas para prestar esse serviço à Calmarca. Também podemos entregar dados a
          autoridades quando a lei ou uma ordem judicial exigir.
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
          Se houver um incidente que possa trazer risco relevante, comunicaremos a ANPD e as pessoas afetadas em até 3
          dias úteis, como exige a Resolução CD/ANPD nº 15/2024. Quando envolver clientes de um negócio, avisaremos
          antes o negócio, que é o controlador, e o ajudaremos a fazer a comunicação.
        </p>
      </Secao>

      <Secao titulo="7. Cookies">
        <p>
          Só usamos cookies necessários: o de login no painel, o que lembra qual negócio está aberto no painel e o que
          mantém aberto o histórico do cliente por 1 hora. Não usamos cookies de rastreamento nem de publicidade. Se
          isso mudar (por exemplo, com uma ferramenta de estatísticas), esta política será atualizada antes.
        </p>
      </Secao>

      <Secao titulo="8. Seus direitos">
        <p>
          Você pode pedir, sem custo: confirmação de que tratamos seus dados, acesso, correção, cópia (portabilidade),
          informação sobre compartilhamento, exclusão de dados tratados com consentimento e revisão de decisões
          automatizadas (não tomamos nenhuma). Respondemos em até 15 dias. Se não ficar satisfeito, você pode reclamar à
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

      <Secao titulo="9. Encarregada e contato">
        <p>
          Encarregada pelo tratamento de dados pessoais: Luciene Oliveira. Contato: <LinkEmail email={EMAIL_LGPD} />.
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
