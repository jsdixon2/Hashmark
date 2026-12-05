#!/usr/bin/env bash
curl -s -H "Authorization: Bearer $T" "https://api.cloudflare.com/client/v4/accounts/$A/pages/projects/hashmark/domains" |
  python3 -c "import json,sys;d=json.load(sys.stdin);[print('domain',r['name'],r.get('status'),(r.get('verification_data') or {}).get('error_message')) for r in d.get('result') or []]"
for u in https://hashmarkff.com/ https://www.hashmarkff.com/ https://hashmarkff.com/data/values.json https://hashmarkff.com/CLAUDE.md https://data.hashmarkff.com/_status.json; do echo "$(curl -s -o /tmp/b -w '%{http_code}' "$u") $u $(head -c 40 /tmp/b | tr -d '\n')"; done
curl -sI https://hashmarkff.com/ | grep -iE "^server|^cf-ray|strict-transport" | tr -d '\r'
echo "--- v183 checks"
curl -s https://jsdixon2.github.io/Hashmark/ | grep -o 'location.replace("https://hashmarkff.com/[^;]*' | head -1
curl -s -o /dev/null -w "POST _e %{http_code}\n" -X POST -H 'content-type: text/plain' --data '{"v":"check","k":"test","r":"ci","m":"deploy check"}' https://data.hashmarkff.com/_e
curl -s -o /dev/null -w "404 page %{http_code}\n" https://hashmarkff.com/nope.png
echo "--- cdn cache (second request should say HIT once the cache rule exists)"
for i in 1 2; do curl -s -o /dev/null -D - https://cdn.hashmarkff.com/sleeper/state/nfl | grep -iE "^(HTTP|cf-cache-status|cache-control|last-modified)" | tr -d '\r' | tr '\n' ' '; echo; done
