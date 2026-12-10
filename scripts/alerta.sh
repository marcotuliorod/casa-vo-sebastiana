#!/usr/bin/env bash
# Envia um e-mail de alerta para o e-mail oficial da Calmarca usando o Resend já configurado no .env
# (RESEND_API_KEY). Sai de contato@calmarca.com, como "Monitoramento Calmarca".
# ALERTA_PARA (vírgulas) e ALERTA_DE no .env trocam o destino e o remetente, se um dia precisar.
#
# Uso: ./scripts/alerta.sh "Assunto" <<< "texto do alerta"
#      (o corpo vem da entrada padrão; se não vier nada, usa só o assunto)
#
# Nunca faz o script que chamou falhar: se o envio der errado, só registra no log.
set -uo pipefail
source "$(dirname "$0")/comum.sh"

assunto="[Calmarca] ${1:-Alerta do servidor}"
corpo=""
if [ ! -t 0 ]; then corpo=$(cat); fi
[ -n "$corpo" ] || corpo="${1:-Alerta do servidor}"
corpo="$corpo

Servidor: $(hostname) · $(agora)"

chave=$(ler_env RESEND_API_KEY)
de=$(ler_env ALERTA_DE)
[ -n "$de" ] || de="Monitoramento Calmarca <contato@calmarca.com>"
para=$(ler_env ALERTA_PARA)
[ -n "$para" ] || para="calmarca.agenda@gmail.com"

if [ -z "$chave" ]; then
  echo "$(agora) alerta não enviado (falta RESEND_API_KEY): $assunto" >&2
  exit 0
fi

# Monta o JSON com python3 (escapa aspas, acentos e quebras de linha corretamente)
json=$(ASSUNTO="$assunto" CORPO="$corpo" DE="$de" PARA="$para" python3 -I -c '
import json, os
para = [e.strip() for e in os.environ["PARA"].split(",") if e.strip()]
print(json.dumps({"from": os.environ["DE"], "to": para,
                  "subject": os.environ["ASSUNTO"], "text": os.environ["CORPO"]}))
')

if curl -fsS --max-time 20 -o /dev/null \
    -H "Authorization: Bearer $chave" -H 'Content-Type: application/json' \
    -d "$json" https://api.resend.com/emails; then
  echo "$(agora) alerta enviado: $assunto"
else
  echo "$(agora) falha ao enviar o alerta: $assunto" >&2
fi
exit 0
