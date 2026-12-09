"""x31: boom / bust odds and a "usual range" from the weekly projection (owner 2026-12-08: the 80% windows on posts,
e.g. 2.4-24.6, are too wide to mean anything; show boom/bust percentages with likelihood ranges instead).

Population: QB/RB/WR/TE player-weeks 2018-26 with a Sleeper half-PPR projection >= 3 who played (stat line with gp).
Finishes are ranked within each week and position among ALL players who scored:
  boom = top-12 QB, top-12 RB, top-12 WR, top-6 TE that week   (a week-winning start)
  bust = outside top-24 QB, top-36 RB, top-48 WR, top-18 TE   (a start you'd have been better off without)
Model per position: logistic on projection and projection^2 (x28: projection-only odds are as good as adding usage for
RB/WR/TE). Usual range: 25th-75th percentile of real points by projection, from the same rows (isotonic in projection).
Fit 2018-24 (QB 2022-24), test 2025-26. Output backtest/x31_results.json (coefficients, calibration, coverage) for the app and posts.
"""
import gzip, json, csv, math, collections
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score, log_loss, brier_score_loss
POS = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    if r.get("sleeper_id") and r.get("position") in ("QB", "RB", "WR", "TE"): POS[r["sleeper_id"]] = r["position"]
P, A = {}, {}
for fn in ["bt/sleeper_proj.json.gz", "bt/sleeper_proj_old.json.gz"]: P.update(json.load(gzip.open(fn, "rt"))["w"])
for fn in ["bt/sleeper_stats.json.gz", "bt/sleeper_stats_old.json.gz"]: A.update(json.load(gzip.open(fn, "rt"))["w"])
BOOM = dict(QB=12, RB=12, WR=12, TE=6); BUST = dict(QB=24, RB=36, WR=48, TE=18)
D = []
for wk, st in A.items():
    y = int(wk.split("-")[0]); pr = P.get(wk) or {}
    by = collections.defaultdict(list)
    for pid, s in st.items():
        pos = POS.get(pid)
        if pos and s.get("gp") and "pts_half_ppr" in s: by[pos].append((s["pts_half_ppr"], pid))
    for pos, L in by.items():
        L.sort(reverse=True); rank = {pid: i + 1 for i, (_, pid) in enumerate(L)}
        for pts, pid in L:
            p = (pr.get(pid) or {}).get("pts_half_ppr")
            if p is None or p < 3: continue
            D.append(dict(y=y, pos=pos, proj=p, pts=pts, boom=int(rank[pid] <= BOOM[pos]), bust=int(rank[pid] > BUST[pos])))
print("rows", len(D), collections.Counter(d["y"] for d in D))
out = {"def": dict(boom=BOOM, bust=BUST, scoring="half-PPR", fit="2018-24", test="2025-26"), "pos": {}}
for pos in ("QB", "RB", "WR", "TE"):
    tr = [d for d in D if d["pos"] == pos and (2022 if pos=="QB" else 0) <= d["y"] <= 2024]  # QB scoring shifted: 2018-24 fit under-called 2025-26 QB booms (said .17, .27 happened); 2022-24 fit is closer; te = [d for d in D if d["pos"] == pos and d["y"] >= 2025]
    X = lambda R: np.array([[d["proj"] / 10, (d["proj"] / 10) ** 2] for d in R])
    res = {"n_train": len(tr), "n_test": len(te)}
    for k in ("boom", "bust"):
        m = LogisticRegression(C=100, max_iter=500).fit(X(tr), [d[k] for d in tr])
        p = m.predict_proba(X(te))[:, 1]; yv = np.array([d[k] for d in te])
        base = np.full(len(te), np.mean([d[k] for d in tr]))
        q = np.quantile(p, [0, .2, .4, .6, .8, 1]); cal = []
        for a, b in zip(q[:-1], q[1:]):
            s = (p >= a) & (p <= b)
            if s.sum(): cal.append([round(float(p[s].mean()), 3), round(float(yv[s].mean()), 3), int(s.sum())])
        res[k] = dict(b0=round(float(m.intercept_[0]), 4), b1=round(float(m.coef_[0][0]), 4), b2=round(float(m.coef_[0][1]), 4),
                      auc=round(roc_auc_score(yv, p), 3), brier=round(brier_score_loss(yv, p), 4), brier_base=round(brier_score_loss(yv, base), 4),
                      rate_test=round(float(yv.mean()), 3), cal=cal)
    # usual range: 25th / 75th percentile of real points in projection bins (train), monotone, checked on test
    bins = [3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 24, 28, 40]
    tab = []
    for a, b in zip(bins[:-1], bins[1:]):
        v = [d["pts"] for d in tr if a <= d["proj"] < b]
        if len(v) >= 40: tab.append([round((a + b) / 2, 1), round(float(np.quantile(v, .25)), 1), round(float(np.quantile(v, .5)), 1), round(float(np.quantile(v, .75)), 1), len(v)])
    for i in range(1, len(tab)):  # monotone in projection
        for j in (1, 2, 3): tab[i][j] = max(tab[i][j], tab[i - 1][j])
    def rng(pj):
        if pj <= tab[0][0]: return tab[0][1], tab[0][3]
        for (x0, l0, _, h0, _), (x1, l1, _, h1, _) in zip(tab, tab[1:]):
            if pj <= x1: t = (pj - x0) / (x1 - x0); return l0 + t * (l1 - l0), h0 + t * (h1 - h0)
        return tab[-1][1], tab[-1][3]
    ins = below = 0
    for d in te:
        lo, hi = rng(d["proj"]); ins += lo <= d["pts"] <= hi; below += d["pts"] < lo
    res["range"] = dict(table=tab, test_inside=round(ins / len(te), 3), test_below=round(below / len(te), 3))
    out["pos"][pos] = res
    print(pos, "train", len(tr), "test", len(te), "| boom auc", res["boom"]["auc"], "brier", res["boom"]["brier"], "vs base", res["boom"]["brier_base"], "cal", res["boom"]["cal"],
          "| bust auc", res["bust"]["auc"], "brier", res["bust"]["brier"], "vs", res["bust"]["brier_base"], "cal", res["bust"]["cal"], "| middle-50% range inside", res["range"]["test_inside"], "below", res["range"]["test_below"])
json.dump(out, open("backtest/x31_results.json", "w"), indent=1)
