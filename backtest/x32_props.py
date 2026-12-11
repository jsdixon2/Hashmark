"""x32 test 1 (owner 2026-12-11 "run tests 1-3, be thorough"): can CLOSING player props make Hashmark's projection better?
Population: 2026 weeks 1-13 (closing props archive bt/props_hist.json.gz, OddsPapi: DraftKings/FanDuel/Caesars fair 50/50
lines + anytime-TD chance), QB/RB/WR/TE player-weeks with a Sleeper projection who played (scripts/proj_panel.py rows).
Today (shipped): hm = (1-w) x formula + w x props_pts (QB .1, others .3), props_pts = the app's conversion (receptions guessed
from receiving yards / 11.5, QB 1.6 pass TDs flat, anytime TD chance x 6). Replay uses CLOSING props; the live app pulls
props once around Wednesday.
Variants of the props estimate:
  A app conversion (today)                  B + receptions line instead of yards/11.5
  C + TDs as Poisson -ln(1-p)               D + QB pass TDs from the pass-TD line
  G component swap: Sleeper's projected stat line with each stat replaced by the prop line where one exists
    (receptions, rec yards, rush yards, pass yards, pass TDs, rush+rec TDs from anytime-TD chance), scored PPR (INT -1, as Sleeper)
For each: final = (1-w) x hm0 + w x V (hm0 = formula without props), w per position chosen leave-one-week-out (grid .05), so
every week is predicted by a weight fitted on the other 12. Also: data checks (prop player's team = his team that week),
outliers (biggest misses where props and the formula disagreed most).
Usage: python3 backtest/x32_props.py   (writes backtest/x32_props.json)"""
import sys, json, gzip, math, re, collections, random, statistics as st
sys.path.insert(0, "scripts"); import proj_panel as PP
rows = PP.build(range(2026, 2027), feats=True)
C0, PW = PP.load_app()
norm = lambda s: re.sub(r"[^a-z]", "", re.sub(r"\b(jr|sr|ii|iii|iv|v)\b", "", s.lower()))
import csv
byname = collections.defaultdict(list); ids = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s in ("", "NA"): continue
    ids[s] = r
    if r.get("position") in ("QB", "RB", "WR", "TE"): byname[norm(r["name"])].append(s)
sched = {}
for r in csv.DictReader(gzip.open("bt/nfl/schedules.csv.gz", "rt")):
    if r["game_type"] == "REG": sched[(int(r["season"]), r["home_team"], r["away_team"])] = int(r["week"])
import os
P = json.load(gzip.open(os.environ.get("PROPS", "bt/props_hist.json.gz"), "rt")); FIX = {"LAR": "LA", "WSH": "WAS"}   # schedules use LA for the Rams (x32: "LA"->"LAR" dropped every Rams game)
RAW = {}; teams = {}; amb = 0; nomatch = 0; CAND = []
for g in P["games"].values():
    y = int(g["start"][:4]) if int(g["start"][5:7]) >= 3 else int(g["start"][:4]) - 1
    h, a = FIX.get(g["home"], g["home"]), FIX.get(g["away"], g["away"]); w = sched.get((y, h, a))
    if not w: continue
    for oid, pr in g["p"].items():
        n = P["names"].get(oid)
        if not n: continue
        last, _, first = n.partition(", "); c = byname.get(norm(first + " " + last)) or []
        if len(c) == 1: CAND.append(((y, w, c[0]), pr, {h, a}))
        elif len(c) > 1: amb += 1
        else: nomatch += 1
SP = json.load(gzip.open("bt/sleeper_proj.json.gz", "rt"))["w"]
# team check from nflverse weekly
tm = {}
for r in csv.DictReader(open("/tmp/hm_dl/pw_2026.csv", encoding="utf-8")):
    if r.get("season_type") == "REG":
        s = None
        tm[(int(r["season"]), int(r["week"]), r["player_id"])] = r["team"]
g2s = {r["gsis_id"]: s for s, r in ids.items() if r.get("gsis_id") not in ("", "NA", None)}
tm2 = {(y, w, g2s[g]): t for (y, w, g), t in tm.items() if g in g2s}
badteam = []; TEAMCHK = "--noteam" not in sys.argv
for k, pr, T in CAND:
    t = tm2.get(k)
    if t and t not in {FIX.get(x, x) for x in T} and t not in T:
        badteam.append((k, t, sorted(T)))
        if TEAMCHK: continue
    if k in RAW and TEAMCHK: continue
    RAW[k] = pr
def conv(pr, pos, var, sl):
    if var == "G":
        if not sl: return None
        s = dict(sl); hit = 0
        for a, b in (("rec", "rec"), ("recyd", "rec_yd"), ("rushyd", "rush_yd"), ("passyd", "pass_yd"), ("passtd", "pass_td")):
            if pr.get(a) is not None: s[b] = pr[a]; hit += 1
        if pr.get("td") is not None and pos != "QB":
            lam = -math.log(max(1e-6, 1 - min(.97, pr["td"]))); r0, c0 = s.get("rush_td", 0) or 0, s.get("rec_td", 0) or 0
            sh = r0 / (r0 + c0) if r0 + c0 > 0 else (.8 if pos == "RB" else 0)
            s["rush_td"], s["rec_td"] = lam * sh, lam * (1 - sh); hit += 1
        if not hit: return None
        return ((s.get("pass_yd") or 0) * .04 + (s.get("pass_td") or 0) * 4 - (s.get("pass_int") or 0) + (s.get("rush_yd") or 0) * .1
                + (s.get("rush_td") or 0) * 6 + (s.get("rec") or 0) + (s.get("rec_yd") or 0) * .1 + (s.get("rec_td") or 0) * 6 - (s.get("fum_lost") or 0) * 2)
    mk = k = 0
    if pr.get("recyd") is not None:
        rec = pr["rec"] if var in "BCD" and pr.get("rec") is not None else pr["recyd"] / 11.5   # E: Poisson TDs, receptions still guessed (what the live feed can do today)
        mk += pr["recyd"] * .1 + rec; k += 1
    if pr.get("rushyd") is not None: mk += pr["rushyd"] * .1; k += 1
    if pr.get("passyd") is not None:
        ptd = pr["passtd"] if var == "D" and pr.get("passtd") is not None else 1.6
        mk += pr["passyd"] * .04 + ptd * 4; k += 1
    if pr.get("td") is not None:
        mk += (-math.log(max(1e-6, 1 - min(.97, pr["td"]))) if var in "CDE" else pr["td"]) * 6
    return mk if k else None
VARS = "ABCDEG"
R = []
MINB = 3   # build_report's population: Sleeper projection 3+ PPR
for r in rows:
    if r["base"] < MINB: continue
    k = (r["s"], r["w"], r["pid"]); pr = RAW.get(k); w0 = PW.get(r["pos"], .2)
    hm0 = (r["hm"] - r["mk"] * w0) / (1 - w0) if r.get("mk") is not None else r["hm"]
    sl = (SP.get(f"{r['s']}-{r['w']}") or {}).get(r["pid"])
    x = {"w": r["w"], "pid": r["pid"], "pos": r["pos"], "a": r["a"], "base": r["base"], "hm": r["hm"], "hm0": hm0, "has": pr is not None}
    for v in VARS: x[v] = conv(pr, r["pos"], v, sl) if pr else None
    R.append(x)
mae = lambda L, f: sum(abs(x["a"] - f(x)) for x in L) / max(1, len(L))
WK = sorted(set(x["w"] for x in R)); GRID = [i / 20 for i in range(21)]
def lowo(var, pos):
    L = [x for x in R if x["pos"] == pos]; pred = {}
    for w in WK:
        tr = [x for x in L if x["w"] != w]; best = None
        for g in GRID:
            e = mae(tr, lambda x: x["hm0"] * (1 - g) + x[var] * g if x[var] is not None else x["hm0"])
            if best is None or e < best[0]: best = (e, g)
        for x in L:
            if x["w"] == w: pred[id(x)] = (x["hm0"] * (1 - best[1]) + x[var] * best[1]) if x[var] is not None else x["hm0"]
    full = min(GRID, key=lambda g: mae(L, lambda x: x["hm0"] * (1 - g) + x[var] * g if x[var] is not None else x["hm0"]))
    return pred, full
out = {"rows": len(R), "with_props": sum(x["has"] for x in R), "match": {"ambiguous_names": amb, "no_match": nomatch, "wrong_team": len(badteam), "wrong_team_ex": [[*k, t, T] for k, t, T in badteam[:8]]}, "by": {}}
random.seed(7)
for pos in ("QB", "RB", "WR", "TE"):
    L = [x for x in R if x["pos"] == pos]; Lp = [x for x in L if x["has"]]
    o = {"n": len(L), "n_props": len(Lp), "sleeper": mae(L, lambda x: x["base"]), "shipped": mae(L, lambda x: x["hm"]), "no_props": mae(L, lambda x: x["hm0"]),
         "props_rows": {"sleeper": mae(Lp, lambda x: x["base"]), "shipped": mae(Lp, lambda x: x["hm"])}}
    for v in VARS:
        pred, full = lowo(v, pos); e = mae(L, lambda x: pred[id(x)])
        # bootstrap over weeks: shipped - variant
        diffs = []
        for _ in range(400):
            ws = [random.choice(WK) for _ in WK]; A = B = n = 0
            for w in ws:
                for x in L:
                    if x["w"] == w: A += abs(x["a"] - x["hm"]); B += abs(x["a"] - pred[id(x)]); n += 1
            diffs.append((A - B) / n)
        diffs.sort()
        Vp = [x for x in Lp if x[v] is not None]
        o[v] = {"lowo": round(e, 4), "gain": round(o["shipped"] - e, 4), "ci": [round(diffs[10], 4), round(diffs[389], 4)], "w_full": full,
                "alone_on_props_rows": round(mae(Vp, lambda x: x[v]), 4) if Vp else None, "weeks_better": sum(1 for w in WK if mae([x for x in L if x["w"] == w], lambda x: pred[id(x)]) < mae([x for x in L if x["w"] == w], lambda x: x["hm"]))}
    out["by"][pos] = {k: (round(v, 4) if isinstance(v, float) else v) for k, v in o.items()}
# outliers: where props and the formula disagree most, who was right?
dis = []
for x in R:
    if x["G"] is None: continue
    d = x["G"] - x["hm0"]; dis.append((abs(d), d, x))
dis.sort(key=lambda t: -t[0]); top = dis[:200]
out["disagree_top200"] = {"props_closer": sum(1 for _, d, x in top if abs(x["a"] - x["G"]) < abs(x["a"] - x["hm0"])), "n": len(top),
    "mean_gap": round(st.mean(abs(d) for _, d, _ in top), 2)}
out["disagree_examples"] = [{"w": x["w"], "pos": x["pos"], "name": ids.get(x["pid"], {}).get("name"), "formula": round(x["hm0"], 1), "props": round(x["G"], 1), "sleeper": x["base"], "real": x["a"]} for _, d, x in dis[:15]]
json.dump(out, open(os.environ.get("X32_OUT", "backtest/x32_props.json"), "w"), indent=1)
print(json.dumps(out, indent=1)[:6000])
# H: median regression per position on [formula, props estimate C, Sleeper], leave-one-week-out (sklearn QuantileRegressor)
import numpy as np
from sklearn.linear_model import QuantileRegressor
out["H"] = {}
for pos in ("QB", "RB", "WR", "TE"):
    L = [x for x in R if x["pos"] == pos]
    X = np.array([[x["hm0"], x["C"] if x["C"] is not None else x["hm0"], 1.0 if x["C"] is not None else 0.0, x["base"]] for x in L]); Y = np.array([x["a"] for x in L])
    W = np.array([x["w"] for x in L]); pred = np.zeros(len(L))
    for w in WK:
        m = W != w; q = QuantileRegressor(quantile=.5, alpha=0, solver="highs").fit(X[m], Y[m]); pred[~m] = q.predict(X[~m])
    e = float(np.mean(np.abs(Y - pred))); sh = float(np.mean([abs(x["a"] - x["hm"]) for x in L]))
    q = QuantileRegressor(quantile=.5, alpha=0, solver="highs").fit(X, Y)
    out["H"][pos] = {"lowo": round(e, 4), "shipped": round(sh, 4), "gain": round(sh - e, 4), "coef_formula_props_hasprops_sleeper": [round(c, 3) for c in q.coef_], "icpt": round(float(q.intercept_), 3)}
json.dump(out, open(os.environ.get("X32_OUT", "backtest/x32_props.json"), "w"), indent=1)
print(json.dumps(out["H"], indent=1))
