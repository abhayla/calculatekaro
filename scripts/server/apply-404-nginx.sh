#!/usr/bin/env bash
# One-time VPS step: make nginx answer unknown addresses with a real 404 (serves /404.html).
# Run as root on the VPS. Safe to run twice. It edits only the site file that serves
# /var/www/calculatekaro, keeps a backup, runs nginx -t, reloads, checks the result, and puts
# the backup back if anything fails. Needs the build with 404.html deployed first.
set -euo pipefail

SITE_ROOT="${SITE_ROOT:-/var/www/calculatekaro}"
NGINX_DIR="${NGINX_DIR:-/etc/nginx}"
RELOAD_CMD="${RELOAD_CMD:-systemctl reload nginx}"
CHECK_URL="${CHECK_URL:-}"   # test hook: full URL that must return 404; default uses the local server

die() { echo "STOPPED, nothing changed: $*" >&2; exit 1; }

[ -f "$SITE_ROOT/404.html" ] || die "$SITE_ROOT/404.html is missing. Deploy the latest build first."

mapfile -t FILES < <(grep -rlE "root[[:space:]]+$SITE_ROOT/?;" "$NGINX_DIR" --include='*' 2>/dev/null | grep -vE '\.(bak|orig|dpkg-.*)$|\.bak-' || true)
[ "${#FILES[@]}" -eq 1 ] || die "expected exactly one nginx file with 'root $SITE_ROOT;', found ${#FILES[@]}: ${FILES[*]:-none}"
FILE="${FILES[0]}"

if grep -qE 'error_page[[:space:]]+404[[:space:]]+/404\.html' "$FILE"; then
  echo "Already applied in $FILE. Nothing to do."; exit 0
fi

BACKUP="$FILE.bak-404-$(date +%Y%m%d%H%M%S)"
cp -p "$FILE" "$BACKUP"

restore() {
  echo "FAILED: $1. Restoring $BACKUP" >&2
  cp -p "$BACKUP" "$FILE"
  nginx -t >/dev/null 2>&1 && $RELOAD_CMD || true
  exit 1
}

python3 - "$FILE" <<'PY' || restore "could not edit the file safely"
import re, sys
path = sys.argv[1]
lines = open(path).read().split("\n")
fallback = re.compile(r"^(\s*)try_files\s+\$uri\s+\$uri/\s+/index\.html\s*;\s*$")
out, i, hits = [], 0, 0
while i < len(lines):
    m = fallback.match(lines[i])
    if not m:
        out.append(lines[i]); i += 1; continue
    hits += 1
    ind = m.group(1)
    out.append(f"{ind}try_files $uri $uri/ =404;")
    i += 1
    if i >= len(lines) or lines[i].strip() != "}":
        sys.exit(f"unexpected layout after try_files at line {i}")
    out.append(lines[i])
    base = ind[:-2] if len(ind) >= 2 else ""
    out += ["", f"{base}error_page 404 /404.html;", f"{base}location = /404.html {{", f"{ind}internal;", f"{base}}}"]
    i += 1
if hits == 0:
    sys.exit("no 'try_files $uri $uri/ /index.html;' line found")
open(path, "w").write("\n".join(out))
print(f"edited {hits} location block(s)")
PY

nginx -t || restore "nginx -t rejected the change"
$RELOAD_CMD || restore "reload failed"
sleep 1

probe() { # path, expected status
  local url code
  if [ -n "$CHECK_URL" ]; then url="${CHECK_URL%/}$1"; else url="http://127.0.0.1$1"; fi
  code=$(curl -s -o /dev/null -w '%{http_code}' -H 'Host: calculatekaro.in' --max-time 10 "$url" || true)
  # A server that redirects http to https answers 301 here; follow it with https on this machine.
  if [ "$code" = "301" ] && [ -z "$CHECK_URL" ]; then
    code=$(curl -sk -o /dev/null -w '%{http_code}' --resolve calculatekaro.in:443:127.0.0.1 --max-time 10 "https://calculatekaro.in$1" || true)
  fi
  [ "$code" = "$2" ] || restore "$1 answered $code, expected $2"
}
probe /no-such-page/ 404
probe /sitemap.xml 200
probe /car-cost-calculator/ 200

echo "Done. Unknown addresses now answer 404. Backup kept at $BACKUP"
