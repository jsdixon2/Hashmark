#!/usr/bin/env python3
"""Crash reports from the app (v183: R2 bucket hashmark-errors, err/<day>/<id>.json) grouped by message, last N days.
Numbers and code locations only (reports carry no user or league data). Usage: python3 scripts/diag/errors.py [days]"""
import json, os, sys, urllib.request, urllib.parse, datetime, collections
A, T = os.environ["CLOUDFLARE_ACCOUNT_ID"], os.environ["CLOUDFLARE_API_TOKEN"]
B = f"https://api.cloudflare.com/client/v4/accounts/{A}/r2/buckets/hashmark-errors/objects"
def get(u):
    r = urllib.request.urlopen(urllib.request.Request(u, headers={"Authorization": "Bearer " + T}), timeout=60); return r.read()
days = int(sys.argv[1]) if len(sys.argv) > 1 else 7
today = datetime.datetime.utcnow().date(); keys = []
for d in range(days):
    pre = f"err/{today - datetime.timedelta(days=d)}/"; cur = None
    while True:
        q = {"prefix": pre, "per_page": "1000"}
        if cur: q["cursor"] = cur
        j = json.loads(get(B + "?" + urllib.parse.urlencode(q)))
        keys += [o["key"] for o in j.get("result", [])]
        cur = (j.get("result_info") or {}).get("cursor")
        if not cur or not (j.get("result_info") or {}).get("is_truncated"): break
print(f"{len(keys)} reports in the last {days} days")
G = collections.defaultdict(lambda: [0, set(), set(), "", ""])
for k in keys[:3000]:
    try: x = json.loads(get(B + "/" + urllib.parse.quote(k, safe="")))
    except Exception as e: print("read failed", k, e); continue
    g = G[(x.get("k"), (x.get("m") or "")[:160])]; g[0] += 1; g[1].add(x.get("r")); g[2].add(x.get("v")); g[3] = k.split("/")[1]; g[4] = (x.get("s") or "")[:600]
for (kind, msg), (n, routes, vers, day, stack) in sorted(G.items(), key=lambda z: -z[1][0]):
    print(f"\n[{n}x] {kind}: {msg}\n   pages: {', '.join(sorted(r or '?' for r in routes))[:200]} | builds: {', '.join(sorted(v or '?' for v in vers))} | last {day}")
    print("   " + stack.replace("\n", "\n   ")[:600])
