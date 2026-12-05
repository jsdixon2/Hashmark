import json, sys
for l in open(sys.argv[1]):
    l = l.strip()
    if not l.startswith("{"): continue
    try: d = json.loads(l)
    except Exception: continue
    print(d.get("outcome"), (d.get("event") or {}).get("cron"), [x.get("message") for x in d.get("logs", [])][:3], [x.get("message") for x in d.get("exceptions", [])][:3])
