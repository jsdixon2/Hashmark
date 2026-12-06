"""x28 (owner 2026-12-06, "go"): can usage predict BIG weeks beyond the projection? ("boom odds" for ceiling posts)
Population: QB/RB/WR/TE player-weeks 2018-26 with a Sleeper projection of 5+ half-PPR who played.
Boom = half-PPR >= QB 25 / RB 20 / WR 20 / TE 15.
Baseline = logistic on the projection only (what today's ranges imply: they depend on projection + position).
Full = baseline + usage from the player's previous games (up to 8, this and last season; no future info): air yards,
aDOT, deep targets, red-zone / end-zone targets, red-zone / goal-line carries, target share, share of points from TDs,
game-to-game volatility, best game vs average; + this game's over/under and spread.
Fit 2018-23, test 2024-26. Pass = better AUC AND log loss on the test seasons for the position, and calibrated.
Usage: python3 backtest/x28_boom.py
"""
import gzip, json, csv, io, collections, math, statistics as st, sys
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score, log_loss
def rows(p): return csv.DictReader(io.TextIOWrapper(gzip.open(p), encoding="utf-8"))
def f(x):
    try: return float(x)
    except: return 0.0
g2s = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): g2s[r["gsis_id"]] = s
P, A = {}, {}
for fn in ["bt/sleeper_proj.json.gz", "bt/sleeper_proj_old.json.gz"]: P.update(json.load(gzip.open(fn, "rt"))["w"])
for fn in ["bt/sleeper_stats.json.gz", "bt/sleeper_stats_old.json.gz"]: A.update(json.load(gzip.open(fn, "rt"))["w"])
FIX = {"OAK": "LV", "SD": "LAC", "STL": "LA", "LAR": "LA"}; fx = lambda t: FIX.get(t, t)
GM = {}
for r in rows("bt/nfl/schedules.csv.gz"):
    if r["game_type"] != "REG": continue
    k = (int(r["season"]), int(r["week"])); sp = f(r["spread_line"]); tl = f(r["total_line"])
    GM[(k, fx(r["home_team"]))] = (tl, sp); GM[(k, fx(r["away_team"]))] = (tl, -sp)
POS = {}
for r in rows("bt/nfl/players.csv.gz"):
    if r.get("gsis_id"): POS[r["gsis_id"]] = r.get("position") or r.get("position_group")
# per player chronological games
G = collections.defaultdict(list)
for y in range(2016, 2027):
    try: it = rows(f"bt/nfl/pbp_player/{y}.csv.gz")
    except FileNotFoundError: continue
    for r in it:
        if r["season_type"] != "REG": continue
        gid = r["gsis_id"]; s = g2s.get(gid); wk = int(r["week"]); key = f"{y}-{wk}"
        st_ = A.get(key, {}).get(s) if s else None
        pts = (st_ or {}).get("pts_half_ppr"); tdp = 0
        if st_: tdp = 4 * f(st_.get("pass_td")) + 6 * f(st_.get("rush_td")) + 6 * f(st_.get("rec_td"))
        G[gid].append(dict(y=y, w=wk, team=fx(r["team"]), s=s, pts=pts, tdp=tdp, tg=f(r["targets"]), ay=f(r["air_yards"]), dp=f(r["deep_targets"]),
                           rzt=f(r["rz_targets"]) + f(r["ez_targets"]), ezt=f(r["ez_targets"]), car=f(r["carries"]), rzc=f(r["rz_carries"]), glc=f(r["gl_carries"]),
                           ts=f(r["target_share"]), db=f(r["dropbacks"]), pair=f(r["pass_air"])))
TH = {"QB": 25, "RB": 20, "WR": 20, "TE": 15}
D = []
for gid, gs in G.items():
    pos = POS.get(gid)
    if pos not in TH: continue
    gs.sort(key=lambda z: (z["y"], z["w"]))
    for i, g in enumerate(gs):
        if g["y"] < 2018 or not g["s"] or g["pts"] is None: continue
        pr = P.get(f'{g["y"]}-{g["w"]}', {}).get(g["s"])
        if not pr or (pr.get("pts_half_ppr") or 0) < 5: continue
        prev = [z for z in gs[:i] if z["y"] >= g["y"] - 1 and z["pts"] is not None][-8:]
        n = len(prev); m = lambda k: sum(z[k] for z in prev) / n if n else 0
        pp = [z["pts"] for z in prev]; mp = st.mean(pp) if n else 0
        tg = m("tg")
        feat = dict(n3=1.0 if n >= 3 else 0.0, ay=m("ay"), adot=(m("ay") / tg) if tg > 0 else 0, dp=m("dp"), rzt=m("rzt"), ezt=m("ezt"), car=m("car"), rzc=m("rzc"), glc=m("glc"),
                    ts=m("ts"), tg=tg, pair=m("pair"), db=m("db"), tdsh=(sum(z["tdp"] for z in prev) / max(1, sum(pp))) if n else 0,
                    cv=(st.pstdev(pp) / mp) if n >= 3 and mp > 0 else 0, mx=(max(pp) / mp) if n >= 3 and mp > 0 else 0, mp=mp)
        tl, sp = GM.get(((g["y"], g["w"]), g["team"]), (0, 0))
        feat.update(tl=tl, sp=sp, it=tl / 2 + sp / 2 if tl else 0)
        D.append(dict(y=g["y"], pos=pos, proj=pr["pts_half_ppr"], boom=1 if g["pts"] >= TH[pos] else 0, act=g["pts"], **feat))
print(f"player-weeks {len(D)}; boom rate by position:", {p: f'{np.mean([d["boom"] for d in D if d["pos"]==p]):.3f} n {sum(1 for d in D if d["pos"]==p)}' for p in TH})
FE = {"QB": ["pair", "db", "tdsh", "cv", "mx", "tl", "sp", "it", "n3", "car", "rzc", "glc"],
      "RB": ["car", "rzc", "glc", "tg", "ts", "tdsh", "cv", "mx", "tl", "sp", "it", "n3"],
      "WR": ["ay", "adot", "dp", "rzt", "ezt", "ts", "tg", "tdsh", "cv", "mx", "tl", "sp", "it", "n3"],
      "TE": ["ay", "adot", "dp", "rzt", "ezt", "ts", "tg", "tdsh", "cv", "mx", "tl", "sp", "it", "n3"]}
out = {}
for pos in TH:
    import os; FE_, T0, T1 = map(int, os.environ.get("X28", "2023,2024,2026").split(","))
    tr = [d for d in D if d["pos"] == pos and d["y"] <= FE_]; te = [d for d in D if d["pos"] == pos and T0 <= d["y"] <= T1]
    def X(rows_, full):
        b = [[d["proj"], d["proj"] ** 2 / 20] for d in rows_]
        if not full: return np.array(b)
        return np.array([bb + [d[k] for k in FE[pos]] for bb, d in zip(b, rows_)])
    ytr = np.array([d["boom"] for d in tr]); yte = np.array([d["boom"] for d in te])
    res = {}
    for name, full in (("base", False), ("full", True)):
        Xtr, Xte = X(tr, full), X(te, full); mu, sd = Xtr.mean(0), Xtr.std(0) + 1e-9
        mdl = LogisticRegression(C=1.0, max_iter=2000).fit((Xtr - mu) / sd, ytr); p = mdl.predict_proba((Xte - mu) / sd)[:, 1]
        res[name] = dict(auc=roc_auc_score(yte, p), ll=log_loss(yte, p), p=p, coef=dict(zip(["proj", "proj2"] + (FE[pos] if full else []), mdl.coef_[0].round(3))))
    # bootstrap CI on the AUC gain (resample test rows)
    rng = np.random.default_rng(28); gains = []
    for _ in range(300):
        ix = rng.integers(0, len(yte), len(yte))
        if yte[ix].sum() < 5: continue
        gains.append(roc_auc_score(yte[ix], res["full"]["p"][ix]) - roc_auc_score(yte[ix], res["base"]["p"][ix]))
    gains.sort(); lo, hi = gains[int(.025 * len(gains))], gains[int(.975 * len(gains))]
    # same projection, different boom odds? within projection bins, top vs bottom third of the full model
    pf = res["full"]["p"]; prj = np.array([d["proj"] for d in te]); bins = np.quantile(prj, [0, .25, .5, .75, 1])
    spread = []
    for a, b in zip(bins[:-1], bins[1:]):
        ix = np.where((prj >= a) & (prj <= b))[0]
        if len(ix) < 60: continue
        o = ix[np.argsort(pf[ix])]; k = len(o) // 3
        spread.append((round(a, 1), round(b, 1), round(yte[o[:k]].mean(), 3), round(yte[o[-k:]].mean(), 3), round(pf[o[:k]].mean(), 3), round(pf[o[-k:]].mean(), 3)))
    # calibration of the full model (deciles)
    o = np.argsort(pf); cal = [(round(pf[c].mean(), 3), round(yte[c].mean(), 3), len(c)) for c in np.array_split(o, 5)]
    out[pos] = dict(n_train=len(tr), n_test=len(te), base_rate=round(yte.mean(), 3), auc_base=round(res["base"]["auc"], 4), auc_full=round(res["full"]["auc"], 4),
                    ll_base=round(res["base"]["ll"], 4), ll_full=round(res["full"]["ll"], 4), auc_gain_ci=[round(lo, 4), round(hi, 4)],
                    same_projection_bins=spread, calibration=cal, coef=res["full"]["coef"])
    print(f"\n{pos}: train {len(tr)} test {len(te)} (2024-26), boom rate {yte.mean():.3f}")
    print(f"  AUC  projection only {res['base']['auc']:.4f} -> with usage {res['full']['auc']:.4f}  (gain 95% CI {lo:+.4f} .. {hi:+.4f})")
    print(f"  log loss {res['base']['ll']:.4f} -> {res['full']['ll']:.4f}")
    print("  same projection, bottom vs top third of boom odds (proj bin: real boom rate low/high, said low/high):")
    for s in spread: print("   ", s)
    print("  calibration (said, happened, n):", cal)
    print("  coefficients:", {k: v for k, v in res["full"]["coef"].items() if abs(v) >= .05})
import os
if not os.environ.get("X28"): json.dump(out, open("backtest/x28_results.json", "w"), indent=1, default=float)
