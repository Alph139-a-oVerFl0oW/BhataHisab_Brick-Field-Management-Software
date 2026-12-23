#!/usr/bin/env bash
# Run once in the Terminal of the hosting:  bash connect.sh <website address>
# It connects the database, installs the backend from GitHub, and fetches new versions by itself every 5 minutes.
# No key or password is shared with GitHub. Safe to run again.
set -euo pipefail
site=${1:?website address missing}
from=${BACKEND_FROM:-https://github.com/Alph139-a-oVerFl0oW/BhataHisab_Brick-Field-Management-Software/releases/download/backend}
root="$HOME/websites/$site"; own="$HOME/.bhatahishab"
[ -d "$root" ] || { echo "The folder $root does not exist. Create the website on the hosting first."; exit 1; }
app="$root/backend"; [ -d "$root/backend_bhataHishab" ] && app="$root/backend_bhataHishab"
mkdir -p "$app/public" "$own"; chmod 700 "$own"; new=
quote() { local v=${1//\\/\\\\}; v=${v//\"/\\\"}; v=${v//\$/\\\$}; printf '"%s"' "$v"; }

if [ -f "$app/.env" ]; then
  echo "The database details are already saved. Keeping them."
else
  new=1
  echo "Type the details of the NEW database you created for BhataHishab."
  read -rp "Database name: " db
  read -rp "Database username: " user
  read -rsp "Database password (nothing shows while you type or paste): " pass; echo
  [ -n "$db" ] && [ -n "$user" ] && [ -n "$pass" ] || { echo "All three are needed. Run it again."; exit 1; }
  if command -v mysql >/dev/null 2>&1; then
    if ! said=$(MYSQL_PWD="$pass" mysql -h "${DB_HOST:-localhost}" -u "$user" -e 'select 1' "$db" 2>&1); then
      echo; echo "The database did not accept these details, so nothing was saved. It said:"; echo "$said"; echo "Run it again with the right details."; exit 1
    fi
    echo "The database accepted the details."
  fi
  (umask 077; cat > "$app/.env" <<EOF
APP_NAME="BhataHishab API"
APP_ENV=production
APP_DEBUG=false
APP_KEY=base64:$(openssl rand -base64 32)
APP_URL=https://$site

DB_CONNECTION=mysql
DB_HOST=${DB_HOST:-localhost}
DB_PORT=${DB_PORT:-3306}
DB_DATABASE=$(quote "$db")
DB_USERNAME=$(quote "$user")
DB_PASSWORD=$(quote "$pass")

SETUP_CODE=$(openssl rand -hex 8)
DEPLOY_KEY=$(openssl rand -hex 24)
SMS_API_KEY=
LOG_LEVEL=error
EOF
  )
fi

cat > "$own/update.sh" <<EOF
#!/usr/bin/env bash
set -euo pipefail
app=$(printf %q "$app")
own=$(printf %q "$own")
from=$(printf %q "$from")
EOF
cat >> "$own/update.sh" <<'E2'
# Two updates must never run at the same time
exec 9>"$own/lock"; flock -n 9 || { echo "An update is already running."; exit 0; }
get() { curl -fsSL --retry 2 --max-time 240 -o "$2" "$from/$1"; }
value() { sed -n "s/^$1=//p" "$app/.env"; }
tmp=$(mktemp -d "$own/tmp.XXXXXX"); trap 'rm -rf "$tmp"' EXIT

get VERSION "$tmp/version" || { echo "GitHub could not be reached. The backend stays as it is."; exit 1; }
want=$(cut -d' ' -f1 "$tmp/version"); sum=$(cut -d' ' -f2 "$tmp/version")
[[ $want =~ ^[0-9a-f]{40}$ && $sum =~ ^[0-9a-f]{64}$ ]] || { echo "The version file from GitHub is not complete."; exit 1; }
[ "$(cat "$own/live" 2>/dev/null)" != "$want" ] || { echo "The backend is up to date."; exit 0; }

if [ "$(cat "$own/files" 2>/dev/null)" != "$want" ]; then
  get backend.tar.gz "$tmp/backend.tar.gz" || { echo "The backend could not be downloaded."; exit 1; }
  echo "$sum  $tmp/backend.tar.gz" | sha256sum -c --quiet - >/dev/null 2>&1 || { echo "GitHub is still publishing this version. Try again in a minute."; exit 1; }
  next="$app/.next"; prev="$app/.previous"
  rm -rf "$next"; mkdir -p "$next"; tar xzf "$tmp/backend.tar.gz" -C "$next"
  [ -f "$next/artisan" ] && [ -f "$next/vendor/autoload.php" ] || { echo "The backend did not arrive completely. Nothing was changed."; rm -rf "$next"; exit 1; }
  rm -rf "$prev"; mkdir -p "$prev"
  for i in app bootstrap config database lang resources routes tests vendor public artisan composer.json composer.lock server-setup.sh; do
    if [ -e "$app/$i" ]; then mv "$app/$i" "$prev/$i"; fi
    if [ -e "$next/$i" ]; then mv "$next/$i" "$app/$i"; fi
  done
  rm -rf "$next"
  mkdir -p "$app"/storage/{app,logs} "$app"/storage/framework/{cache/data,sessions,views} "$app/bootstrap/cache"
  echo "$want" > "$own/files"; echo "The new backend files are in place."
fi

url=$(value APP_URL)
answer=$(curl -sS --max-time 100 -w '\n%{http_code}' -X POST -H "Accept: application/json" -H "X-Deploy-Key: $(value DEPLOY_KEY)" "$url/api/deploy/migrate" 2>&1) || true
if [ "${answer##*$'\n'}" != 200 ]; then
  echo "The files are in place, but $url did not answer correctly yet:"; printf '%s\n' "$answer" | head -c 500; echo
  echo "Check on the hosting: document root ${app##*/}/public, PHP version 8.3, and SSL active."
  echo "It tries again by itself every 5 minutes. To try now: bash ~/.bhatahishab/update.sh"
  exit 1
fi
echo "$want" > "$own/live"; echo "The database is up to date. The backend is live."
E2
chmod 700 "$own/update.sh"

# The earlier version of this script used an SSH key for GitHub. Take it away again.
if [ -f "$HOME/.ssh/authorized_keys" ] && grep -q ' bhatahishab-github$' "$HOME/.ssh/authorized_keys"; then
  rest=$(grep -v ' bhatahishab-github$' "$HOME/.ssh/authorized_keys" || true)
  if [ -n "$rest" ]; then printf '%s\n' "$rest" > "$HOME/.ssh/authorized_keys"; else : > "$HOME/.ssh/authorized_keys"; fi
  rm -f "$own/receive.sh"; echo "The old GitHub key was removed."
fi

echo "Fetching the backend from GitHub..."
ok=1; bash "$own/update.sh" || ok=
line="*/5 * * * * /bin/bash $own/update.sh >$own/update.log 2>&1"
{ (crontab -l 2>/dev/null || true) | grep -vF "$own/update.sh" || true; echo "$line"; } > "$own/cron"
echo
echo "=============================================================="
if crontab "$own/cron" 2>/dev/null; then echo "Automatic updates: ON, every 5 minutes."
else echo "Automatic updates: add this in Hostnin > Cron jobs, every 5 minutes:"; echo "   /bin/bash $own/update.sh"; fi
rm -f "$own/cron"
if [ -n "$ok" ]; then echo "Backend: LIVE. Check it at https://$site/api/status"
else echo "Backend: NOT LIVE YET. Read the lines above."; fi
if [ -n "$new" ]; then echo "Setup code for your CEO account (keep it private): $(sed -n 's/^SETUP_CODE=//p' "$app/.env")"
else echo "Your setup code has not changed."; fi
echo "=============================================================="
