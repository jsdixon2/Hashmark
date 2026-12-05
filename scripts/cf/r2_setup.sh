#!/usr/bin/env bash
# Public read-only R2 domain cdn.hashmarkff.com (no Worker in the path: R2 reads, not Worker requests), CORS for GET/HEAD,
# and a cache rule if the token allows it. Prints status only. Needs T (token) and A (account id).
set -u
API=https://api.cloudflare.com/client/v4
j(){ python3 -c "import json,sys;d=json.load(sys.stdin);print('$1:',d.get('success'),json.dumps(d.get('result'))[:300] if d.get('result') is not None else '',[e.get('message') for e in d.get('errors',[])])"; }
Z=$(curl -s -H "Authorization: Bearer $T" "$API/zones?name=hashmarkff.com" | python3 -c "import json,sys;print((json.load(sys.stdin).get('result') or [{}])[0].get('id',''))")
echo "zone found: $([ -n "$Z" ] && echo yes || echo no)"
curl -s -X PUT -H "Authorization: Bearer $T" -H "Content-Type: application/json" "$API/accounts/$A/r2/buckets/hashmark-data/cors" \
  -d '{"rules":[{"allowed":{"origins":["*"],"methods":["GET","HEAD"],"headers":["*"]},"exposeHeaders":["Last-Modified","ETag","Content-Length"],"maxAgeSeconds":86400}]}' | j cors
curl -s -H "Authorization: Bearer $T" "$API/accounts/$A/r2/buckets/hashmark-data/domains/custom" | j domains_before
curl -s -X POST -H "Authorization: Bearer $T" -H "Content-Type: application/json" "$API/accounts/$A/r2/buckets/hashmark-data/domains/custom" \
  -d "{\"domain\":\"cdn.hashmarkff.com\",\"zoneId\":\"$Z\",\"enabled\":true,\"minTLS\":\"1.2\"}" | j domain_add
# cache everything on cdn.hashmarkff.com, honouring each object's Cache-Control (needs zone Cache Rules permission)
curl -s -H "Authorization: Bearer $T" "$API/zones/$Z/rulesets/phases/http_request_cache_settings/entrypoint" | j cache_entry
curl -s -X PUT -H "Authorization: Bearer $T" -H "Content-Type: application/json" "$API/zones/$Z/rulesets/phases/http_request_cache_settings/entrypoint" \
  -d '{"rules":[{"description":"cdn: cache R2 copies","expression":"(http.host eq \"cdn.hashmarkff.com\")","action":"set_cache_settings","action_parameters":{"cache":true,"edge_ttl":{"mode":"respect_origin"},"browser_ttl":{"mode":"respect_origin"}}}]}' | j cache_rule
sleep 45
curl -s -H "Authorization: Bearer $T" "$API/accounts/$A/r2/buckets/hashmark-data/domains/custom" | j domains_after
for u in https://cdn.hashmarkff.com/sleeper/state/nfl https://cdn.hashmarkff.com/_status.json; do
  echo "$(curl -s -o /tmp/b -D /tmp/h -w '%{http_code}' -H 'Origin: https://hashmarkff.com' "$u") $u $(head -c 60 /tmp/b)"; grep -iE "^(access-control|last-modified|cf-cache|cache-control|x-amz)" /tmp/h | tr -d '\r'; done
