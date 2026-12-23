#!/usr/bin/env bash
# Used by GitHub Actions. Sends the backend to the hosting with the secret HOSTING.
set -euo pipefail
t=$(mktemp -d); trap 'rm -rf "$t"' EXIT; umask 077
printf %s "$HOSTING" | tr -d ' \r\n' | base64 -d > "$t/secret" 2>/dev/null || { echo "The secret HOSTING is not complete. Copy the whole line again."; exit 1; }
login=$(sed -n 's/^login=//p' "$t/secret"); port=$(sed -n 's/^port=//p' "$t/secret")
sed -n 's/^host=//p' "$t/secret" > "$t/hosts"; sed -n '/BEGIN OPENSSH/,/END OPENSSH/p' "$t/secret" > "$t/key"
[ -n "$login" ] && grep -q 'END OPENSSH' "$t/key" || { echo "The secret HOSTING is not complete. Copy the whole line again."; exit 1; }
check=yes; [ -s "$t/hosts" ] || check=accept-new
tar czf - -C backend --exclude=./.env --exclude=./tests --exclude=./storage --exclude='./bootstrap/cache/*.php' . |
  ssh -i "$t/key" -p "$port" -o BatchMode=yes -o IdentitiesOnly=yes -o ConnectTimeout=30 -o StrictHostKeyChecking=$check -o UserKnownHostsFile="$t/hosts" "$login" deliver
