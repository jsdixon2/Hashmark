"""x53 (owner improvement #3, new inputs): does a player's recent snap-share trend explain Hashmark's misses?
Panel /tmp/panel.pkl (replayed Hashmark projection 'hm', real PPR 'a', 2021-26). From nflverse snap counts (offense_pct):
season-to-date share before the week, last game, last 2 games; trend = last-2 mean - season mean (games he played).
Correction: hm * (1 + b_pos * trend) and hm + c_pos * trend, b/c fit by least absolute error on 2021-23 (grid), graded
2024-26 (each season). Ship rule: MAE better on every test season and overall CI above 0."""
import pickle, csv, collections, statistics as st, random
P = pickle.load(open("/tmp/panel.pkl", "rb"))
pfr2s = {}
for r in csv.DictReader(open("/tmp/hm_dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("pfr_id") not in ("", "NA", None): pfr2s[r["pfr_id"]] = s
SN = collections.defaultdict(list)
for y in range(2021, 2027):
    for r in csv.DictReader(open(f"/tmp/hm_dl/snap_{y}.csv", encoding="utf-8")):
        if r.get("game_type") not in (None, "", "REG"): continue
        s = pfr2s.get(r.get("pfr_player_id"));
        if not s: continue
        try: SN[(y, s)].append((int(r["week"]), float(r["offense_pct"])))
        except: pass
for k in SN: SN[k].sort()
rows = []
for r in P:
    L = [x for x in SN.get((r["s"], r["pid"]), []) if x[0] < r["w"]]
    if len(L) < 3: continue
    sea = st.mean(x[1] for x in L); l2 = st.mean(x[1] for x in L[-2:]); tr = l2 - sea
    rows.append(dict(y=r["s"], pos=r["pos"], hm=r["hm"], a=r["a"], tr=tr, l1=L[-1][1] - sea))
print("rows", len(rows), collections.Counter(r["y"] for r in rows))
def mae(R, f): return st.mean(abs(r["a"] - f(r)) for r in R)
tr = [r for r in rows if r["y"] <= 2023]; te = [r for r in rows if r["y"] >= 2024]
for feat in ("tr", "l1"):
    for kind in ("mult", "add"):
        par = {}
        for pos in ("QB", "RB", "WR", "TE"):
            T = [r for r in tr if r["pos"] == pos]
            grid = [x / 10 for x in range(-20, 21)] if kind == "mult" else [x for x in range(-20, 21)]
            f = (lambda b: (lambda r: r["hm"] * (1 + b * r[feat]))) if kind == "mult" else (lambda c: (lambda r: r["hm"] + c * r[feat]))
            par[pos] = min(grid, key=lambda b: mae(T, f(b)))
        F = (lambda r: r["hm"] * (1 + par[r["pos"]] * r[feat])) if kind == "mult" else (lambda r: r["hm"] + par[r["pos"]] * r[feat])
        base = lambda r: r["hm"]
        line = [f"{feat} {kind} {par}"]
        for y in (2024, 2025, 2026):
            Y = [r for r in te if r["y"] == y]; line.append(f"{y} {mae(Y, base):.4f}->{mae(Y, F):.4f}")
        d = [abs(r["a"] - base(r)) - abs(r["a"] - F(r)) for r in te]; bs = []
        random.seed(1)
        for _ in range(400): s = [random.choice(d) for _ in d]; bs.append(st.mean(s))
        bs.sort(); line.append(f"all {mae(te, base):.4f}->{mae(te, F):.4f} gain CI [{bs[10]:+.4f},{bs[389]:+.4f}]")
        print(" | ".join(line))
