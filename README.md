# Calmarca — Agenda online para quem cuida

Sistema de agendamento online para vários negócios (SaaS), com foco em terapeutas e espaços de
bem-estar, em [calmarca.com](https://calmarca.com). Cada negócio tem o próprio endereço (`calmarca.com/<nome-do-negocio>`), a própria
identidade (nome, logo, cor, ícone, textos e como chama quem atende e quem é atendido), painel
próprio e dados separados no banco. Inclui fluxo público de agendamento em 3 passos, eventos com
vagas, portal de quem atende, painel administrativo e e-mails automáticos.

A **Casa de Vó Sebastiana** é o negócio nº 1: a identidade dela (logo, Azul Sereno, "médium" e
"consulente", textos) é só dado dela no banco, e as imagens ficam em
`public/negocios/casa-vo-sebastiana/` (material de marca original em `docs/marcas/casa-vo-sebastiana/`).
O endereço raiz, sem nome de negócio, abre o negócio padrão (`NEGOCIO_PADRAO_ID`, hoje a Casa).

---

### Marca: o que é da Calmarca e o que é de cada negócio

| Da Calmarca (igual para todos) | De cada negócio (painel › Informações do negócio) |
| --- | --- |
| Verde #2F5D55 e tons (`COR_CALMARCA`, `app/globals.css`) | Cor principal (os tons saem dela, com conferência de contraste) |
| Logo e ícone da Calmarca, a "folha que confirma" (`public/icones`) | Ícone próprio, ou gerado do logo (`/api/icone/<id>`) |
| Fontes Inter e Playfair Display | Logo, imagem de compartilhamento (ou a gerada em `/api/compartilhar/<id>`) |
| Login, e-mail do link de acesso, menu do painel | Nome, forma curta, artigo, apresentação, segmento, título da aba |
| Endereço que não existe, erro geral, alertas do servidor | Termos de quem atende e de quem é atendido, despedidas dos e-mails |

Código: `lib/negocio/cores.ts`, `lib/negocio/calmarca.ts` e `lib/negocio/identidade.ts`. O código
não conhece a Casa: nada de nome, cor ou imagem dela fica fixo fora do banco.

---

## Stack

| Camada | Tecnologia |
|--------|-----------|
| Framework | Next.js 16 (App Router) + React 19 + TypeScript |
| Estilo | Tailwind CSS + shadcn/ui (Radix UI) |
| Banco de dados | Postgres 17 self-hosted (Docker) + Drizzle ORM |
| Autenticação | Auth.js (NextAuth v5) — Magic Link via Resend |
| E-mails | Resend (login, confirmações, lembretes, cancelamentos e avisos ao negócio e a quem atende) |
| Deploy | Docker Compose self-hosted (app + Postgres + cron + backup), atrás do Traefik em produção (Caddy opcional para servidor dedicado) |
| Datas | date-fns + date-fns-tz (America/Sao_Paulo) |
| Calendário | react-day-picker |
| Ícones | Lucide React |

> Projeto migrado do Supabase (banco gerenciado + Auth) para esta stack self-hosted, partindo de uma base nova (sem importação de dados). A fonte de verdade do schema é `lib/db/schema.ts` + `drizzle/`.

---

## Funcionalidades

> Estado em 05/12/2026. Detalhes de operação (remetentes, chamados, saúde, logs, backups) em
> `docs/operacao.md`; privacidade e LGPD em `docs/lgpd.md`.

### Página da Calmarca (`calmarca.com`)
- Página de apresentação (`/calmarca`, raiz de calmarca.com) com planos (`lib/cobranca/planos.ts`),
  perguntas frequentes e **lista de espera**, com caixa opcional "novidades por e-mail" (consentimento
  com data, selo no painel). Inscrições aparecem em Negócios (plataforma) e geram aviso por e-mail.
- Aviso de cookies: a análise de uso (PostHog, servidores na Europa) só grava a sessão depois do aceite,
  com todos os textos escondidos na gravação. Nas páginas dos negócios, ela só conta as etapas do agendamento, sem cookies.
- **Termos de uso** (`/termos`) e **Privacidade** (`/termos/privacidade`) da plataforma (versão
  provisória até a revisão do advogado). Canal "Privacidade e Proteção de Dados da Calmarca",
  `lgpd@calmarca.com`, sem nome de pessoa.
- **Relatar problema** (`/suporte`): qualquer visitante ou cliente abre um chamado, com imagem
  opcional. Link no rodapé da página da Calmarca e das páginas dos negócios (nunca na Casa).

### Área pública de cada negócio (`calmarca.com/<nome-do-negocio>`)
- **Fluxo de agendamento em 3 passos** (pensado para o celular), com os **próximos horários livres**
  já na primeira tela:
  1. Escolher data — calendário (dias com horários ativos, até 60 dias)
  2. Escolher horário — horários livres do dia
  3. Preencher dados — nome, telefone, e-mail (obrigatório, é o canal de contato), observações e a
     **autorização de uso dos dados** (obrigatória quando o pedido revela dado sensível pela LGPD,
     como saúde ou religião; a data fica em `clientes.consentimento_em`)
- **Página do agendamento** por link público (token, sem login), com endereço, mapa, orientações e
  contato do negócio; depois de confirmado, **adicionar à agenda** (Google ou arquivo `.ics`).
- **Remarcação** e **cancelamento** pelo próprio cliente, no link (até 3 remarcações por dia;
  eventos não remarcam).
- **Eventos com vagas** (rodas, workshops) com inscrição na mesma página.
- **Privacidade do negócio** (`/privacidade`) — o negócio é o controlador e a Calmarca, a operadora.
  Responsável e contato vêm da tela "Informações do negócio" (nome de setor, não de pessoa).
- **Meus agendamentos** (`/historico`) — o cliente recebe um link de acesso por e-mail (1 hora), vê os
  próprios dados e agendamentos e **pede correção ou exclusão** dos dados (tabela `pedidos_dados`).
- Endereço que não existe dentro de um negócio (`/<nome>/xyz`) mostra a página de erro com a identidade visual dele.

### Painel do negócio (login por link no e-mail, sem senha)
- No celular, **barra inferior** com Início, Agendamentos, Horários e Mais.
- **Visão geral** com números do dia, da semana e do mês, cartão **Seu link**, **Primeiros passos**
  (some quando a agenda está pronta) e aviso de pedidos sobre dados em aberto.
- **Agendamentos** com "Aguardando você" no topo e "Mais ações": confirmar (avisa o cliente), marcar
  como realizado (a partir do dia) ou "não compareceu", cancelar com motivo, mudar data ou horário
  (avisa o cliente), abrir conversa no WhatsApp (link `wa.me`) e apagar.
- **Horários de atendimento** por faixa (por exemplo, das 9h às 12h e das 14h às 18h em cada dia) e
  bloqueio de datas ou horários.
- **Eventos**, **clientes**, **profissionais** (com agenda separada por profissional nos planos que
  incluem) e **Mural de recados**; portal de quem atende em `/portal/<token>`.
- **Informações do negócio** — identidade (nome, logo, cor, ícone, textos, como chamar quem atende e
  quem é atendido), endereço, mapa, contato, orientações, política de cancelamento, responsável pelos
  dados e termos de quem atende.
- **Pedidos sobre dados** (`/admin/pedidos-dados`) — pedidos dos clientes, com prazo de 15 dias e
  "marcar como atendido".
- **Exportar dados** em planilha (agendamentos, clientes, profissionais, eventos).
- **Assinatura** (Asaas, em modo de teste até o lançamento pago): mensalidade com mais de 15 dias de
  atraso deixa só Assinatura, Exportar dados e Relatar problema. Fim da conta: 30 dias para exportar,
  exclusão automática de tudo 90 dias após o fim da conta (`lib/negocio/encerramento.ts`, `lib/negocio/exclusao.ts`).
- **Limites dos planos** (`lib/cobranca/planos.ts`, `lib/negocio/limites.ts`): Solo e Fundador com 1
  vaga de profissional e 2 acessos ao painel; Espaço com 5 vagas e 10 acessos, e cada vaga extra custa
  R$ 19,90 por mês, até 15 no total (o painel pede confirmação e a mensalidade muda no Asaas). Quem
  atende entra pelo próprio link e não ocupa acesso. Negócio sem assinatura (como a Casa) não tem limite.
- **Relatar problema** (`/admin/suporte`) — o dono abre chamados e acompanha os seus.
- Aceite dos termos no primeiro acesso (`/admin/aceite`, data e versão).

### Painel da plataforma (só `ADMIN_EMAILS`)
- **Negócios** — convites (entrada só por convite até o lançamento), lista de espera e troca de negócio.
- **Painel de produto** (`/admin/indicadores`) — agendamentos feitos pelos clientes por semana (o
  indicador principal), ativação, funil dos clientes, retenção de 8 semanas, receita e páginas mais
  vistas (partes do PostHog com cache de 15 min).
- **Chamados de suporte** (`/admin/suporte`) — todos os chamados, com resposta e situação.
- **Saúde do sistema** (`/admin/saude`) — erros registrados (tabela `erros_sistema`), com aviso por
  e-mail a cada erro novo. Um vigia externo (GitHub Actions, a cada 10 min) abre um aviso se o site cair.

### Comunicação por e-mail
- Remetentes: a Calmarca e os negócios dela enviam de `contato@calmarca.com` (com o nome do negócio);
  a resposta vai para o contato do negócio. O suporte envia como "Suporte Calmarca"
  (`suporte@calmarca.com`). Só a Casa segue com `EMAIL_FROM`. Tabela completa em `docs/operacao.md`.
- **Pedido recebido** — ao criar um agendamento ou inscrição; diz que ainda falta a confirmação do negócio
- **Confirmado** — quando o negócio confirma no painel, com cartão de data
- **Alteração** — quando o negócio muda a data ou o horário, ou o cliente remarca
- **Lembrete** — na véspera (a partir das 09:00 BRT) para agendamentos confirmados; para eventos, `lembrete_horas` antes
- **Cancelamento** — enviado ao cliente quando ele ou o negócio cancela (com o motivo, se o negócio informar)
- Os e-mails ao cliente levam endereço, mapa, contato e orientações da tela "Informações do negócio"
- **Avisos ao negócio** — novos agendamentos, inscrições, cancelamentos e pedidos sobre dados
- **Aviso a quem atende** — quando um atendimento é atribuído a um profissional com e-mail cadastrado
- Falhas de envio vão para a fila `email_queue` e o cron reenvia (até 3 tentativas, validade de 48h)
- Registros de e-mail (`logs_email` e fila resolvida) são apagados depois de 90 dias
- `lgpd@calmarca.com` e `contato@calmarca.com` não têm caixa: o Resend recebe e repassa ao e-mail da
  Calmarca (`calmarca.agenda@gmail.com`).
- **Avisos da plataforma** — lista de espera, chamados, erros do sistema e alertas do servidor vão
  sempre para o e-mail oficial da Calmarca (`calmarca.agenda@gmail.com`, `EMAIL_CALMARCA` em
  `lib/termos/versao.ts`), nunca para `ADMIN_EMAILS` ou `ADMIN_EMAIL_NOTIFICACOES`.
- Novidades por e-mail só para quem aceitou, pelos Broadcasts do Resend (com descadastro).

> WhatsApp: os avisos pela API oficial da Meta estão prontos no código, mas desligados até a Calmarca
> ter um número próprio (`docs/whatsapp.md`). Os botões "Abrir WhatsApp" do painel são links `wa.me`.

---

## Pré-requisitos

- Node.js 22+
- Docker e Docker Compose
- Conta no [Resend](https://resend.com) (gratuita) com **domínio verificado** — magic link de login e todos os e-mails do sistema

---

## Configuração Local

### 1. Instalar dependências

```bash
cd casa-vo-sebastiana
npm install
```

### 2. Variáveis de ambiente

Copie o arquivo de exemplo e preencha os valores:

```bash
cp .env.example .env
```

Os campos mais importantes (ver `.env.example` para a lista completa e comentada):

```bash
# ─── Postgres / Docker Compose ──────────────────────────────────
POSTGRES_USER=app
POSTGRES_PASSWORD=              # escolha uma senha
POSTGRES_DB=casa_vo_sebastiana
# IMPORTANTE: a senha aqui precisa ser IDÊNTICA a POSTGRES_PASSWORD acima —
# env_file não faz substituição de variável, as duas não se sincronizam sozinhas.
DATABASE_URL=postgres://app:MESMA_SENHA_ACIMA@postgres:5432/casa_vo_sebastiana
# Recomendado em produção: o site com o usuário app_web, sem superusuário
# (docker/postgres/usuario-app.sql). Aí DATABASE_URL usa app_web e a senha dele, e
# MIGRATE_DATABASE_URL fica com a linha acima (usuário app), para as migrações.

# ─── Autenticação (Auth.js) ─────────────────────────────────────
AUTH_SECRET=                    # gere com: npx auth secret
AUTH_URL=http://localhost:3000  # URL pública do site
RESEND_API_KEY=re_...
AUTH_EMAIL_FROM=Calmarca <login@seudominio.com.br>

# ─── E-mails do sistema ─────────────────────────────────────────
EMAIL_FROM=Casa <contato@seudominio.com.br>   # só a Casa; o nome é trocado pelo do negócio em cada e-mail
EMAIL_FROM_CALMARCA=            # opcional: vazio = Calmarca <contato@calmarca.com>
#   # vazio = usa AUTH_EMAIL_FROM
EMAIL_REPLY_TO=                 # opcional
ADMIN_EMAIL_NOTIFICACOES=       # só a Casa: quem recebe os avisos de agendamentos/cancelamentos dela (vírgula)

# ─── Cron / Admin ───────────────────────────────────────────────
CRON_SECRET=                    # gere com: openssl rand -hex 32
ADMIN_EMAILS=                   # emails autorizados a acessar /admin, separados por vírgula
NEXT_PUBLIC_BASE_URL=http://localhost:3000
```

### 3. Banco de dados

**Opção A — Docker Compose (recomendado, sobe tudo junto):**

```bash
docker compose up -d --build
docker compose run --rm migrate
```

> A imagem de produção do `app` não inclui o `drizzle-kit`; as migrations rodam no serviço `migrate` (perfil `tools`, não sobe com `docker compose up`).

**Opção B — Postgres local avulso, para rodar `npm run dev` fora do Docker:**

```bash
docker run -d --name pg-dev -e POSTGRES_USER=app -e POSTGRES_PASSWORD=SUA_SENHA \
  -e POSTGRES_DB=casa_vo_sebastiana -p 5432:5432 postgres:17-alpine

DATABASE_URL=postgres://app:SUA_SENHA@localhost:5432/casa_vo_sebastiana npm run db:migrate
# (se MIGRATE_DATABASE_URL estiver definida no ambiente, as migrações usam ela)
```

Em ambas as opções, depois de migrar, popule a grade de horários padrão (terça a sábado ativos; domingo e segunda criados inativos — o admin ativa os que quiser; o seed é idempotente):

```bash
# Opção A (Docker Compose):
docker compose exec -T postgres psql -U app -d casa_vo_sebastiana < drizzle/seed.sql

# Opção B (Postgres avulso):
psql "$DATABASE_URL" -f drizzle/seed.sql
```

### 4. Rodar localmente

Com o Postgres já de pé (Opção B acima):

```bash
npm run dev
```

Acesse: http://localhost:3000

Ou, para rodar tudo via Docker (mais próximo de produção):

```bash
docker compose up -d --build
```

Acesse: https://localhost (certificado local automático do Caddy)

---

## Variáveis de Ambiente — Referência Completa

| Variável | Obrigatória | Descrição |
|----------|-------------|-----------|
| `DATABASE_URL` | Sim | Connection string do Postgres usada pela aplicação |
| `MIGRATE_DATABASE_URL` | Não | Connection string das migrações (usuário dono das tabelas). Vazia = usa `DATABASE_URL`. Necessária quando o site usa o `app_web` (`docker/postgres/usuario-app.sql`) |
| `RESEND_WEBHOOK_SECRET` | Não | "Signing secret" do webhook do Resend: o repasse do e-mail de contato só aceita avisos assinados |
| `POSTGRES_USER` / `POSTGRES_PASSWORD` / `POSTGRES_DB` | Sim | Credenciais do container Postgres — a senha precisa bater com a de `DATABASE_URL` (ou de `MIGRATE_DATABASE_URL`, quando o site usa o `app_web`) |
| `AUTH_SECRET` | Sim | Chave de assinatura das sessões JWT do Auth.js |
| `AUTH_URL` | Sim | URL pública do site — evita links quebrados atrás de proxy |
| `RESEND_API_KEY` | Sim | API key do Resend — magic link de login e e-mails do sistema |
| `AUTH_EMAIL_FROM` | Sim | Remetente do e-mail de login — o domínio precisa estar **verificado no Resend**, senão o envio do magic link falha |
| `DOMAIN` | Sim em produção | Domínio público do site, usado pelo Traefik (`Host(${DOMAIN})`) ou pelo Caddy; `localhost` para testes locais |
| `COMPOSE_FILE` | Em produção | `docker-compose.yml:docker-compose.traefik.yml` para publicar via Traefik (VPS atual); omitir para usar o Caddy |
| `EMAIL_FROM` | Não | Remetente dos e-mails do negócio padrão, a Casa (domínio verificado no Resend). Vazio = usa `AUTH_EMAIL_FROM` |
| `EMAIL_FROM_CALMARCA` | Não | Remetente da Calmarca e dos negócios dela (login, confirmações, lembretes, avisos). Vazio = `Calmarca <contato@calmarca.com>` |
| `EMAIL_REPLY_TO` | Não | Endereço que recebe as respostas dos clientes da Casa. Nos outros negócios, as respostas vão para o contato do negócio ou, sem ele, para o e-mail da Calmarca |
| `CRON_SECRET` | Sim | Token para autenticar chamadas do cron (mínimo 32 caracteres) |
| `ADMIN_EMAILS` | Não | Lista de e-mails autorizados no `/admin`, separados por vírgula. Vazio = só os e-mails de `ADMIN_EMAIL_NOTIFICACOES`; os dois vazios = ninguém entra |
| `ADMIN_EMAIL_NOTIFICACOES` | Não | Só da Casa: e-mails (separados por vírgula) que recebem os avisos de novos agendamentos, inscrições e cancelamentos dela. Os avisos da Calmarca vão para o e-mail oficial dela |
| `ALERTA_PARA` / `ALERTA_DE` | Não | Só para os alertas do servidor (`scripts/alerta.sh`): destino e remetente. Vazios = `calmarca.agenda@gmail.com` e `Monitoramento Calmarca <contato@calmarca.com>` |
| `NEXT_PUBLIC_BASE_URL` | Sim | Endereço da Calmarca (`https://calmarca.com`): login, painel, termos, páginas dos negócios e links nos e-mails |
| `URL_NEGOCIO_PADRAO` | Não | Endereço do negócio padrão, que abre na raiz dele (`https://agenda.mtrm.tech`, a Casa). Com ele, a raiz de `NEXT_PUBLIC_BASE_URL` abre a página da Calmarca. Vazio = um endereço só |
| `DOMINIO_CALMARCA` | Não | Domínio do router da Calmarca no Traefik. Vazio = `calmarca.com` |
| `MAX_AGENDAMENTOS_MES` | Não | Máximo de agendamentos por cliente (telefone) no mês. Vazio = sem limite |
| `NEGOCIO_PADRAO_ID` | Não | Negócio atendido por este servidor (id da tabela `negocios`). Vazio = a Casa de Vó Sebastiana (negócio nº 1) |

O app confere a configuração ao subir (`instrumentation.ts`): sem `DATABASE_URL` ou `AUTH_SECRET`
ele não inicia em produção (o deploy volta para a versão anterior); as demais faltas geram aviso no log.

---

## Banco de Dados

### Postgres self-hosted

O banco roda em container Docker (`postgres:17-alpine`), na rede interna do Compose — **nunca exposto à internet**. Schema e migrations vivem em `lib/db/schema.ts` (Drizzle) + `drizzle/*.sql` (gerado pelo `drizzle-kit`, com extensões/constraint/triggers complementados manualmente onde o DSL do Drizzle não alcança).

Comandos úteis:
```bash
npm run db:generate   # gera uma nova migration a partir de mudanças em lib/db/schema.ts
npm run db:migrate    # aplica migrations pendentes
npm run db:studio     # abre o Drizzle Studio (explorador de dados no navegador)
```

### Negócios (preparação para SaaS)

Todas as tabelas de dados têm a coluna `negocio_id`, ligada à tabela `negocios`. A Casa de Vó
Sebastiana é o negócio nº 1 (`00000000-0000-4000-8000-000000000001`, criado na migração 0008),
e os dados que já existiam passaram a ser dela.

- **Toda consulta filtra pelo negócio atual** (`doNegocio(tabela)` em `lib/negocio/contexto.ts`)
  e toda gravação informa `negocioId: negocioDaConsulta()`. A coluna não tem valor padrão: esquecer o
  negócio numa gravação vira erro, em vez de gravar no negócio errado.
- **Dois endereços** (`lib/negocio/dominios.ts`): `calmarca.com` abre na raiz a página da Calmarca e também
  o login, o painel, os termos e as páginas de cada negócio; `agenda.mtrm.tech` (`URL_NEGOCIO_PADRAO`)
  continua abrindo a Casa na raiz. Os links antigos seguem funcionando: em `agenda.mtrm.tech`, painel,
  login, termos, `/calmarca` e páginas de outros negócios levam para `calmarca.com`; em `calmarca.com`,
  as páginas da Casa sem nome (`/agendar`...) levam para `agenda.mtrm.tech`; `www.calmarca.com` leva
  para `calmarca.com`. Só GET e HEAD mudam de endereço.
- **Endereço de cada negócio:** `calmarca.com/<slug>/...` abre as páginas públicas daquele
  negócio (agendar, agendamento, histórico, profissionais, privacidade). O `proxy.ts` tira o slug do
  caminho e o passa no cabeçalho `x-negocio-slug` (`lib/negocio/rotas.ts`); o que vier de fora
  nesse cabeçalho é descartado. Sem slug vale o negócio padrão (`NEGOCIO_PADRAO_ID`, ou o negócio nº 1),
  então os endereços de hoje não mudam. Slug desconhecido ou negócio desativado dá 404. O painel
  (`/admin`) continua sendo só do negócio padrão.
- **Negócio atual** (`negocioAtual()` em `lib/negocio/atual.ts`): o de um trecho `comNegocio()`
  (cron, testes), senão o do endereço, senão o padrão. Ele vai para o banco em cada consulta
  (`app.negocio_id`); `doNegocio()` e `negocioDaConsulta()` leem esse mesmo valor no banco.
- **Links:** nas telas, `LinkNegocio` e `useCaminho()` (`components/negocio/`) mantêm o `/<slug>`;
  no servidor, `caminhoDoNegocio()`; nos e-mails, `urlDoNegocio()`.
- **Identidade:** nome, forma curta e artigo ("pela Casa", "no Estúdio Luz"), descrição, segmento,
  título, despedida dos e-mails, dado sensível revelado pelo agendamento e logo ficam na tabela
  `negocios` (migração 0010) e chegam às telas por `useIdentidade()` e aos e-mails por
  `InfoCasa.identidade`. As frases usam `referencias()` (`lib/negocio/identidade.ts`). Sem logo, as
  páginas mostram o nome. A Casa recebeu os textos que já estavam fixos no site.
- **Cron:** passa por cada negócio ativo com `comNegocio(id, ...)`, usando os dados e as
  informações (endereço, contato) de cada um nos e-mails.
- **Unicidades valem dentro do negócio:** telefone do cliente, grade de horários, bloqueios e a
  trava contra dois agendamentos no mesmo horário. Dois negócios podem atender no mesmo horário.
- **Segunda barreira no banco (RLS):** a migração 0009 liga o Row Level Security do Postgres nas
  tabelas com `negocio_id`. Toda consulta do sistema (`lib/db/isolamento.ts`) roda numa transação
  com o papel `app_negocio` e `app.negocio_id` = negócio atual, e esse papel só lê e só grava
  linhas desse negócio. Se um filtro for esquecido no código, o banco barra. Sem negócio definido,
  nada aparece.
- **Operação geral:** leituras e manutenção que valem para a plataforma toda (cron, lista de
  negócios, logo e ícone, membros, limites, chamados) rodam dentro de `comoOperacaoGeral(...)`, sem a barreira.
  Use só para isso.
- `__tests__/db/isolamento-negocios.integration.test.ts` cria um segundo negócio e confere que
  nenhum dado de um aparece no outro.

### Tabelas

Além das colunas listadas, todas as tabelas abaixo têm `negocio_id` (UUID, obrigatório).

#### `clientes`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| `id` | UUID PK | Identificador único |
| `nome` | TEXT | Nome completo |
| `telefone` | TEXT | Telefone E.164 (+5511999999999), único dentro do negócio |
| `email` | TEXT | E-mail (obrigatório nos pedidos novos; cadastros antigos podem não ter) |
| `consentimento_em` | TIMESTAMPTZ | Quando a pessoa marcou a autorização de uso dos dados |
| `notas` | TEXT | Observações internas |
| `criado_em` | TIMESTAMPTZ | Data de criação |
| `atualizado_em` | TIMESTAMPTZ | Atualizado automaticamente por trigger |

#### `grade_horarios`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| `id` | UUID PK | |
| `dia_semana` | SMALLINT | 0=Dom … 6=Sáb |
| `hora_inicio` | TIME | Ex: 09:00 |
| `hora_fim` | TIME | Ex: 09:30 |
| `ativo` | BOOLEAN | Se o slot está habilitado |

#### `datas_bloqueadas`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| `id` | UUID PK | |
| `data_bloqueada` | DATE | Data do bloqueio |
| `hora_inicio` | TIME (nullable) | NULL = dia inteiro bloqueado |
| `hora_fim` | TIME (nullable) | |
| `motivo` | TEXT | Motivo opcional |

#### `agendamentos`
| Coluna | Tipo | Descrição |
|--------|------|-----------|
| `id` | UUID PK | |
| `cliente_id` | UUID FK | Referência a `clientes` |
| `data_agendada` | DATE | Data da consulta |
| `hora_inicio` | TIME | Horário de início |
| `hora_fim` | TIME | Horário de fim |
| `status` | ENUM | `pendente`, `confirmado`, `cancelado`, `realizado`, `nao_compareceu` |
| `notas` | TEXT | Observações do cliente |
| `motivo_cancelamento` | TEXT | Preenchido ao cancelar |
| `token_publico` | TEXT UNIQUE | Token hex-48 para links públicos sem login |
| `lembrete_enviado` | BOOLEAN | Controle de idempotência do cron |
| `criado_em` | TIMESTAMPTZ | |
| `atualizado_em` | TIMESTAMPTZ | Auto-atualizado por trigger |

> **Constraint anti-double-booking:** exclusion constraint GIST impede agendamentos sobrepostos com status `pendente` ou `confirmado` (exceto agendamentos de evento, que têm capacidade > 1). Erro Postgres `23P01` é capturado (via `lib/db/errors.ts`) e exibe mensagem amigável ao usuário.

#### `logs_email`
Histórico dos e-mails enviados ao cliente (avisos ao negócio e a quem atende não entram).

| Coluna | Tipo | Descrição |
|--------|------|-----------|
| `id` | UUID PK | |
| `agendamento_id` | UUID FK | |
| `evento` | ENUM | `confirmacao_agendamento`, `lembrete_24h`, `cancelamento` |
| `para_email` | TEXT | Destinatário |
| `assunto` | TEXT | Assunto enviado |
| `id_mensagem_provedor` | TEXT | ID do e-mail no Resend |
| `status` | ENUM | `enviado`, `falhou` |
| `mensagem_erro` | TEXT | Detalhes em caso de falha |

#### `email_queue`
E-mails que falharam, reenviados pelo cron: `destinatarios` (vírgula), `assunto`, `texto`, `html`, `tipo` (`confirmacao`, `lembrete_24h`, `cancelamento`, `admin`, `medium`), `tentativas`/`max_tentativas`, `status` (`pendente`, `enviado`, `falhou`) e `proximo_retry`.

### Autorização — aplicação e banco (RLS)

A autorização tem duas camadas. No banco, o Row Level Security (migração 0009 e seguintes) separa os dados por negócio
(ver "Segunda barreira no banco (RLS)" acima): cada negócio só lê e só grava as próprias linhas. Quem pode
fazer o quê é decidido na camada de aplicação:
- `proxy.ts` protege `/admin/*` (sessão Auth.js válida + `ADMIN_EMAILS`).
- Cada Server Action de mutação em `lib/actions/*` chama `verificarAdmin()` (`lib/auth/admin.ts`) antes de tocar o banco.
- Rotas públicas (agendamento, cancelamento, portal de quem atende via token) não exigem sessão: quem pode agir é decidido pelo token (`token_publico`/`token_acesso`). A busca roda dentro do negócio do endereço, com o RLS valendo como nas demais consultas.

---

## Arquitetura

### Mapa de Rotas

| Rota | Tipo | Descrição |
|------|------|-----------|
| `/` | Server Component | Em calmarca.com, a página da Calmarca; em agenda.mtrm.tech, a Casa (negócio padrão). Com `/<nome>` antes, cada rota abaixo vale para aquele negócio |
| `/calmarca` | Server Component | Página da Calmarca com lista de espera |
| `/termos`, `/termos/privacidade` | Server Component | Termos de uso e privacidade da Calmarca |
| `/suporte` | Server Component | Relatar problema (chamado público) |
| `/agendar` | Server Component | Passo 1 — calendário e próximos horários livres (`dynamic = 'force-dynamic'`) |
| `/agendar/[data]` | Server Component | Passo 2 — horários livres do dia |
| `/agendar/confirmar` | Server Component | Passo 3 — formulário |
| `/agendar/eventos` | Server Component | Lista de eventos com inscrição aberta (`force-dynamic`) |
| `/agendar/eventos/[id]` | Server Component | Inscrição em um evento |
| `/agendamento/[token]` | Server Component | Detalhe público (sem login) |
| `/agendamento/[token]/remarcar` | Server Component | Remarcação pelo cliente |
| `/agendamento/[token]/cancelar` | Client Component | Confirmação de cancelamento |
| `/agendamento/[token]/agenda` | Route Handler | Arquivo `.ics` para adicionar à agenda |
| `/historico` | Server Component | Meus agendamentos — pede o link por e-mail ou mostra dados e agendamentos, com pedido de correção ou exclusão |
| `/historico/acesso` | Route Handler | Destino do link do e-mail: valida o token, grava o cookie e redireciona |
| `/privacidade` | Server Component | Política de privacidade do negócio (LGPD) |
| `/portal/[token]` | Server Component | Portal de quem atende (assumir/liberar agendamentos, mural de recados) |
| `/auth/login` | Client Component | Login (link de acesso via Auth.js) |
| `/api/auth/[...nextauth]` | API Route | Rotas nativas do Auth.js (signin, callback, session, csrf…) |
| `/admin` | Server Component | Visão geral (protegido) |
| `/admin/aceite` | Server Component | Aceite dos termos no primeiro acesso |
| `/admin/agendamentos` | Server Component | Lista com filtros |
| `/admin/disponibilidade` | Server Component | Horários de atendimento por faixa e bloqueios |
| `/admin/clientes` | Server Component | Lista de clientes |
| `/admin/profissionais` | Server Component | Cadastro de profissionais |
| `/admin/eventos` | Server Component | Cadastro/edição de eventos recorrentes |
| `/admin/recados` | Server Component | Mural de recados para profissionais |
| `/admin/negocio` | Server Component | Informações do negócio |
| `/admin/pedidos-dados` | Server Component | Pedidos sobre dados dos clientes |
| `/admin/exportar` | Server Component | Exportar dados em planilha (`/admin/exportar/[planilha]`) |
| `/admin/assinatura` | Server Component | Assinatura (Asaas) |
| `/admin/suporte` | Server Component | Relatar problema (dono) ou Chamados de suporte (plataforma) |
| `/admin/negocios` | Server Component | Negócios, convites e lista de espera (plataforma) |
| `/admin/indicadores` | Server Component | Painel de produto (plataforma) |
| `/admin/saude` | Server Component | Saúde do sistema (plataforma) |
| `/api/cron/lembretes` | API Route | Disparado pelo container `cron`: lembretes (horário + evento), retry da fila de e-mail, encerramento e exclusão de contas |
| `/api/erros` | API Route | Recebe erros do navegador para a Saúde do sistema |
| `/api/health` | API Route | Verificação de saúde do container (deploy) |
| `/api/webhooks/asaas`, `/api/webhooks/resend` | API Route | Pagamentos e repasse de e-mails recebidos |

### Estrutura de Arquivos

```
casa-vo-sebastiana/
├── app/
│   ├── layout.tsx                    # Root layout (metadata PT-BR)
│   ├── page.tsx                      # Redirect → /agendar
│   ├── globals.css                   # Tailwind + variáveis CSS
│   ├── agendar/
│   │   ├── layout.tsx                # Header + footer do fluxo
│   │   ├── page.tsx                  # Passo 1: calendário
│   │   ├── CalendarioAgendamento.tsx # Client: react-day-picker
│   │   ├── [data]/page.tsx           # Passo 2: grid de horários
│   │   ├── confirmar/page.tsx        # Passo 3: BookingForm
│   │   └── eventos/                  # Lista + inscrição em eventos recorrentes
│   ├── agendamento/[token]/
│   │   ├── page.tsx                  # Detalhe público
│   │   └── cancelar/page.tsx         # Cancelar agendamento
│   ├── historico/                    # Meus Agendamentos (acesso por link enviado ao e-mail)
│   ├── portal/[token]/               # Portal de quem atende: assumir/liberar + mural de recados
│   ├── auth/
│   │   └── login/page.tsx            # Magic link (Auth.js)
│   ├── admin/
│   │   ├── layout.tsx                # Sidebar autenticada — gate de sessão + ADMIN_EMAILS
│   │   ├── AdminNav.tsx              # Client: navegação lateral
│   │   ├── page.tsx                  # Dashboard stats + calendário mensal
│   │   ├── agendamentos/page.tsx     # Lista + filtros
│   │   ├── disponibilidade/page.tsx  # Grade semanal + bloqueios
│   │   ├── clientes/page.tsx         # Lista de clientes
│   │   ├── mediuns/page.tsx          # Cadastro de profissionais
│   │   ├── eventos/page.tsx          # Cadastro/edição de eventos
│   │   └── recados/page.tsx          # Mural de recados
│   └── api/
│       ├── auth/[...nextauth]/route.ts # Rotas nativas do Auth.js
│       └── cron/lembretes/route.ts   # Lembretes + retry da fila (disparado pelo container cron)
│
├── components/
│   ├── booking/
│   │   ├── BookingForm.tsx           # Formulário passo 3 (useFormState)
│   │   ├── ProgressSteps.tsx         # Indicador de progresso 1/2/3
│   │   └── TimeSlotGrid.tsx          # Grid de horários clicáveis
│   ├── admin/
│   │   ├── AppointmentTable.tsx      # Tabela de agendamentos
│   │   ├── StatCard.tsx              # Card de estatística
│   │   └── StatusBadge.tsx           # Badge colorido por status
│   ├── shared/
│   │   └── Logo.tsx                  # Identidade visual
│   └── ui/                           # shadcn/ui: badge, button, card, input…
│
├── lib/
│   ├── db/
│   │   ├── index.ts                  # Instância singleton do Drizzle
│   │   ├── schema.ts                 # Schema completo (tabelas + enums + relations)
│   │   ├── mappers.ts                # Linhas do Drizzle → tipos de app (types/database.ts)
│   │   └── errors.ts                 # mensagemErro()/codigoPg() — erros do driver postgres
│   ├── auth/
│   │   ├── config.edge.ts            # Config Auth.js edge-safe (usada por proxy.ts)
│   │   ├── config.ts                 # Config completa (adapter + provider Resend)
│   │   ├── emails.ts                 # emailAutorizado() — lógica pura da allowlist ADMIN_EMAILS
│   │   └── admin.ts                  # getAdminUser()/verificarAdmin() — usados por layout e actions
│   ├── email/
│   │   ├── cliente.ts                # enviarEmail() via API do Resend, emailConfigurado(), listaDeEmails()
│   │   ├── templates.ts              # assunto + texto + HTML de cada e-mail
│   │   ├── envio.ts                  # enviarEmailComFila(): envia, grava logs_email e enfileira se falhar
│   │   └── fila.ts                   # regras puras da fila (descarte, retry, horário dos lembretes)
│   ├── actions/
│   │   ├── booking.ts                # criarAgendamento + inscreverEmEvento + cancelarAgendamento
│   │   ├── admin.ts                  # CRUD de agendamentos/grade/profissionais/eventos/clientes
│   │   ├── mediuns.ts                # assumirAgendamento + liberarAgendamento (via token)
│   │   └── recados.ts                # CRUD do mural de recados
│   ├── queries/
│   │   ├── availability.ts           # getSlotsDisponiveis + getDatasDisponiveis
│   │   ├── appointments.ts           # listarAgendamentos + getEstatisticas + …
│   │   ├── calendario.ts             # Contagens por dia para o calendário do dashboard
│   │   ├── eventos.ts                # Ocorrências e contagem de inscritos por evento
│   │   ├── mediuns.ts                # Listagem de profissionais
│   │   └── recados.ts                # Listagem de recados ativos
│   └── utils/
│       ├── date.ts                   # Helpers date-fns-tz (America/Sao_Paulo)
│       ├── phone.ts                  # normalizarTelefone + validarTelefone
│       ├── recorrencia.ts            # Cálculo de ocorrências de eventos recorrentes
│       └── cn.ts                     # clsx + tailwind-merge
│
├── types/
│   └── database.ts                   # Tipos TypeScript das tabelas
│
├── drizzle/
│   ├── 0000_*.sql                    # Migration gerada + extensions/constraint/triggers manuais
│   ├── seed.sql                      # Grade padrão (Ter–Sáb ativos, Dom–Seg inativos)
│   └── meta/                         # Journal do drizzle-kit
│
├── docker/
│   ├── postgres/init.sql             # Extensions criadas no primeiro boot do container
│   ├── caddy/Caddyfile               # Reverse proxy + TLS (opção para servidor dedicado, sem Traefik)
│   ├── cron/                         # Container que dispara /api/cron/lembretes
│   └── backup/backup.sh              # pg_dump diário às 03:00 BRT com retenção de 14 dias
│
├── __tests__/                         # Vitest: actions, queries, utils, templates, componentes
│   └── db/                            # Testes de integração contra Postgres real (precisam de DATABASE_URL)
├── load-tests/                       # k6: smoke, load e stress test
├── .github/workflows/ci.yml          # Type-check + lint + test (com Postgres real) em cada push/PR
├── proxy.ts                          # (antigo middleware.ts) Protege /admin/* → sessão Auth.js válida + ADMIN_EMAILS
├── Dockerfile                        # Build standalone do Next.js
├── docker-compose.yml                # app + postgres + proxy (Caddy) + cron + backup
├── docker-compose.traefik.yml        # Produção: desativa o Caddy e publica o app no Traefik
├── drizzle.config.ts                 # Config do drizzle-kit
├── next.config.mjs                   # output: standalone, headers de segurança, Server Actions
├── tailwind.config.ts
├── tsconfig.json
├── vitest.config.ts
├── components.json                   # shadcn/ui config
└── .env.example                      # Template de variáveis
```

---

## E-mails

Todos os e-mails saem pelo Resend (`lib/email/cliente.ts`), com o mesmo `RESEND_API_KEY` do login.
A Calmarca e os negócios dela enviam de `contato@calmarca.com` (`EMAIL_FROM_CALMARCA` troca); só a
Casa usa `EMAIL_FROM` (ou `AUTH_EMAIL_FROM`). Todo remetente precisa ser de um **domínio verificado**
no Resend: com `onboarding@resend.dev` o Resend só entrega para o e-mail do dono da conta. Quem envia
o quê, e para onde vão as respostas, está na tabela de `docs/operacao.md`.

As actions usam `enviarEmailComFila()` (`lib/email/envio.ts`), que nunca lança:
- envio ok → log `enviado` em `logs_email` (só e-mails ao cliente);
- Resend recusa (`sucesso: false`) → log `falhou` + item em `email_queue`;
- envio lança (sem chave/remetente, rede) → item em `email_queue`;
- cliente sem e-mail (cadastros antigos) → nada a enviar.

O cron reenvia a fila de hora em hora (até 3 tentativas) e descarta itens com mais de 48h ou de
agendamentos cancelados/passados (exceto o próprio e-mail de cancelamento). O aviso de
cancelamento ao negócio é enfileirado sem `agendamento_id` para não ser descartado.

### Histórico do cliente

`/historico` não abre só com um dado digitado: o cliente informa o e-mail e recebe um link
(`lib/actions/historico.ts`). O link leva um token assinado com HMAC-SHA256 a partir do
`AUTH_SECRET` (`lib/historico/token.ts`), que diz qual e-mail pode ser consultado e expira em 1 hora.
Não há tabela: o token se valida sozinho.

- A resposta da tela é a mesma exista ou não o e-mail, e o envio roda depois da resposta
  (`after()`), para não revelar quem é cliente do negócio.
- `/historico/acesso` valida o token, grava-o num cookie httpOnly (`path=/historico`) e
  redireciona, tirando o token da barra de endereço. O botão "Sair" apaga o cookie.
- A busca junta todos os cadastros com aquele e-mail, sem diferenciar maiúsculas.
- Esse link não vai para a `email_queue`: ele expira rápido e o cliente pode pedir outro.

### Limite de tentativas

As ações públicas têm limite por IP (`lib/rate-limit.ts`), contado em memória — o app roda num
único container, e um restart só zera as contagens:

| Ação | Limite |
|------|--------|
| Agendar | 10 por hora por IP |
| Inscrever-se em evento | 10 por hora por IP |
| Pedir link do histórico | 5 a cada 15 min por IP; 3 links por hora por e-mail (silencioso) |
| Agendar + inscrever-se (somados) | 3 por dia por e-mail de destino — o site não vira disparador de e-mails |
| Link de login do painel | 5 por hora por e-mail (silencioso) |

Os formulários públicos também têm um campo isca invisível (`lib/isca.ts`): preenchido, o pedido é
recusado sem tocar no banco.

O IP vem do `X-Real-Ip` ou do último endereço do `X-Forwarded-For` (o que o Traefik/Caddy
acrescentou). Quem passa do limite vê "Muitas tentativas em pouco tempo".

---

## Autenticação Admin

1. Acesse `/auth/login`
2. Digite o e-mail do administrador
3. Receba o magic link por e-mail via Resend (válido por 24h). A sessão dura 7 dias
4. Clique no link → redireciona para `/admin`

`proxy.ts` protege todas as rotas `/admin/*`: exige sessão Auth.js válida (JWT) **e** que o e-mail do usuário esteja em
`ADMIN_EMAILS` (ou, se essa lista estiver vazia, em `ADMIN_EMAIL_NOTIFICACOES`; com as duas vazias
ninguém entra) — quem não estiver é redirecionado para `/auth/login`, mesmo com uma sessão válida. `app/admin/layout.tsx` repete a
mesma checagem (via `lib/auth/admin.ts`) como defesa em profundidade. As Server Actions de mutação
(`lib/actions/admin.ts`, `lib/actions/recados.ts`) usam o mesmo helper.

A config do Auth.js é dividida em duas partes por causa do Edge Runtime: `lib/auth/config.edge.ts`
(sem adapter, usada por `proxy.ts`) e `lib/auth/config.ts` (completa, com o adapter Drizzle e o
provider Resend — usada em Server Actions, Server Components e na rota de API).

> **Adicionar um admin:** basta incluir o e-mail em `ADMIN_EMAILS` (variável de ambiente) e a
> pessoa fazer login normalmente pelo `/auth/login` — o registro do usuário é criado
> automaticamente no primeiro login (não existe um passo de "convidar usuário" separado).

---

## Cron Job — Lembretes 24h

**Schedule:** `0 * * * *` (de hora em hora), disparado pelo container `cron` do Docker Compose (ver `docker/cron/`). Os lembretes de horário só saem a partir das 09:00 BRT; eventos, reenvio da fila e limpeza de registros antigos rodam a cada hora. A saída aparece em `docker compose logs cron`.

**Endpoint:** `GET /api/cron/lembretes`

**Autenticação:**
```bash
Authorization: Bearer {CRON_SECRET}
```

**Lógica:**
1. Busca atendimentos (não eventos) com `status = 'confirmado'`, `data_agendada = amanhã`, `lembrete_enviado = false`
2. Para cada agendamento: envia o lembrete por e-mail ao cliente (sem e-mail cadastrado → pula)
3. Registra resultado em `logs_email`
4. Marca `lembrete_enviado = true` (idempotente — não envia duplicatas)
5. Retorna `{ processados, falhas }`

**Testar manualmente:**
```bash
curl -H "Authorization: Bearer SEU_CRON_SECRET" \
  http://localhost:3000/api/cron/lembretes
```

---

## Deploy self-hosted (Docker Compose)

### 1. Provisionar o host

Qualquer servidor com Docker e Docker Compose (VPS, servidor próprio etc.). Aponte o domínio desejado para o IP do servidor.

### 2. Configurar `.env`

Copie `.env.example` para `.env` no servidor e preencha os valores de produção — em especial `DOMAIN` (domínio real, não `localhost`), `AUTH_URL` (`https://` + o mesmo domínio) e senhas fortes.

### 3. Subir a stack

```bash
git clone <repo> && cd casa-vo-sebastiana
cp .env.example .env   # editar com os valores reais
docker compose up -d --build
docker compose run --rm migrate
docker compose exec -T postgres psql -U app -d casa_vo_sebastiana < drizzle/seed.sql   # grade padrão (idempotente)
```

> Não copie o `docker-compose.override.yml` (ignorado pelo git) para o servidor: ele publica a porta 5432 do Postgres.

**Proxy de produção: Traefik.** A VPS de produção (Hostinger) é compartilhada e já tem um Traefik ocupando as portas 80/443, então o Caddy do Compose não sobe lá. O `.env` de produção precisa ter:

```bash
COMPOSE_FILE=docker-compose.yml:docker-compose.traefik.yml
```

Isso desativa o `proxy` (Caddy) e publica o `app` por labels do Traefik (`docker-compose.traefik.yml`: router `casa-vo` com `Host(${DOMAIN})` e routers `calmarca` e `calmarca-www` para `calmarca.com` e `www.calmarca.com`, cada um com o próprio certificado; entrypoint `websecure`, certresolver `letsencrypt`). Os registros DNS de `DOMAIN` e de `calmarca.com` (domínio gerenciado na Vercel, equipe MTRM) precisam apontar para o servidor antes do primeiro acesso, para o certificado ser emitido. Postgres nunca é exposto para fora.

**Alternativa: servidor dedicado sem Traefik.** Sem a variável `COMPOSE_FILE`, o Compose sobe o Caddy (serviço `proxy`), que ocupa 80/443 e obtém o certificado TLS do `DOMAIN` automaticamente via Let's Encrypt.

### 4. Deploy de atualizações

**Automático:** o servidor confere a cada 5 minutos se o `main` tem versão nova com o CI verde e,
se tiver, roda `scripts/deploy.sh` (`scripts/auto-deploy.sh`, agendado no cron). Não usa chaves nem
segredos no GitHub — o repositório é público. Configuração única (poucos comandos no servidor) em
[`docs/deploy-automatico.md`](docs/deploy-automatico.md).

**À mão**, no servidor, dentro da pasta do projeto:

```bash
git pull --ff-only && ./scripts/deploy.sh
```

O script guarda a versão no ar como `:anterior`, reconstrói as imagens (inclusive a das
migrations), faz backup, aplica as migrations **antes** de trocar o app e sobe a nova versão
esperando o healthcheck; se ela não ficar saudável, volta sozinho para a anterior. Falhas chegam
por e-mail. Voltar versão, restaurar backup, trocar segredos e alertas: [`docs/operacao.md`](docs/operacao.md).

### 5. Backups

O container `backup` (`docker/backup/backup.sh`) roda `pg_dump --format=custom` **todo dia às 03:00 (America/Sao_Paulo; 06:00 UTC)** e mantém os dumps dos últimos 14 dias no volume `backup_data` (`RETENTION_DAYS=14`: cada dump é apagado no primeiro ciclo depois de passar de 15 dias completos). Detalhes:

- Ao subir o container, faz um dump imediato só se não houver nenhum das últimas 24h (deploys e restarts não geram dumps extras).
- O dump é gravado como `.tmp` e só vira `backup_AAAAMMDD_HHMMSS.dump` se o `pg_dump` terminar com sucesso; em falha o parcial é apagado e o erro aparece em `docker compose logs backup`.
- Dump manual a qualquer momento: `docker compose exec backup sh /backup.sh --once`.

**Listar e copiar um dump para o host:**

```bash
docker compose exec backup ls -lh /backups
docker compose cp backup:/backups/backup_AAAAMMDD_HHMMSS.dump .
```

**Restaurar — sempre primeiro num banco temporário**, para conferir o dump antes de mexer no banco de produção:

```bash
# 1. restaura num banco descartável e confere os dados
docker compose exec -T postgres createdb -U app restore_teste
docker compose exec -T postgres pg_restore -U app -d restore_teste --no-owner < backup_AAAAMMDD_HHMMSS.dump
docker compose exec -T postgres psql -U app -d restore_teste -c "select count(*) from agendamentos"

# 2. só depois, se for mesmo para substituir produção (pare o app antes)
docker compose stop app cron
docker compose exec -T postgres pg_restore -U app -d casa_vo_sebastiana --clean --if-exists --no-owner < backup_AAAAMMDD_HHMMSS.dump
docker compose start app cron

# 3. apaga o banco temporário
docker compose exec -T postgres dropdb -U app restore_teste
```

**Cópia para fora do servidor (obrigatória).** O volume `backup_data` fica na própria VPS — uma falha do servidor leva o banco e os backups juntos. Configure o [rclone](https://rclone.org/) no host (`rclone config`, gera `~/.config/rclone/rclone.conf` com o remoto, ex.: Backblaze B2, S3, Google Drive) e agende no `crontab -e` do host, depois do horário do dump:

```bash
# 04:00 BRT (07:00 UTC; ajuste ao fuso do host) — copia os dumps para o remoto
0 7 * * * docker run --rm -v <projeto>_backup_data:/data:ro -v ~/.config/rclone:/config/rclone rclone/rclone copy /data <remoto>:<bucket>/casa-vo
```

`<projeto>` é o nome do projeto Compose (`COMPOSE_PROJECT_NAME`, por padrão o nome da pasta); confira o nome exato do volume com `docker volume ls | grep backup_data`. `copy` não apaga nada no remoto; na VPS atual, o script `~/bin/backup-offsite.sh` roda em seguida `rclone delete --min-age 30d` no remoto (prazo prometido na Política de Privacidade). Teste o restore a partir de uma cópia remota de tempos em tempos.

---

## Scripts Disponíveis

```bash
npm run dev          # Servidor local com hot-reload (http://localhost:3000)
npm run build        # Build de produção
npm run start        # Servidor de produção local
npm run lint         # ESLint
npm run type-check   # tsc --noEmit
npm run test         # Vitest (testes de integração precisam de DATABASE_URL)
npm run db:generate  # Gera uma migration a partir de lib/db/schema.ts
npm run db:migrate   # Aplica migrations pendentes
npm run db:studio    # Drizzle Studio — explorador de dados no navegador
```

---

## Operações Comuns

### Adicionar novo admin
Adicione o e-mail em `ADMIN_EMAILS` e peça para a pessoa fazer login em `/auth/login` — o registro é criado no primeiro login via magic link.

### Testar o cron localmente
```bash
curl -H "Authorization: Bearer $(grep CRON_SECRET .env | cut -d= -f2)" \
  http://localhost:3000/api/cron/lembretes
```

### Verificar e-mails enviados e a fila
```bash
npm run db:studio   # abre o Drizzle Studio, navegue até logs_email / email_queue
# ou:
docker compose exec postgres psql -U app -d casa_vo_sebastiana -c "SELECT * FROM logs_email ORDER BY criado_em DESC LIMIT 20;"
docker compose exec postgres psql -U app -d casa_vo_sebastiana -c "SELECT tipo, destinatarios, status, tentativas, criado_em FROM email_queue ORDER BY criado_em DESC LIMIT 20;"
```

### Bloquear um dia no painel
Acesse `/admin/disponibilidade` → seção "Bloquear Data" → selecione a data → salvar

---

## Decisões Técnicas

| Decisão | Escolha | Motivo |
|---------|---------|--------|
| Config file | `next.config.mjs` | Mantido em ESM puro desde o Next 14 (que não aceitava `.ts`); funciona igual no Next 16 |
| Forms | `useActionState` + `useFormStatus` | React 19 (Next.js 16); substitui o antigo `useFormState` do React 18 |
| Anti-double-booking | Exclusion constraint GIST | Garantia a nível de banco, não só na aplicação |
| Token público | `encode(gen_random_bytes(24), 'hex')` | 48 chars hex = 192 bits de entropia, não adivinhável |
| Telefone | E.164 normalizado | Chave única do cliente; links `wa.me` para contato manual |
| Timezone | `America/Sao_Paulo` via date-fns-tz | Evita bugs de horário de verão e UTC offset |
| `useFormStatus` | Extraído em componente filho | Deve ser chamado dentro do form, não no componente que contém `<form>` |
| Separação por negócio no banco | RLS do Postgres (migração 0009 e seguintes), além dos filtros no código | Toda consulta, exceto as operações gerais (`comoOperacaoGeral`), roda com o papel `app_negocio` e com o negócio atual definido (`lib/db/isolamento.ts`); se um filtro for esquecido no código, o banco bloqueia o acesso. As permissões (quem é admin, tokens públicos) continuam na camada de aplicação — ver seção "Autorização" acima |
| Config do Auth.js dividida (edge/full) | `config.edge.ts` sem adapter + `config.ts` completa | O adapter Drizzle carrega o driver `postgres` (Node/TCP), incompatível com o Edge Runtime onde `proxy.ts` roda — mesmo com sessão JWT, só o *import* do adapter já quebraria o proxy |
| Erros do driver Postgres | `.cause.code`, não `.code` | drizzle-orm envolve o erro original num `DrizzleQueryError` — `lib/db/errors.ts` centraliza a extração |
| Postgres sem porta exposta | Só a rede interna do Compose | App e banco no mesmo Compose — nenhuma porta do Postgres é publicada, reduzindo a superfície de ataque |
