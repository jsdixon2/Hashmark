"""x47c: the recent-absence cut (roleAvail: untagged player who played 0 of the last 4 weeks x.25, 1 of the last 3-4 x.6;
replayed as app_old's prec cut) and the v114 model's missed-games term, for ACTIVE players at the checkpoints. Groups:
games played in the last 4 weeks (prec) x whether the absence was an injury (x39 episode) or not (benched / inactive /
other); real / shipped ratio and MAE, fit 2022-24, held out 2025-26. Candidate: a factor per (prec, injury) cell."""
import pickle, csv, statistics as st, collections, random, sys
sys.path.insert(0, "scripts"); import rpt_ros as R
RW = pickle.load(open("/tmp/x37rows.pkl", "rb")); A, M = R.load_ros114()
E = [e for e in pickle.load(open("/tmp/x39_eps.pkl", "rb")) if e["kind"] not in ("res_R59", "res_R40", "res_A01", "res_I01", "res_R33")]
s2g = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): s2g[s] = r["gsis_id"]
ST = {}
for y in range(2022, 2027):
    for r in csv.DictReader(open(f"/tmp/hm_dl/rw_{y}.csv", encoding="utf-8")):
        if r["game_type"] == "REG" and r["gsis_id"]: ST[(y, int(r["week"]), r["gsis_id"])] = r["status"]
byg = collections.defaultdict(list)
for e in E: byg[(e["y"], e["g"])].append(e)
def app(r):
    old = R.app_old(r); c = M.get(r["pos"]); v = (1 - A) * old + A * (R.fit(r, c) if c else old)
    if (r["inj"] or "").lower().startswith("out"): v *= .87
    return v
D = []
for y, rows in RW.items():
    seen = set()
    for r in rows:
        if r["gR"] < 1 or (r["pid"], r["w"]) in seen or r["w"] <= 2 or r["nrec"] < 3: continue
        seen.add((r["pid"], r["w"])); g = s2g.get(r["pid"])
        if not g or (r["inj"] or "") or ST.get((y, r["w"], g)) not in (None, "ACT"): continue
        inj_abs = any(e["w0"] < r["w"] and e["w0"] >= r["w"] - 5 for e in byg.get((y, g), []))
        D.append(dict(y=y, pos=r["pos"], prec=r["prec"], nrec=r["nrec"], inj=inj_abs, ship=app(r), y_=r["yR"] / r["gR"], r=r))
print("active rows", len(D))
rom = lambda X: sum(d["y_"] for d in X) / max(1e-9, sum(d["ship"] for d in X))
cell = lambda d: (min(d["prec"], 2) if d["prec"] < d["nrec"] else "all", "injury" if d["inj"] else "other")
tr = [d for d in D if d["y"] <= 2024]; te = [d for d in D if d["y"] >= 2025]
for c in sorted({cell(d) for d in D}, key=str):
    a = [d for d in tr if cell(d) == c]; b = [d for d in te if cell(d) == c]
    if a and b: print(f"  played {str(c[0]):3s} of last {'(missed some)' if c[0] != 'all' else 'all'} {c[1]:7s} train ratio {rom(a):.2f} n {len(a):4d} | held out {rom(b):.2f} n {len(b):4d} | mean real {st.mean(d['y_'] for d in b):.2f} shipped {st.mean(d['ship'] for d in b):.2f}")
grid = [x / 100 for x in range(50, 401, 5)]
F = {}
for c in {cell(d) for d in D}:
    a = [d for d in tr if cell(d) == c]
    F[c] = min(grid, key=lambda g: sum(abs(d["ship"] * g - d["y_"]) for d in a)) if len(a) >= 20 else 1.0
print("fitted factors", {str(k): v for k, v in F.items()})
mae = lambda X, f: st.mean(abs(f(d) - d["y_"]) for d in X)
random.seed(5)
for nm, X in (("missed 1+ recent games", [d for d in te if cell(d)[0] != "all"]), ("all active", te)):
    a, b = mae(X, lambda d: d["ship"]), mae(X, lambda d: d["ship"] * F[cell(d)])
    dd = [abs(d["ship"] - d["y_"]) - abs(d["ship"] * F[cell(d)] - d["y_"]) for d in X]; bs = sorted(st.mean(random.choices(dd, k=len(dd))) for _ in range(1000))
    print(f"  held out {nm:24s} MAE {a:.3f} -> {b:.3f} gain {a-b:+.3f} [{bs[25]:+.3f},{bs[974]:+.3f}] n {len(X)}")
for y in (2022, 2023, 2024, 2025, 2026):
    X = [d for d in D if d["y"] == y and cell(d)[0] != "all"]
    if X: print("   ", y, len(X), f"{mae(X, lambda d: d['ship']):.3f} -> {mae(X, lambda d: d['ship'] * F[cell(d)]):.3f}")
pickle.dump(F, open("/tmp/x47c.pkl", "wb"))
