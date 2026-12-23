#!/usr/bin/env bash
# Run once in the Terminal of the hosting. It connects the database and lets GitHub deliver the backend.
#   bash connect.sh <website address> <ssh user@server> <ssh port>
# Safe to run again: it keeps the database details and makes a new GitHub key.
set -euo pipefail
site=${1:?website address missing}; login=${2:?user@server missing}; port=${3:-22}
root="$HOME/websites/$site"; own="$HOME/.bhatahishab"
[ -d "$root" ] || { echo "The folder $root does not exist. Create the website on the hosting first."; exit 1; }
app="$root/backend"; [ -d "$root/backend_bhataHishab" ] && app="$root/backend_bhataHishab"
mkdir -p "$app/public" "$own"; chmod 700 "$own"
quote() { local v=${1//\\/\\\\}; v=${v//\"/\\\"}; v=${v//\$/\\\$}; printf '"%s"' "$v"; }

if [ -f "$app/.env" ]; then
  echo "The database details are already saved. Keeping them."
else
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

# What GitHub's key may do: hand over a new backend, and nothing else.
cat > "$own/receive.sh" <<EOF
#!/usr/bin/env bash
set -euo pipefail
app=$(printf %q "$app")
EOF
cat >> "$own/receive.sh" <<'E2'
next="$app/.next"; prev="$app/.previous"
rm -rf "$next"; mkdir -p "$next"
tar xzf - -C "$next"
[ -f "$next/artisan" ] && [ -f "$next/vendor/autoload.php" ] || { echo "The backend did not arrive completely. Nothing was changed."; rm -rf "$next"; exit 1; }
rm -rf "$prev"; mkdir -p "$prev"
for i in app bootstrap config database lang resources routes tests vendor public artisan composer.json composer.lock server-setup.sh; do
  if [ -e "$app/$i" ]; then mv "$app/$i" "$prev/$i"; fi
  if [ -e "$next/$i" ]; then mv "$next/$i" "$app/$i"; fi
done
rm -rf "$next"
mkdir -p "$app"/storage/{app,logs} "$app"/storage/framework/{cache/data,sessions,views} "$app/bootstrap/cache"
echo "The new backend files are in place."
value() { sed -n "s/^$1=//p" "$app/.env"; }
url=$(value APP_URL)
if ! answer=$(curl -sS --max-time 100 -w '\n%{http_code}' -X POST -H "Accept: application/json" -H "X-Deploy-Key: $(value DEPLOY_KEY)" "$url/api/deploy/migrate" 2>&1) || [ "${answer##*$'\n'}" != 200 ]; then
  echo "The files are uploaded, but $url did not answer correctly:"; printf '%s\n' "$answer" | head -c 600; echo
  echo "Check on the hosting: PHP version 8.3, document root ${app##*/}/public, and SSL turned on. Then run this again from GitHub."
  exit 1
fi
echo "The database is up to date. The backend is live."
E2
chmod 700 "$own/receive.sh"

mkdir -p "$HOME/.ssh"; chmod 700 "$HOME/.ssh"; touch "$HOME/.ssh/authorized_keys"; chmod 600 "$HOME/.ssh/authorized_keys"
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
ssh-keygen -q -t ed25519 -N '' -C bhatahishab-github -f "$tmp/key"
grep -v ' bhatahishab-github$' "$HOME/.ssh/authorized_keys" > "$tmp/keys" || true
[ ! -s "$tmp/keys" ] || [ -z "$(tail -c1 "$tmp/keys")" ] || echo >> "$tmp/keys"
printf 'command="bash %s/receive.sh",no-pty,no-port-forwarding,no-agent-forwarding,no-X11-forwarding %s\n' "$own" "$(cat "$tmp/key.pub")" >> "$tmp/keys"
cat "$tmp/keys" > "$HOME/.ssh/authorized_keys"
{ echo "login=$login"; echo "port=$port"; (ssh-keyscan -T 5 -p "$port" "${login#*@}" 2>/dev/null || true) | grep -v '^#' | sed 's/^/host=/' || true; cat "$tmp/key"; } > "$tmp/secret"

echo
echo "=============================================================="
echo "1. SETUP CODE, for creating your CEO account. Keep it private:"
sed -n 's/^SETUP_CODE=/   /p' "$app/.env"
echo
echo "2. GITHUB SECRET named HOSTING. Copy the whole line between the arrows:"
echo "vvvvvvvv"
base64 < "$tmp/secret" | tr -d '\n'; echo
echo "^^^^^^^^"
echo "Document root for this website: ${app##*/}/public"
echo "=============================================================="
