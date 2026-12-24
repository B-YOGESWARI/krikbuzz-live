# Deployment

Target: **frontend on Vercel**, **backend on AWS EC2** (Node 20 + PostgreSQL, optional Redis), TLS via nginx + Let's Encrypt. The browser needs `https://` + `wss://` because Vercel serves HTTPS and mixed content is blocked.

## 1. Backend on EC2 (Ubuntu 22.04/24.04)
```bash
# packages
sudo apt update && sudo apt install -y nginx postgresql redis-server git
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - && sudo apt install -y nodejs

# database
sudo -u postgres psql -c "CREATE USER krikbuzz WITH PASSWORD 'strong-password';"
sudo -u postgres psql -c "CREATE DATABASE krikbuzz OWNER krikbuzz;"

# app
git clone https://github.com/<you>/krikbuzz-live.git ~/krikbuzz-live
cd ~/krikbuzz-live/backend
cp ../.env.example .env
#   NODE_ENV=production, DATABASE_URL=postgres://krikbuzz:strong-password@localhost:5432/krikbuzz
#   JWT_SECRET=$(openssl rand -hex 32), ADMIN_*, GEMINI_API_KEY, CORS_ORIGIN=https://<your-app>.vercel.app
#   REDIS_URL=redis://127.0.0.1:6379 (optional on a single box)
npm install --omit=dev && npm run migrate

# service
sudo cp ../deploy/krikbuzz-api.service /etc/systemd/system/
sudo systemctl daemon-reload && sudo systemctl enable --now krikbuzz-api
curl localhost:4000/api/health   # {"status":"ok"}

# nginx + TLS
sudo cp ../deploy/nginx/ec2-api.conf /etc/nginx/sites-available/krikbuzz-api   # set server_name
sudo ln -s /etc/nginx/sites-available/krikbuzz-api /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo snap install --classic certbot && sudo certbot --nginx -d api.your-domain.com
```
Security group: allow 80 and 443 only (and SSH from your IP). Keep 4000, 5432 and 6379 private.

The unit file raises `LimitNOFILE` so one node can hold many sockets. Logs: `journalctl -u krikbuzz-api -f` (JSON lines).

## 2. Frontend on Vercel
1. Import the repo and set **Root Directory** = `frontend`. Framework: Vite (build `npm run build`, output `dist`).
2. Environment variables: `VITE_API_URL=https://api.your-domain.com`, `VITE_WS_URL=wss://api.your-domain.com`.
3. Deploy. `frontend/vercel.json` adds the SPA rewrite and cache headers for `sw.js` and hashed assets.
4. Put the Vercel URL in the backend `CORS_ORIGIN` and restart the API.

## 3. Docker
`docker compose up --build` runs Postgres, Redis, the API and web (nginx serving the SPA and proxying `/api` and `/ws`). `docker-compose.scale.yml` adds a second API instance and a load balancer to demonstrate G1.

## 4. CI/CD (GitHub Actions, `.github/workflows/ci.yml`)
- **backend**: unit tests, then integration tests against a Postgres service container, then the same tests on PGlite.
- **frontend**: unit tests + production build.
- **docker**: builds both images.
- **deploy-api** (main branch, optional): SSH to EC2, `git pull`, install, migrate, restart. Enable it by adding the `EC2_HOST`, `EC2_USER` and `EC2_SSH_KEY` secrets. Vercel deploys the frontend through its own Git integration.

## Production checklist
- [ ] `NODE_ENV=production` and a strong `JWT_SECRET`
- [ ] `ADMIN_PASSWORD` changed; `CORS_ORIGIN` restricted
- [ ] HTTPS/WSS working (`wscat -c "wss://api.your-domain.com/ws?matchId=demo&since=0"`)
- [ ] `npm run loadtest -- --url wss://api.your-domain.com --clients 50` prints PASS
- [ ] Postgres backups (RDS or `pg_dump` cron)
