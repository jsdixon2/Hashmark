"""x48b: offseason re-rank by injury this season, per position. Late-Jan dynasty rank shifted by +delta log-rank for
players who missed 25%+ of their team's games while hurt or ended the season on IR (x48 groups), delta fit per position on
base seasons 2019-21, graded on 2022-25: within-position Spearman with next season's points per team game, the next two
seasons', and the dynasty rank a year later (market agreement)."""
import pickle, math, statistics as st, collections, json, gzip, datetime, csv, random
rows = pickle.load(open("/tmp/x48_rows.pkl", "rb"))
H = json.load(gzip.open("bt/hv.json.gz", "rt")); ids = H["ids"]; dates = H["d"]
P = pickle.load(open("/tmp/x39_pw.pkl", "rb")); PWT = P["PWT"]
def spear(a, b):
    def rk(x):
        o = sorted(range(len(x)), key=lambda i: x[i]); r = [0] * len(x)
        for j, i in enumerate(o): r[i] = j
        return r
    ra, rb = rk(a), rk(b); ma, mb = st.mean(ra), st.mean(rb)
    n = sum((x - ma) * (y - mb) for x, y in zip(ra, rb)); d = math.sqrt(sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb))
    return n / d if d else 0
# need gsis per row for 2-season + market: rebuild keys from x48 (rows lack g) -> recompute quickly with the same order
# (x48 rows are built from PWT order; re-run the minimal parts here)
g2s = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): g2s[r["gsis_id"]] = s
def rankmap(target):
    best = min(range(len(dates)), key=lambda i: abs((datetime.date.fromisoformat(dates[i]) - target).days))
    if abs((datetime.date.fromisoformat(dates[best]) - target).days) > 25: return None
    lst = H["t"]["do"][best]; return {ids[j]: i + 1 for i, j in enumerate(lst)} if lst else None
F = lambda r: r["miss_share"] >= .25 or r["se"]
D = [r for r in rows]
# attach 2-season and next-year market via lr matching is not possible without ids; x48 stored s0/s1 only -> recompute
import importlib
print("rows", len(D), "flagged", sum(F(r) for r in D))
def score(X, delta, key):
    v = []
    for y in sorted({r["y"] for r in X}):
        for pos in ("QB", "RB", "WR", "TE"):
            Z = [r for r in X if r["y"] == y and r["pos"] == pos and r.get(key) is not None]
            if len(Z) < 15: continue
            v.append(spear([-(r["lr"] + (delta.get(pos, 0) if F(r) else 0)) for r in Z], [r[key] for r in Z]))
    return st.mean(v)
for r in D: r["ptg1"] = r["s1"]["ptg"]
tr = [r for r in D if r["y"] <= 2021]; te = [r for r in D if r["y"] >= 2022]
grid = [x / 20 for x in range(0, 21)]
delta = {}
for pos in ("QB", "RB", "WR", "TE"):
    delta[pos] = max(grid, key=lambda d: score([r for r in tr if r["pos"] == pos], {pos: d}, "ptg1"))
print("fitted delta per position (log rank):", delta)
for nm, dl in (("none", {}), ("per position", delta), ("pooled .3", {p: .3 for p in delta})):
    print(f"  {nm:14s} train {score(tr, dl, 'ptg1'):.4f} held out {score(te, dl, 'ptg1'):.4f}", {y: round(score([r for r in D if r['y'] == y], dl, 'ptg1') - score([r for r in D if r['y'] == y], {}, 'ptg1'), 4) for y in range(2019, 2026)})

# two seasons of points and the dynasty rank a year later (market agreement)
def ptg(y, g):
    L = PWT.get((y, g)); return sum(x[2] for x in L) / len(L) if L else 0.0
for r in D:
    r["two"] = r["s1"]["ptg"] + ptg(r["y"] + 2, r["g"]) if r["y"] + 2 <= 2026 else None
    rm = rankmap(datetime.date(r["y"] + 2, 1, 25)); r["mk"] = -math.log(rm.get(r["sid"], 400)) if rm else None
for key, nm in (("two", "two seasons of points"), ("mk", "dynasty rank a year later")):
    a = [r for r in D if r["y"] <= 2021]; b = [r for r in D if r["y"] >= 2022]
    print(f"  {nm:28s} none: 2019-21 {score(a, {}, key):.4f} 2022+ {score(b, {}, key):.4f} | per position: {score(a, delta, key):.4f} {score(b, delta, key):.4f}")
for pos in ("QB", "RB", "WR", "TE"):
    b = [r for r in D if r["y"] >= 2022 and r["pos"] == pos]
    print("   held out", pos, "next season", round(score(b, {}, "ptg1"), 4), "->", round(score(b, delta, "ptg1"), 4), "| market a year later", round(score(b, {}, "mk"), 4), "->", round(score(b, delta, "mk"), 4))

print("=== variant: flag = missed 25%+ of team games only (what the app can count from its game logs)")
F = lambda r: r["miss_share"] >= .25
d2 = {}
for pos in ("QB", "RB", "WR", "TE"):
    d2[pos] = max(grid, key=lambda d: score([r for r in tr if r["pos"] == pos], {pos: d}, "ptg1"))
print("  deltas", d2)
for key in ("ptg1", "two", "mk"):
    a = [r for r in D if r["y"] <= 2021]; b = [r for r in D if r["y"] >= 2022]
    print(f"  {key:5s} 2019-21 {score(a, {}, key):.4f} -> {score(a, d2, key):.4f} | 2022+ {score(b, {}, key):.4f} -> {score(b, d2, key):.4f}")
print("  per year next season", {y: round(score([r for r in D if r['y'] == y], d2, 'ptg1') - score([r for r in D if r['y'] == y], {}, 'ptg1'), 4) for y in range(2019, 2026)})
