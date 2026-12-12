"""x47d: IR share by the injury known BEFORE the stint (official report body part in the 3 weeks before going on IR;
"in-game" = not on any report before = hurt in a game). x47b's body part also used reports after the stint, which only
exist for players who came back (a leak), so it is not used. Fit 2022-24, held out 2025-26, on top of p218's share."""
import pickle, csv, statistics as st, collections, random, sys
sys.path.insert(0, "scripts"); import rpt_ros as R
RW = pickle.load(open("/tmp/x37rows.pkl", "rb")); A, M = R.load_ros114()
P = pickle.load(open("/tmp/x39_pw.pkl", "rb")); PWT = P["PWT"]
s2g = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): s2g[s] = r["gsis_id"]
def app(r):
    old = R.app_old(r); c = M.get(r["pos"]); return (1 - A) * old + A * (R.fit(r, c) if c else old)
SH = [.235, .359, .422]; SOFT = {"hamstring", "ankle", "calf", "groin", "quad", "foot"}
D = []
for y, rows in RW.items():
    seen = set()
    for r in rows:
        g = s2g.get(r["pid"]); L = PWT.get((y, g)) if g else None
        if not L or r["gR"] < 1 or (r["pid"], r["w"]) in seen: continue
        cur = [x for x in L if x[0] == r["w"]]
        if not cur or cur[0][4] != "RES" or cur[0][5] not in ("R01", "R48", "R04", "R05"): continue
        seen.add((r["pid"], r["w"]))
        # start of the RES stint and reports before it
        ws = [x for x in L if x[0] <= r["w"]]; i = len(ws) - 1
        while i > 0 and ws[i - 1][4] == "RES": i -= 1
        start = ws[i][0]; pre = [x for x in L if start - 4 <= x[0] < start and x[7]]
        body = pre[-1][7] if pre else "in-game"
        grp = "soft tissue" if body in SOFT else "in-game" if body == "in-game" else "other known"
        h = dict(r); h["inj"] = None; h["proj"] = None; hv = app(h); n = r["gR"]
        D.append(dict(y=y, pos=r["pos"], grp=grp, body=body, ship=hv * SH[0 if n <= 5 else 1 if n <= 9 else 2], y_=r["yR"] / r["gR"]))
rom = lambda X: sum(d["y_"] for d in X) / max(1e-9, sum(d["ship"] for d in X))
tr = [d for d in D if d["y"] <= 2024]; te = [d for d in D if d["y"] >= 2025]
print("IR rows", len(D))
for key in ("grp", "body"):
    for v in sorted({d[key] for d in D}):
        a = [d for d in tr if d[key] == v]; b = [d for d in te if d[key] == v]
        if len(a) >= 8 and len(b) >= 5: print(f"  {key} {v:12s} train {rom(a):.2f} n {len(a)} | held out {rom(b):.2f} n {len(b)}")
F = {v: rom([d for d in tr if d["grp"] == v]) for v in {d["grp"] for d in tr}}
mae = lambda X, f: st.mean(abs(f(d) - d["y_"]) for d in X)
print("factors", {k: round(v, 2) for k, v in F.items()})
print("held out MAE shipped", round(mae(te, lambda d: d["ship"]), 3), "-> by group", round(mae(te, lambda d: d["ship"] * F[d["grp"]]), 3),
      "| mean shipped", round(st.mean(d["ship"] for d in te), 2), "group", round(st.mean(d["ship"] * F[d["grp"]] for d in te), 2), "real", round(st.mean(d["y_"] for d in te), 2))
for y in (2022, 2023, 2024, 2025, 2026):
    X = [d for d in D if d["y"] == y]; print("  ", y, len(X), round(mae(X, lambda d: d["ship"]), 3), "->", round(mae(X, lambda d: d["ship"] * F[d["grp"]]), 3))
random.seed(2); dd = [abs(d["ship"] - d["y_"]) - abs(d["ship"] * F[d["grp"]] - d["y_"]) for d in te]; bs = sorted(st.mean(random.choices(dd, k=len(dd))) for _ in range(2000))
print("gain CI", round(st.mean(dd), 3), round(bs[50], 3), round(bs[1949], 3))
