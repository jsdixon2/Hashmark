"""x42b: is injury history already priced? Dynasty (do) and redraft (ro) consensus ranks (bt/hv.json.gz, FantasyPros ECR via
DynastyProcess) taken in late January after season Y (dynasty) / mid-August before Y+1 (redraft). Per position, Y+1 points
per team game (missed games 0) and PPG when playing are regressed on log(rank) for everyone; the residual mean of each
injury group (x42 rows) is the part the market missed. Bases 2019-25 (ranks start Dec 2019); halves 2019-21 / 2022-25."""
import json, gzip, pickle, math, statistics as st, random, collections, csv, datetime
H = json.load(gzip.open("bt/hv.json.gz", "rt")); ids = H["ids"]; dates = H["d"]
rows = pickle.load(open("/tmp/x42_rows.pkl", "rb")); P = pickle.load(open("/tmp/x39_pw.pkl", "rb")); PWT = P["PWT"]
g2s = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): g2s[r["gsis_id"]] = s
def rankmap(key, target):
    best = min(range(len(dates)), key=lambda i: abs((datetime.date.fromisoformat(dates[i]) - target).days))
    if abs((datetime.date.fromisoformat(dates[best]) - target).days) > 25: return None
    lst = H["t"][key][best]
    if not lst: return None
    return {ids[j]: i + 1 for i, j in enumerate(lst)}
def nxt(y, g):
    L = PWT.get((y + 1, g))
    if not L: return None
    pl = [x for x in L if x[1]]
    return dict(ptg=sum(x[2] for x in L) / len(L), ppg=st.mean(x[2] for x in pl) if pl else None, av=len(pl) / len(L))
random.seed(13)
for key, when in (("do", lambda y: datetime.date(y + 1, 1, 25)), ("ro", lambda y: datetime.date(y + 1, 8, 15))):
    D = []
    for r in rows:
        if r["y"] < 2019: continue
        rm = rankmap(key, when(r["y"]))
        if not rm: continue
        s = g2s.get(r["g"]); rk = rm.get(s) if s else None
        if not rk or rk > 250: continue
        o = nxt(r["y"], r["g"])
        if not o: o = dict(ptg=0.0, ppg=None, av=0.0)
        D.append(dict(r=r, lr=math.log(rk), pos=r["pos"], o=o))
    # per-position quadratic fit on log rank
    def fitpos(X, yk):
        import itertools
        n = len(X); xs = [d["lr"] for d in X]; ys = [d["o"][yk] for d in X]
        # least squares y = a + b x + c x^2
        S = [[sum(x ** (i + j) for x in xs) for j in range(3)] for i in range(3)]; T = [sum(y * x ** i for x, y in zip(xs, ys)) for i in range(3)]
        # solve 3x3
        import copy
        A = copy.deepcopy(S); b = T[:]
        for i in range(3):
            p = A[i][i]
            for j in range(i + 1, 3):
                f = A[j][i] / p
                for k in range(3): A[j][k] -= f * A[i][k]
                b[j] -= f * b[i]
        c = [0] * 3
        for i in (2, 1, 0): c[i] = (b[i] - sum(A[i][k] * c[k] for k in range(i + 1, 3))) / A[i][i]
        return lambda x: c[0] + c[1] * x + c[2] * x * x
    print("=== market", "dynasty (late Jan)" if key == "do" else "redraft (mid Aug)", "n", len(D))
    for yk in ("ptg", "ppg"):
        res = {}
        for pos in ("QB", "RB", "WR", "TE"):
            X = [d for d in D if d["pos"] == pos and d["o"][yk] is not None]
            if len(X) < 30: continue
            f = fitpos(X, yk)
            for d in X: res[id(d)] = d["o"][yk] - f(d["lr"])
        print(" outcome:", "points per team game (missed = 0)" if yk == "ptg" else "PPG when playing")
        for nm, fl in (("season-ending injury", lambda r: r["se"]), ("season-ending knee/achilles/foot", lambda r: r["se_major"]), ("2+ season-ending (history)", lambda r: r["se_n"] >= 2),
                       ("soft-tissue this season", lambda r: r["soft"]), ("2+ soft-tissue (history)", lambda r: r["soft_rep"]), ("same body part twice+", lambda r: r["repeat"]),
                       ("3+ episodes (history)", lambda r: r["n_hist"] >= 3), ("any episode this season", lambda r: r["n_eps"] >= 1), ("no episode this season", lambda r: r["n_eps"] == 0)):
            out = []
            for hn, h in (("all", lambda y: True), ("19-21", lambda y: y <= 2021), ("22-25", lambda y: y >= 2022)):
                xs = [res[id(d)] for d in D if id(d) in res and fl(d["r"]) and h(d["r"]["y"])]
                if len(xs) < 8: out.append(f"{hn} n{len(xs)}"); continue
                bs = sorted(st.mean(random.choices(xs, k=len(xs))) for _ in range(1000))
                out.append(f"{hn} {st.mean(xs):+.2f} [{bs[25]:+.2f},{bs[974]:+.2f}] n{len(xs)}")
            print(f"   {nm:34s}", " | ".join(out))

# ---- re-rank test: move a group's log rank by delta (fit 2019-21), does the order match Y+1 production better (2022-25)?
print("=== re-rank test (dynasty late-Jan ranks); outcome Y+1 points per team game; Spearman within position, averaged")
def spear(a, b):
    def rk(x):
        o = sorted(range(len(x)), key=lambda i: x[i]); r = [0] * len(x)
        for j, i in enumerate(o): r[i] = j
        return r
    ra, rb = rk(a), rk(b); ma, mb = st.mean(ra), st.mean(rb)
    num = sum((x - ma) * (y - mb) for x, y in zip(ra, rb)); den = math.sqrt(sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb))
    return num / den if den else 0
Dd = []
for r in rows:
    if r["y"] < 2019: continue
    rm = rankmap("do", datetime.date(r["y"] + 1, 1, 25))
    if not rm: continue
    s = g2s.get(r["g"]); rk = rm.get(s) if s else None
    if not rk or rk > 250: continue
    o = nxt(r["y"], r["g"]) or dict(ptg=0.0)
    Dd.append(dict(r=r, lr=math.log(rk), pos=r["pos"], y=r["y"], out=o["ptg"]))
def score(X, groups):
    vals = []
    for y in sorted({d["y"] for d in X}):
        for pos in ("QB", "RB", "WR", "TE"):
            Z = [d for d in X if d["y"] == y and d["pos"] == pos]
            if len(Z) < 15: continue
            vals.append(spear([-(d["lr"] + sum(dl for f, dl in groups if f(d["r"]))) for d in Z], [d["out"] for d in Z]))
    return st.mean(vals)
tr = [d for d in Dd if d["y"] <= 2021]; te = [d for d in Dd if d["y"] >= 2022]
for nm, f in (("season-ending injury", lambda r: r["se"]), ("season-ending knee/achilles/foot", lambda r: r["se_major"]), ("any episode this season", lambda r: r["n_eps"] >= 1), ("same body part twice+", lambda r: r["repeat"])):
    grid = [x / 20 for x in range(0, 21)]
    best = max(grid, key=lambda dl: score(tr, [(f, dl)]))
    print(f"  {nm:34s} delta fit {best:.2f} log-rank (x{math.exp(best):.2f} rank) | train {score(tr, []):.4f} -> {score(tr, [(f, best)]):.4f} | held out 2022-25 {score(te, []):.4f} -> {score(te, [(f, best)]):.4f}")
    for dl in (.1, .2, .3, .5):
        print(f"      delta {dl}: held out {score(te, [(f, dl)]):.4f}")

print("=== combos + other outcomes (held out 2022-25), with per-year and bootstrap")
SE = lambda r: r["se"]; AE = lambda r: r["n_eps"] >= 1
def peryear(X, groups):
    out = {}
    for y in sorted({d["y"] for d in X}):
        out[y] = round(score([d for d in X if d["y"] == y], groups) - score([d for d in X if d["y"] == y], []), 4)
    return out
for nm, G in (("any .3", [(AE, .3)]), ("any .4", [(AE, .4)]), ("any .3 + season-ending .2", [(AE, .3), (SE, .2)]), ("any .2 + season-ending .3", [(AE, .2), (SE, .3)])):
    print(f"  {nm:30s} train {score(tr, G) - score(tr, []):+.4f} held out {score(te, G) - score(te, []):+.4f} per year {peryear(Dd, G)}")
# outcome 2: Y+1 market rank (late Jan Y+2) and two-season points
for d in Dd:
    rm2 = rankmap("do", datetime.date(d["y"] + 2, 1, 25)); s = g2s.get(d["r"]["g"])
    d["mk"] = -math.log(rm2.get(s, 400)) if rm2 else None
    o2 = nxt(d["y"] + 1, d["r"]["g"]); d["two"] = d["out"] + (o2["ptg"] if o2 else 0)
def score2(X, groups, key):
    vals = []
    for y in sorted({d["y"] for d in X}):
        for pos in ("QB", "RB", "WR", "TE"):
            Z = [d for d in X if d["y"] == y and d["pos"] == pos and d[key] is not None]
            if len(Z) < 15: continue
            vals.append(spear([-(d["lr"] + sum(dl for f, dl in groups if f(d["r"]))) for d in Z], [d[key] for d in Z]))
    return st.mean(vals) if vals else float("nan")
for key, nm in (("mk", "market a year later"), ("two", "two seasons of points (Y+1..Y+2)")):
    X = [d for d in Dd if d[key] is not None]; T1 = [d for d in X if d["y"] <= 2021]; T2 = [d for d in X if d["y"] >= 2022]
    for gn, G in (("any .3", [(AE, .3)]), ("any .3 + se .2", [(AE, .3), (SE, .2)])):
        print(f"  {nm:34s} {gn:16s} 2019-21 {score2(T1, [], key):.4f} -> {score2(T1, G, key):.4f} | 2022+ {score2(T2, [], key):.4f} -> {score2(T2, G, key):.4f}")
