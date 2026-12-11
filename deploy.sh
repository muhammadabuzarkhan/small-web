#!/usr/bin/env bash
# Builds and (re)starts the small web on a Linux server with pm2.
#
#   first time:  git clone <repo> small-web && cd small-web && bash deploy.sh
#   updates:     cd small-web && git pull && bash deploy.sh
#
# Asks for the MongoDB link the first time and keeps it in backend/.env.
# Serves the browser on :3000 and the API on :4000 of this machine's IP.
# Set HOST=your.domain (or another IP) to use that instead.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")" && pwd)"
HOST="${HOST:-$(hostname -I | awk '{print $1}')}"

echo "== tools"
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  curl -fsSL https://deb.nodesource.com/setup_22.x | bash -
  apt-get install -y nodejs
fi
command -v pm2 >/dev/null || npm install -g pm2

echo "== api"
cd "$ROOT/backend"
if [ ! -f .env ]; then
  read -r -p "MongoDB link (mongodb+srv://...): " MONGO < /dev/tty
  printf 'MONGODB_URI=%s\nPORT=4000\nWEB_ORIGIN=http://%s:3000\n' "$MONGO" "$HOST" > .env
  chmod 600 .env
fi
npm ci --legacy-peer-deps || npm install --legacy-peer-deps
npm run build
pm2 restart api --update-env 2>/dev/null || pm2 start dist/main.js --name api

echo "== web"
cd "$ROOT/web"
echo "NEXT_PUBLIC_API_URL=http://$HOST:4000" > .env.local
npm ci --legacy-peer-deps || npm install --legacy-peer-deps
npm run build
pm2 restart web --update-env 2>/dev/null || pm2 start npm --name web -- start

pm2 save
pm2 startup systemd -u "$(whoami)" --hp "$HOME" >/dev/null || true
if command -v ufw >/dev/null && ufw status | grep -q "Status: active"; then
  ufw allow 3000/tcp
  ufw allow 4000/tcp
fi

echo
echo "Done: http://$HOST:3000"
echo "Logs: pm2 logs api / pm2 logs web"
