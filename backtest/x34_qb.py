"""x34 test 3 (owner 2026-12-11): a better QB projection. QBs are where Hashmark only ties Sleeper.
Inputs (all known before kickoff): the QB's previous games this and last season (up to 8): designed runs (carries minus
scrambles), scrambles, red-zone carries, dropbacks, air yards per dropback, CPOE, pass EPA per dropback, rush EPA; the
game's closing total and the team's implied total and spread; Hashmark's replayed projection (2021-26) and Sleeper's (2018-26).
Model: median (quantile .5) regression of real PPR points minus the projection on those inputs, per QB-week.
Two baselines and splits: (a) on Hashmark's projection, fit 2021-23, test 2024-26; (b) on Sleeper's projection, fit 2018-23,
test 2024-26 (more seasons; tells whether the inputs carry signal at all). Pass = test MAE better with a CI above 0 and
better in each test season. Outliers: games the QB left early (under 60% of his usual dropbacks with no blowout) are
listed separately; they can't be predicted and are kept in the test (no cherry-picking).
Usage: python3 backtest/x34_qb.py  (writes backtest/x34_qb.json)"""
import sys, gzip, csv, io, json, collections, random, statistics as st
import numpy as np
from sklearn.linear_model import QuantileRegressor
sys.path.insert(0, "scripts"); import proj_panel as PP
def rows(p): return csv.DictReader(io.TextIOWrapper(gzip.open(p), encoding="utf-8"))
fl = lambda x: float(x) if x not in ("", "NA", None) else 0.0
g2s, s2g = {}, {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): g2s[r["gsis_id"]] = s; s2g[s] = r["gsis_id"]
FIX = {"OAK": "LV", "SD": "LAC", "STL": "LA", "LAR": "LA", "JAC": "JAX", "WSH": "WAS"}; fx = lambda t: FIX.get(t, t)
GM = {}
for r in rows("bt/nfl/schedules.csv.gz"):
    if r["game_type"] != "REG": continue
    k = (int(r["season"]), int(r["week"])); sp = fl(r["spread_line"]); tl = fl(r["total_line"])
    GM[(k, fx(r["home_team"]))] = (tl, sp); GM[(k, fx(r["away_team"]))] = (tl, -sp)
G = collections.defaultdict(list)   # gsis -> [(y, w, team, feats)]
for y in range(2017, 2027):
    for r in rows(f"bt/nfl/pbp_player/{y}.csv.gz"):
        if r["season_type"] != "REG" or fl(r["dropbacks"]) < 5: continue
        db = fl(r["dropbacks"]); ca = fl(r["carries"]); sc = fl(r["scrambles"])
        G[r["gsis_id"]].append((y, int(r["week"]), fx(r["team"]), {"designed": max(0, ca - sc), "scr": sc, "rzc": fl(r["rz_carries"]), "db": db,
            "airdb": fl(r["pass_air"]) / db, "cpoe": fl(r["cpoe"]), "epadb": fl(r["pass_epa"]) / db, "repa": fl(r["rush_epa"])}))
for g in G: G[g].sort(key=lambda t: (t[0], t[1]))
def hist(g, y, w):
    L = [t for t in G.get(g, []) if (t[0], t[1]) < (y, w) and t[0] >= y - 1][-8:]
    if len(L) < 3: return None
    return {k: st.mean(t[3][k] for t in L) for k in L[0][3]}, L
SP, SA = {}, {}
for fn in ["bt/sleeper_proj.json.gz", "bt/sleeper_proj_old.json.gz"]: SP.update(json.load(gzip.open(fn, "rt"))["w"])
for fn in ["bt/sleeper_stats.json.gz", "bt/sleeper_stats_old.json.gz"]: SA.update(json.load(gzip.open(fn, "rt"))["w"])
HM = {(r["s"], r["w"], r["pid"]): r["hm"] for r in PP.build(range(2021, 2027)) if r["pos"] == "QB"}
FE = ["designed", "scr", "rzc", "db", "airdb", "cpoe", "epadb", "repa"]
R = []
for key, P in SP.items():
    y, w = map(int, key.split("-")); A = SA.get(key) or {}
    for pid, pr in P.items():
        g = s2g.get(pid); base = pr.get("pts_ppr") or 0
        if not g or base < 8: continue
        a = A.get(pid) or {}
        if not a.get("gp"): continue
        me = [t for t in G.get(g, []) if t[0] == y and t[1] == w]
        if not me: continue   # QB didn't drop back 5+ times (benched / not the starter): not a QB start
        h = hist(g, y, w)
        if not h: continue
        H, L = h; tm = me[0][2]; gm = GM.get(((y, w), tm))
        if not gm: continue
        tot, sp = gm; imp = tot / 2 + sp / 2
        early = me[0][3]["db"] < .6 * H["db"] and abs(sp) < 10
        R.append({"y": y, "w": w, "pid": pid, "a": a.get("pts_ppr") or 0, "sl": base, "hm": HM.get((y, w, pid)), "tot": tot, "imp": imp, "sp": sp, "early": early, **{k: H[k] for k in FE}})
out = {"rows": len(R), "left_early": sum(x["early"] for x in R)}
def X(L, base):
    return np.array([[x[base] / 20, x["designed"] / 5, x["scr"] / 3, x["rzc"], x["db"] / 35, x["airdb"] / 8, x["cpoe"] / 10, x["epadb"] * 5, x["repa"] / 3, (x["imp"] - 22) / 5, x["sp"] / 7] for x in L])
NAMES = ["proj", "designed runs", "scrambles", "rz carries", "dropbacks", "air yds/db", "cpoe", "pass epa/db", "rush epa", "implied total", "spread"]
random.seed(11)
def run(base, y0, y1):
    L = [x for x in R if x[base] is not None and y0 <= x["y"] <= 2026]; tr = [x for x in L if x["y"] <= y1]; te = [x for x in L if x["y"] > y1]
    ytr = np.array([x["a"] - x[base] for x in tr]); res = {}
    for alpha in (0, .002, .01, .03):
        q = QuantileRegressor(quantile=.5, alpha=alpha, solver="highs").fit(X(tr, base), ytr)
        p = q.predict(X(te, base)); b0 = np.array([abs(x["a"] - x[base]) for x in te]); b1 = np.array([abs(x["a"] - x[base] - d) for x, d in zip(te, p)])
        # median-only shift (no inputs) to separate "it just learned a bias" from real signal
        sh = float(np.median(ytr)); b2 = np.array([abs(x["a"] - x[base] - sh) for x in te])
        grp = collections.defaultdict(list)
        for i, x in enumerate(te): grp[(x["y"], x["w"])].append(i)
        Gs = list(grp.values()); D = []
        for _ in range(600):
            idx = [i for _ in range(len(Gs)) for i in random.choice(Gs)]; D.append(float(b0[idx].mean() - b1[idx].mean()))
        D.sort()
        res[str(alpha)] = {"train": len(tr), "test": len(te), "mae_base": round(float(b0.mean()), 4), "mae_new": round(float(b1.mean()), 4), "mae_shift_only": round(float(b2.mean()), 4),
                           "gain": round(float(b0.mean() - b1.mean()), 4), "ci90": [round(D[30], 4), round(D[569], 4)],
                           "by_year": {yy: round(float(b0[[x["y"] == yy for x in te]].mean() - b1[[x["y"] == yy for x in te]].mean()), 4) for yy in sorted(set(x["y"] for x in te))},
                           "without_left_early": round(float(b0[[not x["early"] for x in te]].mean() - b1[[not x["early"] for x in te]].mean()), 4),
                           "coef": dict(zip(NAMES, [round(c, 3) for c in q.coef_])), "icpt": round(float(q.intercept_), 3)}
    return res
out["hashmark_2021_23_to_24_26"] = run("hm", 2021, 2023)
out["sleeper_2018_23_to_24_26"] = run("sl", 2018, 2023)
# hard-to-see patterns: Hashmark's QB miss by group (median), test seasons
pat = {}
T = [x for x in R if x["hm"] is not None]
for lab, f in (("mobile (3+ designed runs)", lambda x: x["designed"] >= 3), ("pocket (<1 designed run)", lambda x: x["designed"] < 1), ("high total (48+)", lambda x: x["tot"] >= 48),
               ("low total (<41)", lambda x: x["tot"] < 41), ("big favorite (7+)", lambda x: x["sp"] >= 7), ("big underdog (7+)", lambda x: x["sp"] <= -7), ("left early", lambda x: x["early"])):
    S = [x for x in T if f(x)]
    pat[lab] = {"n": len(S), "median_miss_hm": round(st.median(x["a"] - x["hm"] for x in S), 2) if S else None, "median_miss_sleeper": round(st.median(x["a"] - x["sl"] for x in S), 2) if S else None,
                "mae_hm": round(st.mean(abs(x["a"] - x["hm"]) for x in S), 2) if S else None, "mae_sleeper": round(st.mean(abs(x["a"] - x["sl"]) for x in S), 2) if S else None}
out["patterns_2021_26"] = pat
json.dump(out, open("backtest/x34_qb.json", "w"), indent=1); print(json.dumps(out, indent=1))
# simple one-number rules on Hashmark's projection: hm + b x (QB's average designed runs / red-zone carries - league norm), fit 2021-23
simple = {}
T = [x for x in R if x["hm"] is not None]; tr = [x for x in T if x["y"] <= 2023]; te = [x for x in T if x["y"] >= 2024]
mae = lambda L, f: sum(abs(x["a"] - f(x)) for x in L) / len(L)
for k in ("designed", "rzc", "scr", "repa"):
    c = st.median(x[k] for x in tr); f = lambda b: (lambda x: x["hm"] + b * (x[k] - c))
    best = min([i / 20 for i in range(-20, 41)], key=lambda b: mae(tr, f(b)))
    d = [abs(x["a"] - x["hm"]) - abs(x["a"] - f(best)(x)) for x in te]
    grp = collections.defaultdict(list)
    for i, x in enumerate(te): grp[(x["y"], x["w"])].append(i)
    Gs = list(grp.values()); D = []
    for _ in range(1000):
        idx = [i for _ in range(len(Gs)) for i in random.choice(Gs)]; D.append(sum(d[i] for i in idx) / len(idx))
    D.sort()
    simple[k] = {"center": round(c, 2), "b": best, "gain": round(st.mean(d), 4), "ci90": [round(D[50], 4), round(D[949], 4)], "by_year": {yy: round(st.mean([v for v, x in zip(d, te) if x["y"] == yy]), 4) for yy in (2024, 2025, 2026)},
                 "mobile_gain": round(st.mean([v for v, x in zip(d, te) if x["designed"] >= 3]), 4), "pocket_gain": round(st.mean([v for v, x in zip(d, te) if x["designed"] < 1]), 4)}
out["simple"] = simple
# the same mobility pattern on the test seasons only (was it there before we looked?)
out["patterns_test_2024_26"] = {lab: round(st.median(x["a"] - x["hm"] for x in te if f(x)), 2) for lab, f in (("mobile", lambda x: x["designed"] >= 3), ("pocket", lambda x: x["designed"] < 1))}
out["patterns_train_2021_23"] = {lab: round(st.median(x["a"] - x["hm"] for x in tr if f(x)), 2) for lab, f in (("mobile", lambda x: x["designed"] >= 3), ("pocket", lambda x: x["designed"] < 1))}
json.dump(out, open("backtest/x34_qb.json", "w"), indent=1)
