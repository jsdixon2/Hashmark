"""x60: print the CFBD recruiting ratings and usage joined to the e23 player ids (numbers only) as gzip+base64, so the devy
score tests can run without the key. Lines "X60 <chunk>"."""
import base64, gzip, json, os
import e23_fit_rec as RC
U = json.load(open(os.environ.get("X20_OUT", "/tmp/x20_cfbd.json")))
S = json.load(open("/tmp/b11/e23_rows_snap.json")); by = {r["id"]: r for r in RC.E.R}
out = {"rec": {}, "use": {}}
for r in RC.E.R:
    v = RC.rating(r)
    if v: out["rec"][r["id"]] = round(float(v), 4)
ids = set(by)
for k, v in U.items():
    if k.split("|")[0] in ids: out["use"][k] = [round(float(v.get(q) or 0), 4) if v.get(q) is not None else None for q in ("uo", "pa", "pt")]
b = base64.b64encode(gzip.compress(json.dumps(out).encode())).decode()
print("X60N", len(out["rec"]), len(out["use"]), len(b))
for i in range(0, len(b), 3000): print("X60 " + b[i:i + 3000])
