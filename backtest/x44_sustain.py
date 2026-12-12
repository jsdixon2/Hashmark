"""x44 (owner 2026-12-12): the hand-set sustain score (index.html sustain(): games, recent snap share, share of points from
TDs, volatility, trend, age, depth chart, news) decides "Real breakout / Hold" vs "Sell high / Overheated" for players
scoring above expected. Replayed at weeks 5, 9, 12 of 2021-26 (PPR) for QB-TE with 4+ games and PPG >= 6:
pace = PPG when playing, expected = season xFP per game (ffopportunity; the app's verdict uses its fitted expected),
over-performers = pace - expected >= max(1.5, .15 x expected). Outcome: PPG when playing over the rest of the season.
Rules: (a) expect full regression to expected, (b) keep the pace, (c) the app: sustain >= .6 -> pace, else expected,
(d) fitted share of the gap kept, (e) fitted share by sustain bucket. Fit 2021-23, held out 2024-26."""
import csv, pickle, statistics as st, collections, random, math
P = pickle.load(open("/tmp/x39_pw.pkl", "rb")); PWT, info = P["PWT"], P["info"]
TD = {}; XFP = {}
for y in range(2021, 2027):
    for r in csv.DictReader(open(f"/tmp/hm_dl/pw_{y}.csv", encoding="utf-8")):
        if r.get("season_type") != "REG": continue
        TD[(y, int(r["week"]), r["player_id"])] = 6 * (float(r.get("rushing_tds") or 0) + float(r.get("receiving_tds") or 0)) + 4 * float(r.get("passing_tds") or 0)
    for r in csv.DictReader(open(f"/tmp/hm_dl/ep_{y}.csv", encoding="utf-8")):
        try: XFP[(y, int(float(r["week"])), r["player_id"])] = float(r.get("total_fantasy_points_exp") or 0)
        except ValueError: pass
dc = {}
import gzip
for y in range(2021, 2027):
    try:
        for r in csv.DictReader(gzip.open(f"bt/nfl/depth/{y}.csv.gz", "rt")):
            try: w = int(r.get("week") or 0)
            except ValueError: continue
            if r.get("depth_team") and r.get("gsis_id"): dc[(y, w, r["gsis_id"])] = min(dc.get((y, w, r["gsis_id"]), 9), int(float(r["depth_team"])))
    except Exception as ex: print("depth", y, ex)
def age(g, y):
    b = (info.get(g) or {}).get("birth") or ""
    try: return y - int(b[:4])
    except Exception: return None
rows = []
for (y, g), L in PWT.items():
    if y < 2021: continue
    pos = (info.get(g) or {}).get("pos")
    if pos not in ("QB", "RB", "WR", "TE"): continue
    for cw in (5, 9, 12):
        past = [x for x in L if x[0] < cw and x[1]]; fut = [x for x in L if x[0] >= cw and x[1]]
        if len(past) < 4 or len(fut) < 2: continue
        pace = st.mean(x[2] for x in past)
        if pace < 6: continue
        xs = [XFP.get((y, x[0], g)) for x in past]; xs = [v for v in xs if v is not None]
        if len(xs) < 3: continue
        exp = st.mean(xs); thr = max(1.5, .15 * exp)
        gap = pace - exp
        if abs(gap) < thr: continue
        n = len(past); sn = [x[3] * 100 for x in past[-3:] if x[3] is not None]; snap = st.mean(sn) if sn else None
        tdp = sum(TD.get((y, x[0], g), 0) for x in past) / max(1e-9, sum(x[2] for x in past))
        pts = [x[2] for x in past]; cv = st.pstdev(pts) / max(2, st.mean(pts))
        tr = (st.mean(pts[-3:]) - pace) / pace if pace else 0
        a = age(g, y); d1 = dc.get((y, cw, g)) or dc.get((y, cw - 1, g))
        rows.append(dict(y=y, pos=pos, pace=pace, exp=exp, gap=gap, n=n, snap=snap, tdp=tdp, cv=cv, tr=tr, age=a, dc=d1, fut=st.mean(x[2] for x in fut), nf=len(fut)))
# volatility percentile within position (app's c.vol is a 0-100 risk part; higher = more volatile)
for pos in ("QB", "RB", "WR", "TE"):
    X = sorted([r for r in rows if r["pos"] == pos], key=lambda r: r["cv"])
    for i, r in enumerate(X): r["vol"] = 100 * i / max(1, len(X) - 1)
AGE_CLIFF = {"QB": 34, "RB": 27, "WR": 29, "TE": 29}
def sustain(r):
    s = .35 + min(1, r["n"] / 8) * .15
    if r["snap"] is not None and r["pos"] != "QB": s += .18 if r["snap"] >= 75 else .08 if r["snap"] >= 60 else -.15 if r["snap"] < 45 else 0
    norm = .32 if r["pos"] == "QB" else .24; s += .12 if r["tdp"] <= norm else -min(.3, (r["tdp"] - norm) * 1.1)
    s += (50 - r["vol"]) / 50 * .1; s += .1 if r["tr"] < -.1 else -.1 if r["tr"] > .15 else 0
    if r["age"] is not None: s += .08 if r["age"] <= 25 else -.06 if r["age"] >= AGE_CLIFF[r["pos"]] else 0
    if r["dc"] == 1: s += .05
    return max(0, min(1, s))
for r in rows: r["su"] = sustain(r)
over = [r for r in rows if r["gap"] > 0]; under = [r for r in rows if r["gap"] < 0]
print("over-performers", len(over), "under", len(under))
tr_ = [r for r in over if r["y"] <= 2023]; te = [r for r in over if r["y"] >= 2024]
mae = lambda X, f: st.mean(abs(f(r) - r["fut"]) for r in X)
kept = lambda X: sum((r["fut"] - r["exp"]) * r["gap"] for r in X) / sum(r["gap"] ** 2 for r in X)
k = kept(tr_); print("share of the gap kept (fit 2021-23): %.2f, held-out 2024-26: %.2f" % (k, kept(te)))
for nm, f in (("(a) full regression to expected", lambda r: r["exp"]), ("(b) keep the pace", lambda r: r["pace"]),
              ("(c) app: sustain>=.6 keeps pace", lambda r: r["pace"] if r["su"] >= .6 else r["exp"]), (f"(d) keep {k:.2f} of the gap", lambda r: r["exp"] + k * r["gap"])):
    print(f"  {nm:36s} train {mae(tr_, f):.3f}  held out {mae(te, f):.3f}")
for lo, hi in ((0, .4), (.4, .6), (.6, 1.01)):
    A = [r for r in tr_ if lo <= r["su"] < hi]; B = [r for r in te if lo <= r["su"] < hi]
    print(f"  sustain {lo}-{hi}: kept share train {kept(A):.2f} (n {len(A)}) held out {kept(B) if B else float('nan'):.2f} (n {len(B)}) | future beat expected: {sum(r['fut']>r['exp'] for r in B)/max(1,len(B)):.0%} | stayed at pace+: {sum(r['fut']>=r['pace'] for r in B)/max(1,len(B)):.0%}")
# per-ingredient: correlation of each with kept share (fut-exp)/gap on all over-performers
def corr(a, b):
    ma, mb = st.mean(a), st.mean(b); return sum((x - ma) * (y - mb) for x, y in zip(a, b)) / math.sqrt(sum((x - ma) ** 2 for x in a) * sum((y - mb) ** 2 for y in b))
for f in ("su", "snap", "tdp", "vol", "tr", "n", "age"):
    for nm, X in (("21-23", tr_), ("24-26", te)):
        Z = [r for r in X if r[f] is not None]
        print(f"   corr({f}, gap kept) {nm}: {corr([r[f] for r in Z], [(r['fut'] - r['exp']) / r['gap'] for r in Z]):+.3f}", end="")
    print()
pickle.dump(rows, open("/tmp/x44_rows.pkl", "wb"))
