#!/usr/bin/env python3
"""Offseason refit check (owner 2026-12-06): after each season, refit what can be refit automatically, test it on the
season that just ended (which the refit never saw), and write a markdown report. Nothing is shipped from here: a refit
goes into index.html only after a person reads the report and says go.
  1 Projections   median regression per position (same inputs and formula as index.html PJC, e14) fitted on 2021..Y-1,
                  graded on season Y against the shipped weights and Sleeper (MAE, weeks won, bootstrap CI over weeks).
                  Also prints the candidate weights fitted on 2021..Y for next season.
  2 Ranges        share of season-Y players inside the shipped 80% ranges, by position.
  3 Win odds      calibration of this season's matchup win odds (report.json), Brier vs coin flip.
  4 NFL picks     graded live log (teams.json card).
  5 Manual list   engines whose refit needs the big archives: values (e16), breakout (e18), playoffs (e32), trades (e25),
                  waivers (e31), devy (e23/x20) - with the command to run each.
Usage: python3 scripts/refit/refit_check.py [Y]   (default: last finished season)  -> /tmp/refit.md
"""
import sys, os, json, datetime, random, statistics as st, collections
sys.path.insert(0, "scripts"); import proj_panel as PP
import numpy as np
from sklearn.linear_model import QuantileRegressor
now = datetime.date.today()
Y = int(sys.argv[1]) if len(sys.argv) > 1 else (now.year - 1 if now.month < 9 else now.year - 1)
md = [f"# Offseason refit check: season {Y}", f"Run {now.isoformat()}. Nothing ships from this report; reply go on the parts worth shipping.", ""]
R = json.load(open("data/report.json"))
# ---------- 1 projections ----------
rows = PP.build(range(2021, Y + 1), feats=True)
rows = [r for r in rows if r["base"] >= 3]
C0, PW = PP.load_app()
def X(r):
    b = r["base"]; v = lambda x: b if x is None else x
    return [b, v(r["ppg"]), v(r["l3"]), v(r["xs"]), v(r["x3"]), b * (16.5 - r["rk"]) / 16 if r["rk"] is not None else 0,
            b * (r["imp"] - 22.5) / 22.5 if r["imp"] is not None else 0, float(r["ppg"] is not None), float(r["xs"] is not None)]
QM = PP.QMULT
def target(r):
    a = r["a"] / (QM if r["q"] else 1); w = PW.get(r["pos"], .2)
    return (a - r["mk"] * w) / (1 - w) if r["mk"] is not None else a
def fit(tr):
    C = {}
    for pos in ("QB", "RB", "WR", "TE"):
        d = [r for r in tr if r["pos"] == pos]
        q = QuantileRegressor(quantile=.5, alpha=0, solver="highs").fit(np.array([X(r) for r in d]), np.array([target(r) for r in d]))
        C[pos] = [round(float(q.intercept_), 3)] + [round(float(x), 3) for x in q.coef_]
    return C
def pred(r, C):
    m = max(0.0, C[r["pos"]][0] + float(np.dot(C[r["pos"]][1:], X(r)))) * (QM if r["q"] else 1)
    if r["mk"] is not None: w = PW.get(r["pos"], .2); m = m * (1 - w) + r["mk"] * w
    return m
te = [r for r in rows if r["s"] == Y]
SHIP_END = int(os.environ.get("SHIP_FIT_END", "2025"))   # last season inside the shipped PJC fit (CLAUDE.md engine 1)
if not te:
    md += ["## 1 Projections", f"No graded weeks for {Y} yet.", ""]
else:
    # does refitting help? A = data through Y-2, B = through Y-1 (one more season), C = only the last 3 seasons before Y
    fits = {"A": fit([r for r in rows if r["s"] <= Y - 2]), "B": fit([r for r in rows if r["s"] <= Y - 1]), "C": fit([r for r in rows if Y - 3 <= r["s"] <= Y - 1])}
    for r in te:
        for k, C in fits.items(): r[k] = pred(r, C)
    def mae(d, k): return sum(abs(r["a"] - r[k]) for r in d) / len(d)
    md += ["## 1 Projections (PPR, players Sleeper projected 3+ who played)", f"All graded on {Y} ({len(te):,} player-weeks), which none of the A/B/C fits saw.", "",
           f"| | Shipped{' (saw ' + str(Y) + ')' if Y <= SHIP_END else ''} | A: fit 2021-{Y-2} | B: fit 2021-{Y-1} | C: fit {Y-3}-{Y-1} | Sleeper |", "|---|---|---|---|---|---|"]
    for pos in ("ALL", "QB", "RB", "WR", "TE"):
        d = [r for r in te if pos == "ALL" or r["pos"] == pos]
        md.append(f"| {pos} | {mae(d,'hm'):.3f} | {mae(d,'A'):.3f} | {mae(d,'B'):.3f} | {mae(d,'C'):.3f} | {mae(d,'base'):.3f} |")
    wk = collections.defaultdict(list)
    for r in te: wk[r["w"]].append(r)
    def cmp(x, y):
        g = [mae(v, x) - mae(v, y) for v in wk.values()]; rnd = random.Random(1); bs = sorted(st.mean(rnd.choice(g) for _ in g) for _ in range(2000))
        return f"{st.mean(g):+.3f} (95% CI {bs[50]:+.3f}..{bs[1949]:+.3f}), better in {sum(1 for x_ in g if x_ < 0)} of {len(g)} weeks"
    md += ["", f"- One more season of data (B vs A): {cmp('B', 'A')}", f"- Recent seasons only (C vs B): {cmp('C', 'B')}",
           f"- B vs shipped: {cmp('B', 'hm')}" + (" (shipped saw this season, so this flatters it)" if Y <= SHIP_END else ""),
           "", "Ship rule (e14): refit per position only where it beats the current weights on held-out seasons with the CI below 0; QBs kept the old formula in 2025-26.", ""]
    Cf = fit(rows)
    md += [f"Candidate weights fitted on 2021-{Y} (PJC format) for next season:", "```json", json.dumps(Cf), "```", ""]
# ---------- 2 ranges ----------
cov = (R.get("ranges") or {}).get("coverage") or {}
md += ["## 2 Projection ranges (built to hold 80%)", "| | inside | players |", "|---|---|---|"]
for k in ("all", "QB", "RB", "WR", "TE"):
    c = cov.get(k) or {}
    if c: md.append(f"| {k} | {c.get('inside', 0):.1%} | {c.get('n', 0):,} |")
md += ["", "Refit: `E30_FIT_END=<Y> python3 backtest/e30_data.py && python3 backtest/e30_fit.py` (change the test seasons inside), then scripts/rpt_ranges.py.", ""]
# ---------- 3 win odds ----------
wo = R.get("win_odds") or {}
md += ["## 3 Matchup win odds", f"Brier {wo.get('brier')} vs coin flip {wo.get('coin')} on {wo.get('n', 0):,} matchups ({R.get('season')}).", "| said | won | n |", "|---|---|---|"]
md += [f"| {b['said']:.0%} | {b['won']:.0%} | {b['n']:,} |" for b in wo.get("calib") or []]
md += ["", "Refit: `python3 backtest/e29_data.py && python3 backtest/e29_fit.py new` (move the train/test seasons by one year).", ""]
# ---------- 4 NFL picks ----------
T = json.load(open("data/teams.json")); c = T.get("card") or {}
md += ["## 4 NFL game picks", f"{c.get('n', 0)} graded games, right {c.get('acc', 0):.1%}, Brier {c.get('brier')}. Picks follow the closing line when posted (x13/x14: nothing beat it).", ""]
# ---------- 5 manual ----------
md += ["## 5 Refit by hand (need the full archives; run in a session)",
       "- Player values, young-player curve: `backtest/e16_taper.py` (move test years +1)",
       "- Breakout odds and risk: `backtest/e18_data.py && backtest/e18_fit.py`",
       "- Playoff / title odds: `backtest/e32_data.py && backtest/e32_fit.py && backtest/e32_fix.py`",
       "- Trade grades: e25 (see CLAUDE.md engine 4), waivers: e31 (`WV_SPIKE`)",
       "- Devy starter odds: `backtest/e23_run.sh`, then the x20 usage model (devy-usage-test.yml)",
       "- Rest of season: e26 (`ROS114`), sell/buy expected: e33 (`ROS127`)"]
open("/tmp/refit.md", "w").write("\n".join(md) + "\n"); print("\n".join(md))
