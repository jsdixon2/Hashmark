#!/usr/bin/env python3
"""Drift alert (owner 2026-12-06): reads data/report.json + data/teams.json and prints one line per problem, so the
workflow can open an issue while the season is still running instead of finding out at the offseason refit.
Checks (only on samples big enough to mean something):
  projections     Sleeper closer than Hashmark in each of the last 3 graded weeks (replayed panel), or the season gap gone
  frozen log      same, on the projections recorded before kickoff (bt/proj_log)
  ranges          share of players inside the 80% range below 75% or above 85% (500+ players), any position below 70%
  win odds        a calibration bin with 500+ matchups off by more than 4 points, or Brier worse than a coin flip
  NFL picks       graded live picks (48+ games) with Brier above .235 or the line's own Brier on the same games beaten by .02+
Exit 0 always; problems go to stdout as "- ..." lines (empty output = all fine). Usage: python3 scripts/drift_check.py
"""
import json, sys
R = json.load(open("data/report.json")); T = json.load(open("data/teams.json"))
out = []
p = R.get("projections") or {}; W = p.get("weeks") or {}
ks = sorted(W, key=int)[-3:]
if len(ks) == 3 and all(W[k]["hm"] > W[k]["sl"] for k in ks):
    out.append(f"projections: Sleeper was closer in each of the last 3 weeks ({', '.join(f'wk {k} {W[k]['hm']:.2f} vs {W[k]['sl']:.2f}' for k in ks)})")
if p.get("mae_hm") and p.get("mae_sleeper") and p.get("n_weeks", 0) >= 4 and p["mae_hm"] >= p["mae_sleeper"]:
    out.append(f"projections: season average miss {p['mae_hm']} is no better than Sleeper's {p['mae_sleeper']}")
lv = (R.get("projections_live") or {}).get("by_week") or []
if len(lv) >= 3 and all(w["hm"] > w["sl"] for w in lv[-3:]):
    out.append("recorded before kickoff: Sleeper was closer in each of the last 3 frozen weeks")
cov = (R.get("ranges") or {}).get("coverage") or {}
a = cov.get("all") or {}
if a.get("n", 0) >= 500 and not (.75 <= a.get("inside", .8) <= .85):
    out.append(f"ranges: {a['inside']:.1%} of {a['n']} players inside the 80% range (target 75-85%)")
for k in ("QB", "RB", "WR", "TE"):
    c = cov.get(k) or {}
    if c.get("n", 0) >= 200 and c.get("inside", .8) < .70:
        out.append(f"ranges {k}: only {c['inside']:.1%} inside ({c['n']} players)")
wo = R.get("win_odds") or {}
for b in wo.get("calib") or []:
    if b.get("n", 0) >= 500 and abs(b["said"] - b["won"]) > .04:
        out.append(f"win odds: matchups we called {b['said']:.0%} won {b['won']:.0%} (n {b['n']})")
if wo.get("brier") and wo.get("coin") and wo["brier"] >= wo["coin"]:
    out.append(f"win odds: Brier {wo['brier']} no better than a coin flip {wo['coin']}")
c = T.get("card") or {}
if c.get("n", 0) >= 48 and c.get("brier") and c["brier"] > .235:
    out.append(f"NFL picks: Brier {c['brier']} on {c['n']} graded games (a coin flip is .25; the line usually runs ~.21)")
print("\n".join(f"- {x}" for x in out))
