"""x52 (owner 2026-12-12 "run all of those that improve the app"): can x28's QB usage edge be shipped on the APP's boom/bust
definition (x31: boom = top-12 QB week, bust = outside top-24, half-PPR, Sleeper projection >= 3) with inputs the app has?
A = shipped x31 (projection + square). B = A + game total, own implied total, own expected margin, QB carries per game
(last 8 games, this + last season), best game minus average, volatility (sd/mean), games in that window (all available
in the app from Sleeper weekly stats + the slate's lines). C = B + red-zone carries per game (pbp only; app may not have it).
Fit 2022-24 (as x31 QB), test 2025 and 2026 separately. Ship rule: B beats A on AUC AND log loss in BOTH test seasons, for
boom (bust reported too). Usage: python3 backtest/x52_qbboom.py -> backtest/x52_results.json
"""
import gzip, json, csv, io, collections, math, statistics as st
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score, log_loss
def rows(p): return csv.DictReader(io.TextIOWrapper(gzip.open(p), encoding="utf-8"))
def f(x):
    try: return float(x)
    except: return 0.0
g2s, POS = {}, {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): g2s[r["gsis_id"]] = s
    if r.get("sleeper_id") and r.get("position") in ("QB", "RB", "WR", "TE"): POS[str(r["sleeper_id"]).split(".")[0]] = r["position"]
P, A = {}, {}
for fn in ["bt/sleeper_proj.json.gz", "bt/sleeper_proj_old.json.gz"]: P.update(json.load(gzip.open(fn, "rt"))["w"])
for fn in ["bt/sleeper_stats.json.gz", "bt/sleeper_stats_old.json.gz"]: A.update(json.load(gzip.open(fn, "rt"))["w"])
FIX = {"OAK": "LV", "SD": "LAC", "STL": "LA", "LAR": "LA"}; fx = lambda t: FIX.get(t, t)
GM = {}
for r in rows("bt/nfl/schedules.csv.gz"):
    if r["game_type"] != "REG" or r["spread_line"] in ("", "NA"): continue
    k = (int(r["season"]), int(r["week"])); sp = f(r["spread_line"]); tl = f(r["total_line"])
    GM[(k, fx(r["home_team"]))] = (tl, sp); GM[(k, fx(r["away_team"]))] = (tl, -sp)
TEAM, RZC = {}, {}
for y in range(2017, 2027):
    try: it = rows(f"bt/nfl/pbp_player/{y}.csv.gz")
    except FileNotFoundError: continue
    for r in it:
        if r["season_type"] != "REG": continue
        s = g2s.get(r["gsis_id"])
        if s: TEAM[(y, int(r["week"]), s)] = fx(r["team"]); RZC[(y, int(r["week"]), s)] = f(r["rz_carries"])
# QB weekly ranks (x31 definition)
lab = {}; hist = collections.defaultdict(list)
for wk, sts in A.items():
    y, w = map(int, wk.split("-")); L = []
    for pid, s in sts.items():
        if POS.get(pid) == "QB" and s.get("gp") and "pts_half_ppr" in s: L.append((s["pts_half_ppr"], pid))
    L.sort(reverse=True)
    for i, (pts, pid) in enumerate(L):
        lab[(y, w, pid)] = (int(i < 12), int(i >= 24), pts); hist[pid].append((y, w, pts, f(sts[pid].get("rush_att"))))
for pid in hist: hist[pid].sort()
import os; THIS = os.environ.get("X52_THIS") == "1"  # app: this season's games only
D = []
for (y, w, pid), (bm, bs, pts) in lab.items():
    if y < 2022: continue
    pr = (P.get(f"{y}-{w}") or {}).get(pid, {}).get("pts_half_ppr")
    if pr is None or pr < 3: continue
    team = TEAM.get((y, w, pid)); g = GM.get(((y, w), team)) if team else None
    if not g: continue
    prev = [h for h in hist[pid] if (h[0], h[1]) < (y, w) and h[0] >= y - (0 if THIS else 1)][-8:]
    n = len(prev); pp = [h[2] for h in prev]; mu = sum(pp) / n if n else 0
    car = sum(h[3] for h in prev) / n if n else 0
    rz = [RZC.get((h[0], h[1], pid), 0) for h in prev]; rzc = sum(rz) / n if n else 0
    mx = (max(pp) - mu) if n else 0; cv = (st.pstdev(pp) / mu) if n > 1 and mu > 0 else 0
    tl, sp = g
    D.append(dict(y=y, boom=bm, bust=bs, proj=pr, tl=tl, it=(tl + sp) / 2, sp=sp, car=car, mx=mx, cv=cv, n=n, rzc=rzc))
print("QB rows", len(D), collections.Counter(d["y"] for d in D))
FA = lambda d: [d["proj"] / 10, (d["proj"] / 10) ** 2]
FB = lambda d: FA(d) + [d["tl"] / 10, d["it"] / 10, d["sp"] / 10, d["car"] / 5, d["mx"] / 10, d["cv"], d["n"] / 8]
FC = lambda d: FB(d) + [d["rzc"]]
tr = [d for d in D if d["y"] <= 2024]; out = {"n_train": len(tr)}
for k in ("boom", "bust"):
    res = {}
    ms = {nm: LogisticRegression(C=1.0 if nm != "A" else 100, max_iter=2000).fit(np.array([F(d) for d in tr]), [d[k] for d in tr]) for nm, F in (("A", FA), ("B", FB), ("C", FC))}
    for yr in (2025, 2026, "both"):
        te = [d for d in D if (d["y"] >= 2025 if yr == "both" else d["y"] == yr)]; yv = [d[k] for d in te]; r = {"n": len(te), "rate": round(sum(yv) / len(yv), 3)}
        for nm, F in (("A", FA), ("B", FB), ("C", FC)):
            p = ms[nm].predict_proba(np.array([F(d) for d in te]))[:, 1]
            r[nm] = dict(auc=round(roc_auc_score(yv, p), 4), ll=round(log_loss(yv, p), 4))
        if yr == "both":
            pB = ms["B"].predict_proba(np.array([FB(d) for d in te]))[:, 1]; yv = np.array(yv); q = np.quantile(pB, [0, .2, .4, .6, .8, 1]); cal = []
            for a, b in zip(q[:-1], q[1:]):
                s = (pB >= a) & (pB <= b); cal.append([round(float(pB[s].mean()), 3), round(float(yv[s].mean()), 3), int(s.sum())])
            r["calB"] = cal
            # same projection, different odds: projection 17-21, B's top vs bottom third
            mid = [(pB[i], yv[i]) for i, d in enumerate(te) if 17 <= d["proj"] <= 21]
            if len(mid) > 60:
                mid.sort(); t = len(mid) // 3
                r["proj17_21"] = dict(low_said=round(float(np.mean([a for a, _ in mid[:t]])), 3), low_hit=round(float(np.mean([b for _, b in mid[:t]])), 3),
                                      high_said=round(float(np.mean([a for a, _ in mid[-t:]])), 3), high_hit=round(float(np.mean([b for _, b in mid[-t:]])), 3), n=len(mid))
        res[str(yr)] = r
    mB = ms["B"]; res["coefB"] = dict(b0=round(float(mB.intercept_[0]), 4), b=[round(float(c), 4) for c in mB.coef_[0]],
                                      feats=["proj/10", "(proj/10)^2", "total/10", "implied/10", "margin/10", "rush_att/5", "(best-avg)/10", "sd/mean", "games/8"])
    out[k] = res
json.dump(out, open("backtest/x52_results%s.json" % ("_this" if THIS else ""), "w"), indent=1)
for k in ("boom", "bust"):
    for yr in ("2025", "2026", "both"):
        r = out[k][yr]; print(k, yr, "n", r["n"], "rate", r["rate"], "| A", r["A"], "| B", r["B"], "| C", r["C"])
    print(k, "calB", out[k]["both"]["calB"], out[k]["both"].get("proj17_21"))
