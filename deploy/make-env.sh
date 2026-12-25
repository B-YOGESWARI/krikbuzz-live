#!/bin/bash
set -e
cd ~/krikbuzz-live
if [ -f .env ]; then echo ".env already exists - not overwriting. Delete it first to regenerate."; exit 1; fi

IP=$(curl -s https://checkip.amazonaws.com | tr -d '\n')
DOMAIN="$(echo "$IP" | tr . -).sslip.io"

printf "Paste your NEW Gemini API key (input hidden): "
read -r -s GEMINI_KEY
echo
printf "Choose an admin password for the Krikbuzz admin account (min 8 chars, hidden): "
read -r -s ADMIN_PW
echo
if [ ${#ADMIN_PW} -lt 8 ]; then echo "Admin password too short."; exit 1; fi

JWT=$(openssl rand -hex 32)
PGPW=$(openssl rand -hex 16)

umask 077
cat > .env <<ENVEOF
DOMAIN=$DOMAIN
POSTGRES_PASSWORD=$PGPW
JWT_SECRET=$JWT
ADMIN_EMAIL=admin@krikbuzz.local
ADMIN_PASSWORD=$ADMIN_PW
ADMIN_NAME=Match Admin
LLM_PROVIDER=gemini
GEMINI_API_KEY=$GEMINI_KEY
GEMINI_MODEL=gemini-3.5-flash-lite
AI_TIMEOUT_MS=10000
AI_COMMENTARY_ENABLED=true
AI_COMMENTARY_CONCURRENCY=3
AI_COMMENTARY_MIN_INTERVAL_MS=12000
AI_COMMENTARY_BATCH_SIZE=6
AI_COMMENTARY_COOLDOWN_MS=60000
BALL_INTERVAL_MS=2000
SIMULATOR_ENABLED=true
DEMO_OVERS_PER_INNINGS=5
LOG_LEVEL=info
ENVEOF
echo "Created .env (keys not shown). Your site will be: https://$DOMAIN"
