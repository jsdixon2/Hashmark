"""x33 test 2 (owner 2026-12-11): when a team's key target or carry earner is out, do his teammates beat their projections?
Key player (before week w, from this season's earlier games he played, up to the last 4): target share >= .18 or carry
share >= .40. He is "out" in week w when he has no offensive snaps that week (nflverse snap counts) after playing 2+ of the
team's previous 4 games. Timing: listed Out/Doubtful on the final injury report (known by Friday) vs late (Questionable or
not listed, then inactive).
Teammates = QB/RB/WR/TE of the same team that week with a Sleeper projection 3+ (PPR) who played. Residuals: real points
minus Hashmark's replayed projection (scripts/proj_panel.py, 2021-26) and minus Sleeper's projection (2018-26).
Model: residual ~ vacated target share x the teammate's own target share (and the same for carries), by position, fit
2021-23, test 2024-26 on Hashmark's projection; median regression. Pass = test MAE better, CI from resampling team-weeks.
Usage: python3 backtest/x33_teammate.py  (writes backtest/x33_teammate.json)"""
import sys, gzip, csv, io, json, collections, random, statistics as st
import numpy as np
sys.path.insert(0, "scripts"); import proj_panel as PP
def rows(p): return csv.DictReader(io.TextIOWrapper(gzip.open(p), encoding="utf-8"))
fl = lambda x: float(x) if x not in ("", "NA", None) else 0.0
g2s, s2g = {}, {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): g2s[r["gsis_id"]] = s; s2g[s] = r["gsis_id"]
FIX = {"OAK": "LV", "SD": "LAC", "STL": "LA", "LAR": "LA", "JAC": "JAX", "WSH": "WAS"}; fx = lambda t: FIX.get(t, t)
YRS = range(2018, 2027)
USE = {}; TEAMW = collections.defaultdict(lambda: [0.0, 0.0])   # (y,w,team) -> team targets, carries
for y in YRS:
    for r in rows(f"bt/nfl/pbp_player/{y}.csv.gz"):
        if r["season_type"] != "REG": continue
        k = (y, int(r["week"]), fx(r["team"]), r["gsis_id"]); t, c = fl(r["targets"]), fl(r["carries"])
        USE[k] = (t, c); TEAMW[k[:3]][0] += t; TEAMW[k[:3]][1] += c
SNAP = {}; TEAMG = collections.defaultdict(set); POS = {}
for y in YRS:
    for r in rows(f"bt/nfl/snaps/{y}.csv.gz"):
        if r["game_type"] != "REG": continue
        w = int(r["week"]); t = fx(r["team"]); TEAMG[(y, t)].add(w)
        if fl(r["offense_snaps"]) > 0: SNAP[(y, w, r["gsis_id"])] = t; POS[r["gsis_id"]] = r["position"]
INJ = {}
for y in YRS:
    try:
        for r in rows(f"bt/nfl/injuries/{y}.csv.gz"):
            if r.get("game_type", "REG") == "REG": INJ[(y, int(r["week"]), r["gsis_id"])] = r["report_status"]
    except FileNotFoundError: pass
# per team-season, player shares by week played
share = collections.defaultdict(dict)   # (y, team, gsis) -> {w: (tshare, cshare)}
for (y, w, t, g), (tg, ca) in USE.items():
    T = TEAMW[(y, w, t)]; share[(y, t, g)][w] = (tg / T[0] if T[0] else 0, ca / T[1] if T[1] else 0)
def prior(y, t, g, w):
    ws = sorted(x for x in share.get((y, t, g), {}) if x < w)[-4:]
    if not ws: return None
    v = [share[(y, t, g)][x] for x in ws]; return (st.mean(a for a, _ in v), st.mean(b for _, b in v), len(ws))
# key players out, by team-week
OUT = collections.defaultdict(list)   # (y, w, team) -> [(gsis, tshare, cshare, timing)]
for (y, t, g), d in share.items():
    for w in sorted(TEAMG[(y, t)]):
        if (y, w, g) in SNAP: continue
        p = prior(y, t, g, w)
        if not p or p[2] < 2: continue
        prevg = sorted(x for x in TEAMG[(y, t)] if x < w)[-4:]
        if sum(1 for x in prevg if (y, x, g) in SNAP) < 2: continue
        if p[0] < .18 and p[1] < .40: continue
        # still with the team? (traded/released players disappear for good: count only if he plays again for this team or is on the injury report)
        later = any((y, x, g) in SNAP and SNAP[(y, x, g)] == t for x in TEAMG[(y, t)] if x > w)
        stt = INJ.get((y, w, g), "")
        if not later and not stt: continue
        OUT[(y, w, t)].append((g, p[0], p[1], "early" if stt in ("Out", "Doubtful") else "late"))
# projections: Hashmark replay (2021-26) + Sleeper (2018-26)
SP, SA = {}, {}
for fn in ["bt/sleeper_proj.json.gz", "bt/sleeper_proj_old.json.gz"]: SP.update(json.load(gzip.open(fn, "rt"))["w"])
for fn in ["bt/sleeper_stats.json.gz", "bt/sleeper_stats_old.json.gz"]: SA.update(json.load(gzip.open(fn, "rt"))["w"])
HM = {(r["s"], r["w"], r["pid"]): r["hm"] for r in PP.build(range(2021, 2027))}
R = []
for key, P in SP.items():
    y, w = map(int, key.split("-")); A = SA.get(key) or {}
    for pid, pr in P.items():
        g = s2g.get(pid); base = pr.get("pts_ppr") or 0
        if not g or base < 3 or (y, w, g) not in SNAP: continue
        a = A.get(pid) or {}
        if not a.get("gp"): continue
        pos = POS.get(g)
        if pos not in ("QB", "RB", "WR", "TE"): continue
        t = SNAP[(y, w, g)]; outs = [o for o in OUT.get((y, w, t), []) if o[0] != g]; me = prior(y, t, g, w) or (0, 0, 0)
        vt = sum(o[1] for o in outs); vc = sum(o[2] for o in outs)
        R.append({"y": y, "w": w, "t": t, "pid": pid, "pos": pos, "a": a.get("pts_ppr") or 0, "sl": base, "hm": HM.get((y, w, pid)),
                  "vt": vt, "vc": vc, "mt": me[0], "mc": me[1], "n": len(outs), "late": any(o[3] == "late" for o in outs), "early": any(o[3] == "early" for o in outs),
                  "outpos": sorted(set(POS.get(o[0], "?") for o in outs))})
out = {"rows": len(R), "events_teamweeks": sum(1 for v in OUT.values() if v), "by": {}}
def stats_(L, k):
    v = [x["a"] - x[k] for x in L if x[k] is not None]; return (round(st.mean(v), 3), len(v)) if v else (None, 0)
# 1. raw residuals: teammates with a key player out vs everyone else
for pos in ("QB", "RB", "WR", "TE"):
    L = [x for x in R if x["pos"] == pos]; o = {}
    for lab, f in (("no_one_out", lambda x: x["n"] == 0), ("key_out", lambda x: x["n"] > 0), ("out_early", lambda x: x["early"] and not x["late"]), ("out_late", lambda x: x["late"]),
                   ("big_vacated_tgt", lambda x: x["vt"] >= .2), ("big_vacated_car", lambda x: x["vc"] >= .4)):
        S = [x for x in L if f(x)]; o[lab] = {"sleeper": stats_(S, "sl"), "hashmark": stats_([x for x in S if x["y"] >= 2021], "hm")}
    out["by"][pos] = o
# 2. by the teammate's role: next man up (same position as the out player, top share among the rest) vs others
nm = collections.defaultdict(list)
for x in R:
    if x["n"] == 0: continue
    same = x["pos"] in x["outpos"]
    nm[("same_pos" if same else "other_pos", x["pos"])].append(x)
out["role"] = {f"{k[0]} {k[1]}": {"sleeper": stats_(v, "sl"), "hashmark": stats_([x for x in v if x["y"] >= 2021], "hm")} for k, v in sorted(nm.items())}
# 3. model on Hashmark's projection: fit 2021-23, test 2024-26
from sklearn.linear_model import QuantileRegressor
res = {}
random.seed(3)
for pos in ("QB", "RB", "WR", "TE"):
    L = [x for x in R if x["pos"] == pos and x["hm"] is not None and x["y"] >= 2021]
    X = lambda S: np.array([[x["vt"] * x["mt"] * 10, x["vc"] * x["mc"] * 10, x["vt"], x["vc"], (x["vt"] + x["vc"]) * x["late"]] for x in S])
    tr = [x for x in L if x["y"] <= 2023]; te = [x for x in L if x["y"] >= 2024]
    ytr = np.array([x["a"] - x["hm"] for x in tr])
    q = QuantileRegressor(quantile=.5, alpha=0, solver="highs", fit_intercept=False).fit(X(tr), ytr)
    adj = q.predict(X(te)); base = np.array([abs(x["a"] - x["hm"]) for x in te]); new = np.array([abs(x["a"] - x["hm"] - d) for x, d in zip(te, adj)])
    aff = np.array([x["n"] > 0 for x in te])
    # CI by team-week resampling
    grp = collections.defaultdict(list)
    for i, x in enumerate(te): grp[(x["y"], x["w"], x["t"])].append(i)
    G = list(grp.values()); D = []
    for _ in range(300):
        idx = [i for _ in range(len(G)) for i in random.choice(G)]
        D.append(float(base[idx].mean() - new[idx].mean()))
    D.sort()
    res[pos] = {"coef": [round(c, 3) for c in q.coef_], "test_n": len(te), "affected_n": int(aff.sum()), "mae_hm": round(float(base.mean()), 4), "mae_new": round(float(new.mean()), 4),
                "gain": round(float(base.mean() - new.mean()), 4), "ci": [round(D[7], 4), round(D[292], 4)],
                "affected_mae_hm": round(float(base[aff].mean()), 4) if aff.any() else None, "affected_mae_new": round(float(new[aff].mean()), 4) if aff.any() else None,
                "by_year": {yy: round(float(base[[x["y"] == yy for x in te]].mean() - new[[x["y"] == yy for x in te]].mean()), 4) for yy in (2024, 2025, 2026)}}
out["model"] = res
json.dump(out, open("backtest/x33_teammate.json", "w"), indent=1)
print(json.dumps(out, indent=1))
# 4. simple rules (one number each), fit 2021-23 by grid, test 2024-26: hm x (1 + b x vacated share) for the teammates who inherit
simple = {}
def mae(L, f): return sum(abs(x["a"] - f(x)) for x in L) / max(1, len(L))
for pos, key, cond in (("RB", "vc", lambda x: "RB" in x["outpos"]), ("RB", "vt", lambda x: x["vt"] > 0), ("WR", "vt", lambda x: x["vt"] > 0), ("TE", "vt", lambda x: x["vt"] > 0), ("QB", "vt", lambda x: x["vt"] > 0)):
    L = [x for x in R if x["pos"] == pos and x["hm"] is not None and x["y"] >= 2021]; tr = [x for x in L if x["y"] <= 2023]; te = [x for x in L if x["y"] >= 2024]
    f = lambda b: (lambda x: x["hm"] * (1 + b * x[key]) if cond(x) else x["hm"])
    best = min([i / 10 for i in range(-10, 31)], key=lambda b: mae(tr, f(b)))
    aff = [x for x in te if cond(x) and x[key] > 0]
    simple[f"{pos} {key}"] = {"b": best, "test_gain_all": round(mae(te, f(0)) - mae(te, f(best)), 4), "affected_n": len(aff), "affected_gain": round(mae(aff, f(0)) - mae(aff, f(best)), 4),
                              "by_year_affected": {yy: round(mae([x for x in aff if x["y"] == yy], f(0)) - mae([x for x in aff if x["y"] == yy], f(best)), 4) for yy in (2024, 2025, 2026)}}
out["simple"] = simple; json.dump(out, open("backtest/x33_teammate.json", "w"), indent=1); print(json.dumps(simple, indent=1))
# 5. RB rule robustness: CI by team-week, closer/farther counts, gain without the 5 biggest single improvements
L = [x for x in R if x["pos"] == "RB" and x["hm"] is not None and x["y"] >= 2024 and "RB" in x["outpos"] and x["vc"] > 0]
b = out["simple"]["RB vc"]["b"]; d = [abs(x["a"] - x["hm"]) - abs(x["a"] - x["hm"] * (1 + b * x["vc"])) for x in L]
grp = collections.defaultdict(list)
for i, x in enumerate(L): grp[(x["y"], x["w"], x["t"])].append(i)
G = list(grp.values()); D = []
random.seed(5)
for _ in range(1000):
    idx = [i for _ in range(len(G)) for i in random.choice(G)]; D.append(sum(d[i] for i in idx) / len(idx))
D.sort(); ds = sorted(d)
out["rb_rule"] = {"n": len(L), "gain": round(st.mean(d), 4), "ci90": [round(D[50], 4), round(D[949], 4)], "closer": sum(1 for v in d if v > 0), "farther": sum(1 for v in d if v < 0),
                  "gain_without_top5": round(st.mean(ds[:-5]), 4), "median_boost_pts": round(st.median(x["hm"] * b * x["vc"] for x in L), 2),
                  "examples": [{"y": x["y"], "w": x["w"], "t": x["t"], "hm": round(x["hm"], 1), "new": round(x["hm"] * (1 + b * x["vc"]), 1), "real": x["a"], "vc": round(x["vc"], 2), "mc": round(x["mc"], 2)} for x in sorted(L, key=lambda x: -x["vc"])[:8]]}
json.dump(out, open("backtest/x33_teammate.json", "w"), indent=1); print(json.dumps(out["rb_rule"], indent=1))
# 6. next man up only: the remaining RB with the most carries before (per team-week); fit 2021-23, test 2024-26
top = {}
for x in R:
    if x["pos"] == "RB" and x["hm"] is not None and "RB" in x["outpos"]:
        k = (x["y"], x["w"], x["t"])
        if k not in top or x["mc"] > top[k]["mc"]: top[k] = x
NX = set(id(x) for x in top.values())
nmu = {}
for lab, cond in (("next_man", lambda x: id(x) in NX), ("others", lambda x: "RB" in x["outpos"] and id(x) not in NX)):
    L = [x for x in R if x["pos"] == "RB" and x["hm"] is not None and x["y"] >= 2021 and cond(x)]; tr = [x for x in L if x["y"] <= 2023]; te = [x for x in L if x["y"] >= 2024]
    f = lambda b: (lambda x: x["hm"] * (1 + b * x["vc"]))
    best = min([i / 10 for i in range(-10, 31)], key=lambda b: mae(tr, f(b)))
    d = [abs(x["a"] - x["hm"]) - abs(x["a"] - f(best)(x)) for x in te]
    grp = collections.defaultdict(list)
    for i, x in enumerate(te): grp[(x["y"], x["w"], x["t"])].append(i)
    G = list(grp.values()); D = []
    for _ in range(1000):
        idx = [i for _ in range(len(G)) for i in random.choice(G)]; D.append(sum(d[i] for i in idx) / len(idx))
    D.sort()
    nmu[lab] = {"b": best, "train_n": len(tr), "test_n": len(te), "gain": round(st.mean(d), 4) if d else None, "ci90": [round(D[50], 4), round(D[949], 4)],
                "closer": sum(1 for v in d if v > 0), "farther": sum(1 for v in d if v < 0), "by_year": {yy: round(st.mean([v for v, x in zip(d, te) if x["y"] == yy]), 4) for yy in (2024, 2025, 2026) if any(x["y"] == yy for x in te)},
                "mean_resid_hm_train": round(st.mean(x["a"] - x["hm"] for x in tr), 2), "median_resid_hm_train": round(st.median(x["a"] - x["hm"] for x in tr), 2)}
out["next_man"] = nmu; json.dump(out, open("backtest/x33_teammate.json", "w"), indent=1)
# 7. same view against Sleeper's projection 2018-26 (more seasons): next-man-up RB median miss
top2 = {}
for x in R:
    if x["pos"] == "RB" and "RB" in x["outpos"]:
        k = (x["y"], x["w"], x["t"])
        if k not in top2 or x["mc"] > top2[k]["mc"]: top2[k] = x
by = collections.defaultdict(list)
for x in top2.values(): by[x["y"]].append(x["a"] - x["sl"])
allr = collections.defaultdict(list)
for x in R:
    if x["pos"] == "RB" and x["n"] == 0: allr[x["y"]].append(x["a"] - x["sl"])
out["next_man_sleeper"] = {yy: {"n": len(v), "median_miss": round(st.median(v), 2), "others_median": round(st.median(allr[yy]), 2)} for yy, v in sorted(by.items())}
json.dump(out, open("backtest/x33_teammate.json", "w"), indent=1)
# 8. next man up for every position (same position as the out player; top remaining share: carries for RB, targets otherwise)
gen = {}
for pos, sk, vk in (("RB", "mc", "vc"), ("WR", "mt", "vt"), ("TE", "mt", "vt")):
    tp = {}
    for x in R:
        if x["pos"] == pos and x["hm"] is not None and pos in x["outpos"]:
            k = (x["y"], x["w"], x["t"])
            if k not in tp or x[sk] > tp[k][sk]: tp[k] = x
    L = [x for x in tp.values() if x["y"] >= 2021]; tr = [x for x in L if x["y"] <= 2023]; te = [x for x in L if x["y"] >= 2024]
    f = lambda b: (lambda x: x["hm"] * (1 + b * x[vk]))
    best = min([i / 10 for i in range(-10, 31)], key=lambda b: mae(tr, f(b)))
    d = [abs(x["a"] - x["hm"]) - abs(x["a"] - f(best)(x)) for x in te]
    gen[pos] = {"b": best, "train_n": len(tr), "test_n": len(te), "gain": round(st.mean(d), 4) if d else None, "closer": sum(1 for v in d if v > 0), "farther": sum(1 for v in d if v < 0),
                "by_year": {yy: round(st.mean([v for v, x in zip(d, te) if x["y"] == yy]), 4) for yy in (2024, 2025, 2026) if any(x["y"] == yy for x in te)},
                "median_resid_train": round(st.median(x["a"] - x["hm"] for x in tr), 2), "median_resid_all_pos_train": round(st.median(x["a"] - x["hm"] for x in R if x["pos"] == pos and x["hm"] is not None and 2021 <= x["y"] <= 2023 and x["n"] == 0), 2)}
out["next_man_all"] = gen; json.dump(out, open("backtest/x33_teammate.json", "w"), indent=1)
