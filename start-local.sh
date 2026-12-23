#!/bin/bash
# Runs BhataHishab on this Mac: MySQL, the PHP backend and the website.
# Needs PHP from https://php.new and Conda. Homebrew is not needed.
# The first run installs MySQL and Node.js and can take several minutes. Later runs take seconds.
#   bash start-local.sh
set -e
cd "$(dirname "$0")"
ROOT="$PWD"
say() { printf '\n\033[1m%s\033[0m\n' "$1"; }
stop() { printf '\n\033[31m%s\033[0m\n' "$1"; exit 1; }

HOLD="$HOME/.bhatahisab"   # MySQL data for this Mac lives here, away from the code
DBPORT=3307                # not 3306, so another MySQL on this Mac is left alone

# --- Free disk space, in MB
free=$(df -Pk "$HOME" | awk 'NR == 2 { print int($4 / 1024) }')
want=500
if [ ! -d "$HOLD/mysql/mysql" ] || [ ! -d frontend/node_modules ] || [ ! -f backend/vendor/autoload.php ]; then want=3000; fi
[ "$free" -ge "$want" ] || stop "The disk is almost full: $free MB free, but $want MB is needed. Empty the Trash or delete large files, then run this again."

# --- PHP and Composer, from Laravel's own installer
export PATH="$HOME/.config/herd-lite/bin:$PATH"
if ! command -v php >/dev/null || ! command -v composer >/dev/null; then
  stop "PHP is missing. Run this once, then run start-local.sh again:

  /bin/bash -c \"\$(curl -fsSL https://php.new/install/mac/8.3)\""
fi
PHP="$(command -v php)"
"$PHP" -r 'exit(PHP_VERSION_ID >= 80300 ? 0 : 1);' || stop "This PHP is too old ($("$PHP" -r 'echo PHP_VERSION;')). Version 8.3 or newer is needed."
"$PHP" -r 'exit(extension_loaded("pdo_mysql") ? 0 : 1);' || stop "This PHP cannot talk to MySQL (pdo_mysql is missing): $PHP. Send Claude this message."

# --- MySQL and Node.js, from Conda
CONDA="${CONDA_EXE:-}"
for c in "$HOME"/{anaconda3,miniconda3,miniforge3,opt/anaconda3}/bin/conda /opt/{anaconda3,miniconda3}/bin/conda; do
  [ -z "$CONDA" ] && [ -x "$c" ] && CONDA="$c"
done
[ -n "$CONDA" ] || stop "Conda was not found. Open a Terminal window that shows (base), then run this again."
env_path() { "$CONDA" env list 2>/dev/null | awk '$1 == "bhatahishab" { print $NF }'; }
if [ ! -x "$(env_path)/bin/mysqld" ] || [ ! -x "$(env_path)/bin/node" ]; then
  say "Installing MySQL and Node.js into the Conda environment bhatahishab"
  if [ -n "$(env_path)" ]; then how=install; else how=create; fi
  "$CONDA" $how -y -n bhatahishab -c conda-forge --override-channels "mysql=9" "nodejs=24"
fi
BIN="$(env_path)/bin"
[ -x "$BIN/mysqld" ] || stop "Conda could not install MySQL. Send Claude the lines above."
export PATH="$BIN:$PATH"

for port in 8000 3000; do
  if lsof -nP -iTCP:$port -sTCP:LISTEN >/dev/null 2>&1; then stop "Port $port is already in use. Close the other Terminal window that runs BhataHishab, then try again."; fi
done

# --- Start this app's own MySQL. It stops together with the app.
mkdir -p "$HOLD"
SOCK="$HOLD/mysql.sock"
MESSAGES=""
[ -f "$BIN/../share/mysql/english/errmsg.sys" ] && MESSAGES="--lc-messages-dir=$BIN/../share/mysql"
sql() { "$BIN/mysql" --no-defaults -u root --socket="$SOCK" "$@"; }
if [ ! -d "$HOLD/mysql/mysql" ]; then
  say "Preparing MySQL"
  rm -rf "$HOLD/mysql"
  "$BIN/mysqld" --no-defaults --initialize-insecure ${MESSAGES:+"$MESSAGES"} --datadir="$HOLD/mysql" 2>"$HOLD/mysql.log" || stop "MySQL could not be prepared. Send Claude the last lines of $HOLD/mysql.log"
fi
finish() {
  trap - EXIT
  kill $(jobs -p) 2>/dev/null || true
  pkill -f "127.0.0.1:8000" 2>/dev/null || true
  "$BIN/mysqladmin" --no-defaults -u root --socket="$SOCK" shutdown 2>/dev/null || true
}
trap finish EXIT
if ! sql -e 'select 1' >/dev/null 2>&1; then
  # Its own process group, so that Ctrl + C does not cut MySQL off in the middle of saving
  set -m
  "$BIN/mysqld" --no-defaults ${MESSAGES:+"$MESSAGES"} --datadir="$HOLD/mysql" --socket="$SOCK" --pid-file="$HOLD/mysql.pid" --port=$DBPORT --bind-address=127.0.0.1 --mysqlx=OFF >"$HOLD/mysql.log" 2>&1 &
  set +m
  for _ in $(seq 60); do sql -e 'select 1' >/dev/null 2>&1 && break; sleep 1; done
  sql -e 'select 1' >/dev/null 2>&1 || stop "MySQL did not start. Send Claude the last lines of $HOLD/mysql.log"
fi

if [ ! -f backend/.env ]; then
  say "Creating the database and the backend settings"
  pass="$(openssl rand -hex 16)"
  sql <<SQL
CREATE DATABASE IF NOT EXISTS bhatahisab CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'bhatahisab'@'%' IDENTIFIED BY '$pass';
ALTER USER 'bhatahisab'@'%' IDENTIFIED BY '$pass';
GRANT ALL PRIVILEGES ON bhatahisab.* TO 'bhatahisab'@'%';
SQL
  sed -e "s|^APP_ENV=.*|APP_ENV=local|" -e "s|^APP_DEBUG=.*|APP_DEBUG=true|" -e "s|^APP_KEY=.*|APP_KEY=base64:$(openssl rand -base64 32)|" -e "s|^APP_URL=.*|APP_URL=http://127.0.0.1:8000|" \
    -e "s|^DB_HOST=.*|DB_HOST=127.0.0.1|" -e "s|^DB_PORT=.*|DB_PORT=$DBPORT|" -e "s|^DB_DATABASE=.*|DB_DATABASE=bhatahisab|" -e "s|^DB_USERNAME=.*|DB_USERNAME=bhatahisab|" -e "s|^DB_PASSWORD=.*|DB_PASSWORD=$pass|" \
    -e "s|^SETUP_CODE=.*|SETUP_CODE=$(openssl rand -hex 6)|" -e "s|^DEPLOY_KEY=.*|DEPLOY_KEY=$(openssl rand -hex 24)|" backend/.env.example > backend/.env.new
  mv backend/.env.new backend/.env
fi

if [ ! -f backend/vendor/autoload.php ] || [ backend/composer.lock -nt backend/vendor/autoload.php ]; then
  say "Installing the backend libraries"
  (cd backend && composer install --no-interaction --prefer-dist)
  touch backend/vendor/autoload.php
fi
# Adds new tables after an update. The very first time, the setup page does it.
(cd backend && "$PHP" artisan migrate:status >/dev/null 2>&1 && "$PHP" artisan migrate --force) || true

[ -f frontend/.env.local ] || echo "BACKEND_URL=http://127.0.0.1:8000" > frontend/.env.local
if [ ! -d frontend/node_modules ] || [ frontend/package-lock.json -nt frontend/node_modules/.package-lock.json ]; then
  say "Installing the website libraries"
  (cd frontend && npm install --no-fund --no-audit)
  touch frontend/node_modules/.package-lock.json
fi

(cd backend && exec env PHP_CLI_SERVER_WORKERS=4 "$PHP" artisan serve --host=127.0.0.1 --port=8000 --no-reload > storage/logs/server.log 2>&1) &
for _ in $(seq 20); do curl -s -o /dev/null http://127.0.0.1:8000/up && break; sleep 1; done
curl -s http://127.0.0.1:8000/api/status | grep -q ready || stop "The backend did not start. Look in backend/storage/logs/laravel.log and send Claude the last lines."

say "BhataHishab is running. Open http://localhost:3000"
if curl -s http://127.0.0.1:8000/api/status | grep -q false; then echo "Setup code for the first page: $(grep '^SETUP_CODE=' backend/.env | cut -d= -f2)"; fi
echo "Keep this window open. Press Ctrl + C to stop."
cd "$ROOT/frontend"
npm run dev
