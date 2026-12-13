"""x54 (owner 2026-12-13, devy post: 'projected draft position for SF leagues'): where do Superflex dynasty rookie drafts take
a player, given his position and NFL draft pick? Data: bt/leagues.json.gz rookie drafts (type 2 leagues, every pick a rookie of
that season, 12 teams, superflex/2QB), NFL pick from backtest/dl/ids.csv draft_ovr. Per player-season: average rookie pick
(players in >= 40% of that season's drafts). Model per position: rookie pick ~ a + b*log(NFL pick), plus middle-half band of
residuals. Fit 2019-23, test 2024-26 (MAE in rookie picks) vs baseline = order of the class by NFL pick alone."""
import gzip, json, csv, collections, math, statistics as st
import numpy as np
L = json.load(gzip.open("bt/leagues.json.gz", "rt"))["leagues"]
info = {}
for r in csv.DictReader(open("backtest/dl/ids.csv")):
    s = r["sleeper_id"]
    if s not in ("", "NA") and r["draft_ovr"] not in ("", "NA"): info[s] = (r["position"], int(float(r["draft_year"])), int(float(r["draft_ovr"])))
def sf(l): return "SUPER_FLEX" in l["pos"] or l["pos"].count("QB") >= 2
D = collections.defaultdict(list)
for l in L.values():
    d = l.get("draft")
    if str(l["type"]) != "2" or not d or not sf(l) or int(l["n"]) != 12: continue
    y = int(d["season"]); ps = sorted(d["picks"], key=lambda p: (p[0], p[1]))
    if len(ps) < 24: continue
    ok = [p for p in ps if str(p[2]) in info and info[str(p[2])][1] == y]
    if len(ok) < .9 * len(ps): continue  # rookie-only drafts
    D[y].append([str(p[2]) for p in ps])
rows = []
for y, ds in sorted(D.items()):
    pk = collections.defaultdict(list)
    for d in ds:
        for i, s in enumerate(d): pk[s].append(i + 1)
    for s, v in pk.items():
        if s in info and len(v) >= .4 * len(ds) and info[s][0] in ("QB", "RB", "WR", "TE"):
            rows.append(dict(y=y, s=s, pos=info[s][0], nfl=info[s][2], rk=st.mean(v), n=len(ds)))
    print(y, "drafts", len(ds), "players", sum(1 for r in rows if r["y"] == y))
def fit(tr):
    M = {}
    for pos in ("QB", "RB", "WR", "TE"):
        xs = [r for r in tr if r["pos"] == pos]
        X = np.array([[1, math.log(r["nfl"])] for r in xs]); Y = np.array([math.log(r["rk"]) for r in xs])
        b = np.linalg.lstsq(X, Y, rcond=None)[0]; res = Y - X @ b
        M[pos] = dict(a=float(b[0]), b=float(b[1]), lo=float(np.percentile(res, 25)), hi=float(np.percentile(res, 75)), n=len(xs))
    return M
def pred(M, r): m = M[r["pos"]]; return math.exp(m["a"] + m["b"] * math.log(r["nfl"]))
tr = [r for r in rows if r["y"] <= 2023]; te = [r for r in rows if r["y"] >= 2024]; M = fit(tr)
def base(rs):  # class order by NFL pick alone
    out = {}
    for y in set(r["y"] for r in rs):
        ys = sorted([r for r in rs if r["y"] == y], key=lambda r: r["nfl"])
        for i, r in enumerate(ys): out[(y, r["s"])] = i + 1
    return out
B = base(te)
for nm, f in (("model", lambda r: pred(M, r)), ("class order by NFL pick", lambda r: B[(r["y"], r["s"])])):
    for lim in (12, 24, 999):
        xs = [r for r in te if r["rk"] <= lim]
        print("  held out 2024-26 %-24s rookie picks <= %3s: MAE %.2f picks (n %d)" % (nm, lim, st.mean(abs(f(r) - r["rk"]) for r in xs), len(xs)))
inside = [r for r in te if math.exp(M[r["pos"]]["a"] + M[r["pos"]]["b"] * math.log(r["nfl"]) + M[r["pos"]]["lo"]) <= r["rk"] <= math.exp(M[r["pos"]]["a"] + M[r["pos"]]["b"] * math.log(r["nfl"]) + M[r["pos"]]["hi"])]
print("  middle-half band held out: %.1f%% inside" % (100 * len(inside) / len(te)))
for pos in M: print(pos, {k: round(v, 3) if isinstance(v, float) else v for k, v in M[pos].items()})
Mall = fit(rows); json.dump(dict(fit_2019_23=M, fit_all=Mall), open("backtest/x54_results.json", "w"), indent=1)
def slot(p): p = round(p); return "%d.%02d" % ((p - 1) // 12 + 1, (p - 1) % 12 + 1)
for pos in ("QB", "RB", "WR", "TE"):
    print(pos, " ".join("NFL#%d->%s" % (k, slot(math.exp(Mall[pos]["a"] + Mall[pos]["b"] * math.log(k)))) for k in (1, 5, 10, 20, 32, 50, 75, 100)))
