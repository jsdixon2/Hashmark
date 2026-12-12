"""x38 (owner 2026-12-11): test the Edge ("exploit") score in exploits(): e = .45 x defense-vs-position (allowed / avg - 1)
+ .30 x implied total (/avg - 1) + .10 x game total + .10 x (Sleeper proj / PPG - 1) + .05 x (last game / PPG - 1)
- .10 if injury tag (weather and breakout bonus not replayed: no archive / small); Expected pts = PPG x (1 + .55 e).
Player-weeks 2021-26 with season PPG >= 9 PPR after 2+ games (the app's filter). Graded on real PPR points.
Compared with Hashmark's projection (proj_panel hm) and Sleeper. Also: does e add anything on top of hm
(fit a - hm ~ e on 2021-23, test 2024-26)?"""
import sys, csv, gzip, collections, statistics as st, random, math
sys.path.insert(0, "scripts"); import proj_panel as PP
rows = PP.build(feats=True)
# defense allowed per position to date + game totals (same sources proj_panel uses)
g2s = {}
for r in csv.DictReader(open(PP._get("ids.csv", PP.IDS), encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): g2s[r["gsis_id"]] = s
tm = {}; allowed = collections.defaultdict(float); dg = collections.defaultdict(set)
for y in range(2021, 2027):
    try: f = PP._get(f"pw_{y}.csv", PP.NV + f"stats_player/stats_player_week_{y}.csv")
    except Exception: continue
    for r in csv.DictReader(open(f, encoding="utf-8")):
        if r.get("season_type") != "REG": continue
        w = int(r["week"]); s = g2s.get(r["player_id"])
        if s: tm[(y, w, s)] = (r["team"], r["opponent_team"])
        if r.get("position") in ("QB", "RB", "WR", "TE"):
            allowed[(y, r["opponent_team"], r["position"], w)] += float(r.get("fantasy_points_ppr") or 0); dg[(y, r["opponent_team"])].add(w)
AL = {}
def allow(y, w, opp, pos):
    k = (y, w, opp, pos)
    if k not in AL:
        ws = [x for x in dg[(y, opp)] if x < w]
        AL[k] = sum(allowed.get((y, opp, pos, x), 0) for x in ws) / len(ws) if len(ws) >= 2 else None
    return AL[k]
tot = {}; imp = {}
for r in csv.DictReader(gzip.open("bt/nfl/schedules.csv.gz", "rt")):
    if r["game_type"] != "REG": continue
    try: sp, t = float(r["spread_line"]), float(r["total_line"])
    except ValueError: continue
    y, w = int(r["season"]), int(r["week"])
    for team, i in ((r["home_team"], t / 2 + sp / 2), (r["away_team"], t / 2 - sp / 2)): tot[(y, w, team)] = t; imp[(y, w, team)] = i
last = {}; prev = {}
for r in sorted(rows, key=lambda r: (r["s"], r["w"])):
    k = (r["s"], r["pid"]); last[(r["s"], r["w"], r["pid"])] = prev.get(k); prev[k] = r["a"]
D = []
for r in rows:
    ppg = r.get("ppg")
    if ppg is None or ppg < 9: continue
    y, w, pid, pos = r["s"], r["w"], r["pid"], r["pos"]; t = tm.get((y, w, pid))
    if not t: continue
    al = allow(y, w, t[1], pos); ii = imp.get((y, w, t[0])); gt = tot.get((y, w, t[0]))
    if al is None or ii is None: continue
    D.append(dict(y=y, w=w, pos=pos, ppg=ppg, al=al, imp=ii, tot=gt, sl=r["base"], hm=r["hm"], a=r["a"], q=r["q"], last=last.get((y, w, pid))))
# league averages per season-week (the app's AVG: averages over the current slate)
avg = collections.defaultdict(list)
for d in D: avg[(d["y"], d["w"], d["pos"])].append(d["al"]); avg[(d["y"], d["w"], "imp")].append(d["imp"]); avg[(d["y"], d["w"], "tot")].append(d["tot"])
AV = {k: st.mean(v) for k, v in avg.items()}
def clamp(x, a, b): return max(a, min(b, x))
for d in D:
    k = (d["y"], d["w"]); e = .45 * (d["al"] - AV[k + (d["pos"],)]) / AV[k + (d["pos"],)] + .30 * (d["imp"] - AV[k + ("imp",)]) / AV[k + ("imp",)]
    e += .10 * (d["tot"] - AV[k + ("tot",)]) / AV[k + ("tot",)]
    if d["sl"]: e += .10 * clamp((d["sl"] - d["ppg"]) / d["ppg"], -.4, .4)
    if d["last"] is not None: e += .05 * clamp((d["last"] - d["ppg"]) / d["ppg"], -.5, .5)
    if d["q"]: e -= .10
    d["e"] = e; d["exp"] = d["ppg"] * (1 + e * .55); d["score"] = clamp(round(50 + e * 110), 1, 99); d["he"] = d["hm"] / d["ppg"] - 1
def rank(xs):
    o = sorted(range(len(xs)), key=lambda i: xs[i]); r = [0] * len(xs)
    for j, i in enumerate(o): r[i] = j
    return r
def spear(a, b):
    ra, rb = rank(a), rank(b); ma, mb = st.mean(ra), st.mean(rb)
    return sum((x - ma) * (y - mb) for x, y in zip(ra, rb)) / math.sqrt(sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb))
print("player-weeks", len(D))
for y in sorted({d["y"] for d in D}) + ["all"]:
    X = [d for d in D if y == "all" or d["y"] == y]
    mae = lambda f: st.mean(abs(f(d) - d["a"]) for d in X)
    print(y, len(X), f"MAE: Edge expected {mae(lambda d:d['exp']):.3f} | Hashmark {mae(lambda d:d['hm']):.3f} | Sleeper {mae(lambda d:d['sl']):.3f} | PPG {mae(lambda d:d['ppg']):.3f}",
          f"| rank corr with real/PPG: Edge {spear([d['e'] for d in X],[d['a']/d['ppg'] for d in X]):.3f} Hashmark/PPG {spear([d['he'] for d in X],[d['a']/d['ppg'] for d in X]):.3f}")
# score buckets: what really happened vs usual and vs Hashmark
print("score bucket | n | real - PPG | real - Hashmark")
for lo, hi in ((1, 30), (30, 40), (40, 50), (50, 60), (60, 70), (70, 100)):
    X = [d for d in D if lo <= d["score"] < hi]
    if X: print(f"{lo}-{hi}", len(X), round(st.mean(d["a"] - d["ppg"] for d in X), 2), round(st.mean(d["a"] - d["hm"] for d in X), 2))
print("Hashmark/PPG bucket | n | real - PPG | real - Hashmark")
for lo, hi in ((-9, -.2), (-.2, -.1), (-.1, 0), (0, .1), (.1, .2), (.2, 9)):
    X = [d for d in D if lo <= d["he"] < hi]
    if X: print(f"{lo}..{hi}", len(X), round(st.mean(d["a"] - d["ppg"] for d in X), 2), round(st.mean(d["a"] - d["hm"] for d in X), 2))
# does e add on top of Hashmark? a = hm x (1 + b e), fit b on 2021-23
tr = [d for d in D if d["y"] <= 2023]; te = [d for d in D if d["y"] >= 2024]
grid = [x / 100 for x in range(-100, 101, 5)]
b = min(grid, key=lambda g: sum(abs(d["hm"] * (1 + g * d["e"]) - d["a"]) for d in tr))
print("b fit", b, "held out 2024-26 MAE", round(st.mean(abs(d["hm"] - d["a"]) for d in te), 4), "->", round(st.mean(abs(d["hm"] * (1 + b * d["e"]) - d["a"]) for d in te), 4))
# top-10 per week (what the Edges list shows): real vs PPG and vs Hashmark
for key, nm in (("e", "Edge score"), ("he", "Hashmark vs PPG")):
    by = collections.defaultdict(list)
    for d in D: by[(d["y"], d["w"])].append(d)
    top = [x for v in by.values() for x in sorted(v, key=lambda d: -d[key])[:10]]
    bot = [x for v in by.values() for x in sorted(v, key=lambda d: d[key])[:10]]
    print(nm, "top 10/wk: real-PPG", round(st.mean(d["a"] - d["ppg"] for d in top), 2), "beat PPG", f"{sum(d['a']>d['ppg'] for d in top)/len(top):.1%}",
          "| bottom 10: real-PPG", round(st.mean(d["a"] - d["ppg"] for d in bot), 2), f"{sum(d['a']>d['ppg'] for d in bot)/len(bot):.1%}")
