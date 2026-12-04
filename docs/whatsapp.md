# Avisos pelo WhatsApp

Os avisos de agendamento saem também pelo WhatsApp, pela **API oficial da Meta**
(WhatsApp Cloud API). Os e-mails continuam iguais; o WhatsApp é um extra.

## Como funciona

- **Uma conta para todos os negócios.** A Calmarca tem um número de WhatsApp só para
  avisos. O nome de cada negócio vai dentro do texto.
- **Desligado até ter a conta.** Sem `WHATSAPP_TOKEN` e `WHATSAPP_NUMERO_ID` no servidor,
  nada é enviado e o formulário não mostra a opção.
- **Cada negócio liga o seu.** Em Painel → Negócio → "Avisos pelo WhatsApp": a chave que
  liga os avisos e o celular que recebe os avisos do negócio. Começa desligado (a Casa
  continua como está).
- **A pessoa precisa pedir.** Com os avisos ligados, o formulário mostra a caixa
  "Quero receber os avisos também pelo WhatsApp", desmarcada. Só quem marca recebe
  (regra do WhatsApp). A data do pedido fica em `clientes.whatsapp_autorizado_em`.
- **Falha não atrapalha.** Se o WhatsApp falhar, o erro vai para o log e o agendamento
  segue normal. Não há fila de reenvio para WhatsApp (o e-mail já tem).

| Quando | Cliente (se pediu) | Celular do negócio |
| --- | --- | --- |
| Novo pedido ou inscrição | pedido recebido | novo pedido |
| Negócio confirma | confirmado | — |
| Remarcação pelo cliente | remarcado | remarcado |
| Remarcação pelo negócio | remarcado | — |
| Cancelamento pelo cliente | cancelado | cancelado |
| Cancelamento pelo negócio | cancelado | — |
| Véspera (junto com o lembrete por e-mail) | lembrete | — |

O lembrete por WhatsApp sai junto com o lembrete por e-mail que deu certo; quem não tem
e-mail no cadastro não recebe lembrete.

## Custo

Mensagens de "utilidade" (avisos de agendamento) custam cerca de R$ 0,035 cada no Brasil,
cobradas em reais pela Meta. Sem mensalidade. Ex.: 200 avisos por mês ≈ R$ 7.

## Passo a passo para ligar (uma vez só)

1. Criar (ou usar) uma conta no Meta Business: business.facebook.com.
2. Em developers.facebook.com, criar um app do tipo "Empresa" e adicionar o produto WhatsApp.
3. Adicionar um número de celular **só para os avisos** (não pode estar em uso no
   WhatsApp do celular) e verificar por SMS. Nome de exibição: "Calmarca".
4. Cadastrar uma forma de pagamento na conta do WhatsApp Business.
5. Cadastrar os modelos abaixo em WhatsApp Manager → Modelos de mensagem: categoria
   **Utilidade**, idioma **Português (BR)**, nome e corpo exatamente como na tabela.
   A aprovação costuma levar de minutos a 1 dia.
6. Criar um "usuário do sistema" (Configurações do negócio → Usuários do sistema), dar
   acesso ao app e à conta do WhatsApp e gerar um **token permanente** com as permissões
   `whatsapp_business_messaging` e `whatsapp_business_management`.
7. No servidor (arquivo `.env`, nunca no chat), preencher `WHATSAPP_TOKEN` com o token e
   `WHATSAPP_NUMERO_ID` com o "Phone number ID" (WhatsApp → Configuração da API) e
   reiniciar o app.
8. No painel do negócio, ligar "Avisos pelo WhatsApp" e informar o celular do dono.

## Modelos para cadastrar na Meta

Os textos vêm de `lib/whatsapp/modelos.ts`. Ao mudar um texto lá, cadastre o novo na
Meta antes de publicar.

| Nome | Corpo |
| --- | --- |
| `calmarca_pedido_recebido` | Olá, {{1}}! {{2}} recebeu seu pedido de horário para {{3}}, às {{4}}. Você recebe a confirmação por aqui e por e-mail. Detalhes, remarcação ou cancelamento em {{5}} (link válido só para você). |
| `calmarca_agendamento_confirmado` | Olá, {{1}}! Seu horário com {{2}} em {{3}}, às {{4}}, está confirmado. Detalhes, remarcação ou cancelamento em {{5}} (link válido só para você). |
| `calmarca_agendamento_remarcado` | Olá, {{1}}! Seu horário com {{2}} mudou para {{3}}, às {{4}}. Detalhes, remarcação ou cancelamento em {{5}} (link válido só para você). |
| `calmarca_agendamento_cancelado` | Olá, {{1}}! Seu horário com {{2}} em {{3}}, às {{4}}, foi cancelado. Para marcar de novo, acesse {{5}} quando quiser. |
| `calmarca_lembrete_vespera` | Olá, {{1}}! Lembrete: amanhã você tem horário com {{2}}, {{3}}, às {{4}}. Precisa remarcar ou cancelar? Use o link {{5}} com antecedência. |
| `calmarca_dono_novo_pedido` | Aviso de {{1}}: novo pedido de horário pelo site. Cliente: {{2}}, telefone {{3}}. Data: {{4}}, às {{5}}. |
| `calmarca_dono_remarcado` | Aviso de {{1}}: {{2}} (telefone {{3}}) remarcou o horário para {{4}}, às {{5}}. |
| `calmarca_dono_cancelado` | Aviso de {{1}}: {{2}} (telefone {{3}}) cancelou o horário de {{4}}, às {{5}}. |

Exemplos para a Meta (ela pede um valor de exemplo para cada {{n}}): nome "Ana",
negócio "Estúdio Luz", data "sexta-feira, 11 de dezembro", hora "14:30", link
"https://agenda.mtrm.tech/estudio-luz/agendamento/abc123", telefone "(31) 99999-8888".
