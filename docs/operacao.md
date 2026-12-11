# Operação do site — guia rápido

Comandos para o dia a dia do servidor. Todos rodam no servidor, na pasta do projeto:

```bash
ssh vps-deploy
```

```bash
cd ~/casa-vo-sebastiana
```

## Onde fica o servidor

VPS Hostinger KVM 2 no data center de **Campinas (SP)**, desde 11/12/2026 (antes ficava em Boston,
EUA). O IP aparece no painel da Hostinger (VPS → Visão geral). Os endereços apontam para esse IP
em dois lugares: `calmarca.com` e `www` no DNS da Vercel (equipe MTRM) e `agenda.mtrm.tech` no DNS
da Hostinger (Domínios → mtrm.tech → DNS). Se o IP mudar, troque os três e o `HostName` do
`vps-deploy` no `~/.ssh/config` do Mac.

Trocar a VPS de local na Hostinger reinstala o servidor e apaga o disco (só uma vez a cada 30 dias).
O roteiro usado em 11/12/2026: cópia completa e conferida para o Mac, site e crontab pausados, cópia
final do banco, troca de local, restauração do backup semanal da Hostinger, banco e arquivos da cópia
final por cima, DNS para o IP novo e crontab religado.

## O site está no ar?

```bash
curl -sI https://agenda.mtrm.tech | head -n 1
```

Deve responder `HTTP/2 200`. Para ver os containers:

```bash
docker compose ps
```

`app` e `postgres` devem aparecer como `(healthy)`.

## Quais foram as últimas atualizações?

```bash
tail -n 30 ~/casa-vo-sebastiana-deploy.log
```

Como o deploy automático funciona: [deploy-automatico.md](deploy-automatico.md).

## Uma atualização deu problema: voltar para a versão anterior

```bash
./scripts/rollback.sh
```

O script:

- pausa o deploy automático;
- volta o app para a versão que estava no ar antes do último deploy;
- manda um e-mail avisando.

O banco não é alterado. Depois que a correção estiver no `main` com o CI verde, retome o deploy
automático:

```bash
rm ~/.casa-vo-sebastiana-deploy/pausado
```

Só existe **uma** versão anterior guardada (a do deploy imediatamente anterior).

## Restaurar um backup

Os backups diários ficam no volume `backup_data` por 14 dias (`RETENTION_DAYS=14` em
`docker/backup/backup.sh`: cada dump é apagado no primeiro ciclo depois de passar de 15 dias
completos) e são copiados para o Google Drive
às 04:00 (horário de Brasília), **criptografados**, onde ficam por 30 dias
(`~/bin/backup-offsite.sh` no servidor, fora do repositório; log em `~/backup-offsite.log`).

A cópia usa o remoto `gdrive-cripto` do rclone (pasta `casa-vo-sebastiana/backups-cripto` no
Drive, com nomes e conteúdo cifrados). A senha está em `~/.casa-vo-sebastiana-backup-chave`
no servidor; **guarde uma cópia fora do servidor** (gerenciador de senhas), senão, se o
servidor for perdido, as cópias do Drive não poderão ser abertas.

Baixar e decifrar uma cópia do Drive (no servidor, com o rclone já configurado):

```bash
docker run --rm --user 1000:1000 -v ~/.config/rclone:/config/rclone rclone/rclone:1.71.2 lsf gdrive-cripto:
```

```bash
docker run --rm --user 1000:1000 -v ~/.config/rclone:/config/rclone rclone/rclone:1.71.2 cat gdrive-cripto:backup_AAAAMMDD_HHMMSS.dump > ~/backup_AAAAMMDD_HHMMSS.dump
```

Em outro computador, configure um remoto `crypt` do rclone apontando para a mesma pasta, com a
senha e o sal do arquivo de chave. Detalhes no [README](../README.md#5-backups).

**Último ensaio de restauração:** 05/12/2026, com o dump `backup_20261205_013052.dump`,
restaurado num banco temporário pelo comando do passo 2 (depois apagado). As contagens de
negócios, agendamentos, clientes, grade, médiuns, eventos, membros, assinaturas, lista de espera e
recados, e o total de tabelas, bateram com produção. A cópia mais recente do Drive
(`backup_20261204_060000.dump`) foi baixada, decifrada e aberta com `pg_restore --list` sem erro.
Repita o ensaio de tempos em tempos (a cada poucos
meses) e atualize esta linha.

Antes de restaurar, **pause o deploy automático**, para uma atualização não reiniciar o app no
meio da restauração:

```bash
touch ~/.casa-vo-sebastiana-deploy/pausado
```

1. Liste os dumps e escolha um:

   ```bash
   docker compose exec backup ls -lh /backups
   ```

2. Confira o dump num banco temporário (não mexe em produção). O container `backup` já tem os
   dumps e a senha do banco:

   ```bash
   docker compose exec -T backup sh -c 'createdb -h postgres -U "$POSTGRES_USER" restore_teste && pg_restore -h postgres -U "$POSTGRES_USER" -d restore_teste --no-owner /backups/backup_AAAAMMDD_HHMMSS.dump && psql -h postgres -U "$POSTGRES_USER" -d restore_teste -c "select count(*) from agendamentos"'
   ```

   O papel `app_negocio` (barreira entre negócios, migração 0009) não vai no dump. No mesmo
   servidor ele já existe; num servidor novo, o `docker/postgres/init.sql` o cria. Se o restore
   reclamar de `role "app_negocio" does not exist`, crie-o antes e restaure de novo:
   `psql -c "CREATE ROLE app_negocio NOLOGIN"`.

3. Só se for mesmo para substituir produção: pare o app e o cron, restaure, e suba de novo:

   ```bash
   docker compose stop app cron
   ```

   ```bash
   docker compose exec -T backup sh -c 'pg_restore -h postgres -U "$POSTGRES_USER" -d "$POSTGRES_DB" --clean --if-exists --no-owner /backups/backup_AAAAMMDD_HHMMSS.dump'
   ```

   ```bash
   docker compose start app cron
   ```

4. Apague o banco temporário e retome o deploy automático:

   ```bash
   docker compose exec -T backup sh -c 'dropdb -h postgres -U "$POSTGRES_USER" restore_teste'
   ```

   ```bash
   rm ~/.casa-vo-sebastiana-deploy/pausado
   ```

## Trocar uma senha ou chave do `.env`

Sempre guarde uma cópia **fora** da pasta do projeto antes de editar (a pasta é um repositório
público; cópias de `.env` lá dentro ficam ignoradas pelo git, mas não devem existir):

```bash
cp .env ~/env-backup-$(date +%Y%m%d)
```

| Variável | Como trocar | Efeito |
|---|---|---|
| `AUTH_SECRET` | gerar com `openssl rand -base64 32` | desconecta quem está no painel e invalida links de histórico abertos |
| `CRON_SECRET` | gerar com `openssl rand -hex 32` | nenhum (o cron lê do mesmo `.env`) |
| `RESEND_API_KEY` | criar nova chave no Resend (só envio), apagar a antiga | nenhum |
| `POSTGRES_PASSWORD` | trocar no Postgres **e** no `.env`, mantendo `DATABASE_URL` igual | exige cuidado; peça ajuda |

Depois de editar o `.env`, aplique:

```bash
docker compose up -d
```

E apague a cópia quando tudo estiver funcionando:

```bash
rm ~/env-backup-*
```

## Disco cheio

```bash
df -h /
```

```bash
docker system df
```

O deploy já apaga imagens soltas e cache de build com mais de 7 dias. Para liberar mais espaço
de cache de build (não apaga dados nem containers):

```bash
docker builder prune -f
```

Os volumes (`pgdata`, `backup_data`) **nunca** devem ser apagados.

## Alertas por e-mail

O servidor manda um aviso para o e-mail oficial da Calmarca (calmarca.agenda@gmail.com), como
"Monitoramento Calmarca <contato@calmarca.com>", quando:

- um deploy falha (com o motivo);
- o CI do `main` falha;
- o site é voltado para a versão anterior;
- o monitor (a cada 15 minutos) encontra um problema: site fora do ar (calmarca.com ou
  agenda.mtrm.tech), banco sem responder, container parado ou disco acima de 90%. Chega um
  e-mail quando o problema começa e outro quando ele é resolvido;
- todo dia às 08:00 (Brasília): **resumo diário** com a versão no ar, os backups (no servidor e
  no Google Drive), o uso do disco, e-mails que falharam, agendamentos novos, erros do sistema
  e chamados de suporte. Às sextas ele vira o **resumo semanal** (os mesmos números dos últimos
  7 dias e quantas vezes o monitor encontrou problema). Quando algo precisa de atenção, o
  assunto começa com "ATENÇÃO".

Para trocar o destino ou o remetente, use `ALERTA_PARA` e `ALERTA_DE` no `.env`.

O site também avisa por e-mail (remetente "Monitoramento Calmarca", para calmarca.agenda@gmail.com) quando um **erro novo**
aparece, ou quando um erro volta depois de um dia sem aviso: no máximo um aviso por dia para o
mesmo erro e dez por hora no total. A lista fica no painel, em **Saúde do sistema**
(calmarca.com/admin/saude, só para a plataforma), onde cada erro pode ser marcado como resolvido.
Entram ali: erros não tratados das páginas, ações e rotas (`onRequestError` em
`instrumentation.ts`), linhas de erro com etiqueta que o próprio sistema grava (por exemplo,
`[E-mail] Falha ao enviar`) e erros das telas no navegador (`/api/erros`). E-mails, números,
ids e códigos de acesso são cobertos antes de gravar (`lib/erros/mascarar.ts`). Os erros são
apagados 90 dias depois da última ocorrência.

**Vigia externo.** Os alertas acima saem do próprio servidor e não pegam uma queda da VPS
inteira. Para isso existe o workflow `.github/workflows/vigia-externo.yml`: a cada 10 minutos,
dos servidores do GitHub, ele abre calmarca.com e agenda.mtrm.tech. Se não responderem (3
tentativas), ele abre uma issue "Site fora do ar" no repositório, e o GitHub manda o aviso por
e-mail ao dono; quando o site volta, ele comenta e fecha a issue. O GitHub pode atrasar alguns
minutos as execuções agendadas, e desliga as agendadas depois de 60 dias sem nenhuma atividade
no repositório (basta reativar na aba Actions). Última garantia: se o resumo diário das 08:00
não chegar, desconfie de queda do servidor.

Histórico do monitor:

```bash
tail -n 30 ~/casa-vo-sebastiana-saude.log
```

Rodar o monitor ou o resumo na hora:

```bash
./scripts/saude.sh verificar
```

```bash
./scripts/saude.sh resumo
```

Para testar o envio:

```bash
./scripts/alerta.sh "Teste de alerta" <<< "Se chegou, os alertas funcionam."
```

## Chamados de suporte ("Relatar problema")

O botão **Relatar problema** fica no menu do painel e no rodapé das páginas públicas da
Calmarca e dos negócios (não aparece nas páginas da Casa, na raiz de agenda.mtrm.tech). Cada
chamado recebe um número (nº 0001, nº 0002...), e:

- quem abriu recebe a confirmação por e-mail, se deixou o endereço (no painel, sempre);
- a plataforma recebe o aviso no e-mail oficial da Calmarca (calmarca.agenda@gmail.com); responder a esse e-mail responde a
  quem abriu (quando a pessoa deixou e-mail). Nas páginas públicas a confirmação não repete o
  nome nem o texto digitados, e cada e-mail recebe no máximo 3 confirmações por dia;
- em calmarca.com/admin/suporte a plataforma vê todos os chamados e muda a situação (aberto, em
  andamento, resolvido). Ao marcar como resolvido com uma resposta (ou mudar a resposta de um
  chamado já resolvido), a resposta vai por e-mail;
- o dono de negócio vê ali os chamados que ele mesmo abriu.

Os e-mails saem como "Suporte Calmarca <suporte@calmarca.com>" (ou `EMAIL_FROM_SUPORTE`), com
respostas para calmarca.agenda@gmail.com. Se o Resend recusar esse remetente, o e-mail sai pelo
`EMAIL_FROM`. A imagem da tela é opcional e reduzida no navegador (o que também apaga os dados
ocultos da foto, como local e data). Ela é apagada 30 dias depois de o chamado ser resolvido, ou
180 dias depois de aberto, se ele nunca for resolvido; o chamado é apagado 1 ano depois de
resolvido (cron de hora em hora, `lib/suporte/retencao.ts`).

Erros vindos do navegador (`/api/erros`, rota pública) só geram e-mail depois de 5
ocorrências e têm um limite próprio de 3 avisos por hora, para que mensagens inventadas não
esgotem os avisos dos erros do servidor.

## Registros (logs) do servidor

Estado em 05/12/2026:

| Registro | Onde | Quanto tempo |
|---|---|---|
| App, banco, backup e cron | `docker compose logs <serviço>` | até 30 MB por serviço (3 arquivos de 10 MB); o do app recomeça a cada deploy |
| Traefik (erros e avisos) | `docker logs traefik-traefik-1` | até 30 MB |
| Diário do sistema (journald) | `journalctl` | 7 dias |
| Logins no servidor e fail2ban | `/var/log/auth.log`, `/var/log/fail2ban.log` | cerca de 5 semanas |
| Acessos ao site (Traefik), ligado em 05/12/2026 | `/var/log/traefik/access.log` (só root lê) | 190 dias |

**Registros de acesso por 6 meses (Marco Civil, art. 15).** Os termos e a política de
privacidade dizem que a Calmarca guarda data, hora e IP dos acessos por 6 meses. Para isso o
Traefik grava um registro de acesso enxuto (sem caminho da página, que pode ter códigos de
acesso, e sem cabeçalhos), e o logrotate guarda 190 dias. Ligado em 05/12/2026 com o passo a passo
abaixo (cópia da configuração anterior em `/root/traefik-compose.antes-accesslog.yml`). Precisa de root (a pasta
`/docker/traefik` é do root), então é feito no Terminal do navegador do hPanel:

1. Cópia da configuração: `cp /docker/traefik/docker-compose.yml /root/traefik-compose.antes-accesslog.yml`
2. Em `/docker/traefik/docker-compose.yml`, no serviço do Traefik, acrescente em `command:`

   ```yaml
         - --accesslog=true
         - --accesslog.filepath=/var/log/traefik/access.log
         - --accesslog.format=json
         - --accesslog.bufferingsize=50
         - --accesslog.fields.defaultmode=drop
         - --accesslog.fields.names.StartUTC=keep
         - --accesslog.fields.names.ClientHost=keep
         - --accesslog.fields.names.RequestHost=keep
         - --accesslog.fields.names.RequestMethod=keep
         - --accesslog.fields.names.DownstreamStatus=keep
         - --accesslog.fields.names.RouterName=keep
         - --accesslog.fields.headers.defaultmode=drop
   ```

   e em `volumes:` a linha `- /var/log/traefik:/var/log/traefik`.
3. `mkdir -p /var/log/traefik && chmod 750 /var/log/traefik`
4. Rotação, em `/etc/logrotate.d/traefik`:

   ```
   /var/log/traefik/access.log {
       daily
       rotate 190
       compress
       delaycompress
       missingok
       notifempty
       create 0640 root adm
       postrotate
           docker kill --signal=USR1 traefik-traefik-1 >/dev/null 2>&1 || true
       endscript
   }
   ```

5. `cd /docker/traefik && docker compose up -d` e confira: `tail -n 3 /var/log/traefik/access.log`
   (deve mostrar hora, IP, endereço e código, sem caminho) e `logrotate -d /etc/logrotate.d/traefik`.

Esses registros só são entregues a terceiros por ordem judicial (Marco Civil, art. 15, § 3º).

## E-mail de contato

O e-mail de contato da tela "Informações do negócio" pode ser um endereço do domínio do site
(ex.: `lgpd@mtrm.tech`) sem caixa de correio própria: o Resend recebe as mensagens e o site
as repassa para o campo **"Repassar mensagens do e-mail de contato para"** da mesma tela.
Quem recebe o repasse responde normalmente; a resposta vai direto para quem escreveu.

Configuração única no Resend (resend.com):

1. **Domains** → o domínio do site → ligar **Receiving**. O Resend mostra um registro **MX**.
2. Criar esse registro MX no DNS do domínio (Hostinger → Domínios → DNS). Se o domínio já
   recebe e-mail em outro lugar, use um subdomínio para não desviar a caixa existente.
3. **Webhooks** → Add endpoint → `https://<site>/api/webhooks/resend`, evento `email.received`.
   Copie o "Signing secret" (`whsec_...`) do webhook para `RESEND_WEBHOOK_SECRET` no `.env`:
   assim o site só aceita avisos assinados pelo Resend.
4. **API keys**: a chave usada pelo site (`RESEND_API_KEY`) precisa de **Full access**. Com
   "Sending access" o site recebe o aviso mas não consegue ler a mensagem, e nada é repassado.
   A permissão se troca no próprio Resend (Edit API key), sem mexer no servidor.

O contato LGPD da Calmarca (`lgpd@calmarca.com`, constante `EMAIL_LGPD` em
`lib/termos/versao.ts`) usa o mesmo caminho, mas o destino é fixo no código: tudo vai para o
e-mail da Calmarca (`EMAIL_CALMARCA`). O domínio calmarca.com tem Receiving ligado no Resend e
o registro MX no DNS da Vercel (equipe MTRM). O webhook é o mesmo.
Se uma mensagem for para os dois contatos ao mesmo tempo (com cópia), só a Calmarca recebe.
O endereço `contato@calmarca.com` (`EMAIL_CONTATO_CALMARCA`) segue o mesmo caminho: é de onde
saem os e-mails da Calmarca, então uma resposta mandada para ele também chega ao e-mail da Calmarca.
O que sai da própria Calmarca (`@calmarca.com`) não é repassado, para a mensagem não ficar voltando em círculo.

### Remetente e "responder para" de cada e-mail

| E-mails | Sai de | Respostas vão para |
|---|---|---|
| Casa (negócio padrão, agenda.mtrm.tech): clientes, avisos, repasse do contato dela | `EMAIL_FROM` (contato@agenda.mtrm.tech), com o nome da Casa | contato da Casa no painel; sem ele, `EMAIL_REPLY_TO` |
| Negócios da Calmarca: confirmação, lembrete, remarcação, cancelamento, histórico, teste de contato | `contato@calmarca.com`, com o nome do negócio | contato do negócio no painel; sem ele, o e-mail da Calmarca |
| Avisos ao negócio (novo agendamento, remarcação, cancelamento, pedido de dados) | o mesmo remetente dos e-mails do negócio | o e-mail do cliente, quando houver |
| Calmarca: link de acesso ao painel, aviso da lista de espera, repasse do lgpd@calmarca.com e do contato@calmarca.com | `contato@calmarca.com`, como "Calmarca" | e-mail da Calmarca (ou quem escreveu, no repasse e na lista de espera) |
| Alertas do servidor e avisos de erro | `contato@calmarca.com`, como "Monitoramento Calmarca" | e-mail da Calmarca nos avisos de erro do site; os alertas do servidor não têm endereço para resposta |

Todo aviso da Calmarca para a própria Calmarca (lista de espera, chamados, erros, alertas e resumo
do servidor, repasses do lgpd@ e do contato@) chega em calmarca.agenda@gmail.com, o e-mail oficial.
`ADMIN_EMAILS` só define quem entra no painel. `ADMIN_EMAIL_NOTIFICACOES` só vale para os avisos da
Casa; se `ADMIN_EMAILS` estiver vazio, ele também define quem entra no painel.

O remetente da Calmarca pode ser trocado por `EMAIL_FROM_CALMARCA` no `.env` (sem ele, vale
`REMETENTE_CALMARCA` em `lib/termos/versao.ts`). A Casa é reconhecida pelo `NEGOCIO_PADRAO_ID`.

Para trocar o destino da Casa, basta mudar o campo no painel. Anexos não são repassados (o repasse avisa
quantos havia).

## Cadastrar um novo negócio (entrada por convite)

1. Entre no painel com um e-mail de `ADMIN_EMAILS` (a plataforma).
2. Abra **Negócios** no menu, preencha nome, endereço (ex.: `estudio-luz`), o artigo
   do nome e o e-mail de quem vai administrar, e clique em **Cadastrar negócio**.
3. Avise a pessoa: ela entra em `/auth/login` com esse e-mail, recebe o link de
   acesso e vê só o painel do negócio dela. A página pública fica em
   `<endereço do site>/<endereço do negócio>`.

Na mesma tela dá para dar acesso a mais alguém, tirar acesso (vale na hora) e
desligar um negócio (a página pública some e o dono não entra mais). Os avisos de
novo agendamento e de cancelamento vão para os e-mails cadastrados no negócio.

## Cobrança das assinaturas (Asaas)

Os negócios convidados pagam a mensalidade pela tela **Assinatura** do painel. A cobrança é
feita pelo Asaas, e quem paga escolhe Pix, cartão ou boleto. A Casa (negócio principal) não paga.

Para ligar, preencha no `.env`:

| Variável | De onde vem |
|---|---|
| `ASAAS_API_KEY` | Asaas → Integrações → Chaves de API |
| `ASAAS_API_URL` | `https://api-sandbox.asaas.com` para testes (padrão) ou `https://api.asaas.com` para a conta real |
| `ASAAS_WEBHOOK_TOKEN` | gerar com `openssl rand -hex 32` |

No Asaas, em Integrações → Webhooks, crie um webhook com o endereço
`<endereço do site>/api/webhooks/asaas`, o mesmo token em "Token de autenticação" e os eventos de
cobrança e de assinatura. É por ele que o painel fica sabendo que a mensalidade foi paga ou venceu.
Se o site ficar fora do ar, o Asaas tenta de novo por algumas horas e depois pausa a fila: reative
em Integrações → Webhooks.
