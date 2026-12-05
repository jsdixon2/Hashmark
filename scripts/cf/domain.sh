#!/usr/bin/env bash
# One-time domain setup for the Pages project; prints status only (no secrets). Needs T (token) and A (account id).
set -u
Z=$(curl -s -H "Authorization: Bearer $T" "https://api.cloudflare.com/client/v4/zones?name=hashmarkff.com")
echo "$Z" | python3 -c "import json,sys;d=json.load(sys.stdin);print('zones ok:',d.get('success'),[(z['name'],z['status']) for z in d.get('result') or []],[e.get('message') for e in d.get('errors',[])])"
for n in hashmarkff.com www.hashmarkff.com; do
  curl -s -X POST -H "Authorization: Bearer $T" -H "Content-Type: application/json" -d "{\"name\":\"$n\"}" \
    "https://api.cloudflare.com/client/v4/accounts/$A/pages/projects/hashmark/domains" |
    python3 -c "import json,sys;d=json.load(sys.stdin);r=d.get('result') or {};print('add $n:',d.get('success'),r.get('status'),[e.get('message') for e in d.get('errors',[])])"
done
sleep 30
curl -s -H "Authorization: Bearer $T" "https://api.cloudflare.com/client/v4/accounts/$A/pages/projects/hashmark/domains" |
  python3 -c "import json,sys;d=json.load(sys.stdin);[print('domain',r['name'],r.get('status'),(r.get('verification_data') or {}).get('status'),(r.get('validation_data') or {}).get('status'),(r.get('verification_data') or {}).get('error_message')) for r in d.get('result') or []]"
for u in https://hashmarkff.com/ https://www.hashmarkff.com/ https://data.hashmarkff.com/_status.json; do echo "$(curl -s -o /dev/null -w '%{http_code}' "$u") $u"; done
