#!/usr/bin/env bash
# Picks the newest Instagram token: the copy refreshed into the private R2 bucket (hashmark-private/ig/token.json) if
# there is one, else the IG_TOKEN repo secret. Masks it in logs and exports IG_TOKEN to later steps.
set -euo pipefail
tok=""
if npx -y wrangler@3.114.0 r2 object get hashmark-private/ig/token.json --file /tmp/igtok.json >/dev/null 2>&1; then
  tok=$(python3 -c "import json;print(json.load(open('/tmp/igtok.json')).get('access_token',''))" 2>/dev/null || true)
  rm -f /tmp/igtok.json
  # a dead refreshed copy (e.g. the owner generated a new token since) falls back to the secret
  if [ -n "$tok" ] && ! curl -sf -o /dev/null "https://graph.$(case $tok in EAA*) echo facebook;; *) echo instagram;; esac).com/v23.0/me?access_token=$tok"; then tok=""; fi
fi
[ -n "$tok" ] && src="refreshed copy" || { tok="${IG_TOKEN_SECRET:-}"; src="repo secret"; }
[ -n "$tok" ] || { echo "No Instagram token yet: add the IG_TOKEN repo secret"; exit 1; }
echo "::add-mask::$tok"
tok=$(printf %s "$tok" | tr -d '\r\n\t "'"'"'')   # strip stray spaces, quotes, line breaks from pasting
python3 - "$tok" <<'PY2'
import sys,re;t=sys.argv[1]
kind='Facebook-type (EAA...)' if t.startswith('EAA') else 'Instagram-type (IG...)' if t.startswith('IG') else 'UNKNOWN type (expected to start with EAA or IG)'
print(f"token check: starts {t[:3]!r}, {len(t)} characters, {kind}, only letters/digits/_-: {bool(re.fullmatch(r'[A-Za-z0-9_\-]+',t))}")
PY2
for h in instagram facebook; do echo "probe graph.$h.com/me: $(curl -s "https://graph.$h.com/v23.0/me?access_token=$tok" | python3 -c "import json,sys;d=json.load(sys.stdin);print(d.get('error',{}).get('message') or 'OK '+','.join(d))" 2>/dev/null)"; done
echo "IG_TOKEN=$tok" >> "$GITHUB_ENV"
echo "Instagram token from the $src"
