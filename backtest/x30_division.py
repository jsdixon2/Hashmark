"""x30 (owner 2026-12-06): division games. Teams meet twice a year; is there a trend that beats the projection?
A. TEAM level, 2006-25 regular season with closing lines (nflverse schedules): a team's points minus its implied total
   (total/2 - spread/2 for the home side). Division vs not; first vs second meeting; does the first meeting's result
   (winner/loser, margin, scoring above or below the line) carry into the rematch; game totals (over/under) in division
   games; big favourites in division games.
B. PLAYER level, 2018-26: real PPR minus Sleeper's projection (proj >= 5, played). Division vs not by position; second
   meeting; does a player's residual in the first meeting predict his residual in the rematch (vs his residual in any
   other game = plain persistence); players whose team lost / won the first meeting.
Uncertainty: bootstrap over games (1,000 draws), and each half of the seasons separately (2006-15 / 2016-25 for teams,
2018-21 / 2022-26 for players). Usage: python3 backtest/x30_division.py  -> backtest/x30_results.json
"""
import gzip, json, csv, io, random, collections, statistics as st
random.seed(30)
def rows(p): return csv.DictReader(io.TextIOWrapper(gzip.open(p), encoding="utf-8"))
def num(x):
    try: return float(x)
    except: return None
FIX = {"OAK": "LV", "SD": "LAC", "STL": "LA", "LAR": "LA"}; fx = lambda t: FIX.get(t, t)
GM = []
for r in rows("bt/nfl/schedules.csv.gz"):
    if r["game_type"] != "REG": continue
    hs, as_, sp, tl = num(r["home_score"]), num(r["away_score"]), num(r["spread_line"]), num(r["total_line"])
    if hs is None or as_ is None: continue
    GM.append(dict(id=r["game_id"], y=int(r["season"]), w=int(r["week"]), h=fx(r["home_team"]), a=fx(r["away_team"]), hs=hs, as_=as_, sp=sp, tl=tl, div=r["div_game"] == "1"))
GM.sort(key=lambda g: (g["y"], g["w"]))
# meeting number within the season + first meeting facts
first = {}
TR = []   # team rows
for g in GM:
    pair = (g["y"],) + tuple(sorted((g["h"], g["a"])))
    m = 2 if pair in first else 1
    for team, opp, pts, opts, home in ((g["h"], g["a"], g["hs"], g["as_"], True), (g["a"], g["h"], g["as_"], g["hs"], False)):
        imp = None
        if g["sp"] is not None and g["tl"] is not None: imp = g["tl"] / 2 + (g["sp"] / 2 if home else -g["sp"] / 2)   # spread_line > 0 = home favoured
        row = dict(gid=g["id"], y=g["y"], w=g["w"], team=team, div=g["div"], meet=m, pts=pts, res=(pts - imp) if imp is not None else None, imp=imp,
                   fav=(g["sp"] if home else -g["sp"]) if g["sp"] is not None else None, won=pts > opts, tl=g["tl"], tot=pts + opts)
        if m == 2:
            f = first[pair][team]; row.update(f1_won=f["won"], f1_margin=f["margin"], f1_res=f["res"], f1_w=f["w"])
        TR.append(row)
    if m == 1:
        first[pair] = {g["h"]: dict(won=g["hs"] > g["as_"], margin=g["hs"] - g["as_"], res=TR[-2]["res"], w=g["w"]),
                       g["a"]: dict(won=g["as_"] > g["hs"], margin=g["as_"] - g["hs"], res=TR[-1]["res"], w=g["w"])}
TR = [r for r in TR if r["res"] is not None]
def boot(xs_by_game, stat, n=1000):
    keys = list(xs_by_game); out = []
    for _ in range(n):
        s = [x for k in (random.choice(keys) for _ in keys) for x in xs_by_game[k]]
        if s: out.append(stat(s))
    out.sort(); return round(out[int(.025 * len(out))], 3), round(out[int(.975 * len(out))], 3)
def grp(rs):
    d = collections.defaultdict(list)
    for r in rs: d[r["gid"]].append(r)
    return d
def mean_res(rs, k="res"): return st.mean(r[k] for r in rs)
def report(name, rs, k="res", base=None, halves=None):
    if len(rs) < 30: return None
    m = mean_res(rs, k); ci = boot(grp(rs), lambda s: st.mean(r[k] for r in s))
    o = dict(n=len(rs), mean=round(m, 3), ci=ci)
    if halves:
        for lab, (a, b) in halves.items():
            h = [r for r in rs if a <= r["y"] <= b]
            if len(h) >= 30: o[lab] = dict(n=len(h), mean=round(mean_res(h, k), 3), ci=boot(grp(h), lambda s: st.mean(r[k] for r in s), 400))
    print(f"  {name:58s} n {o['n']:6d}  {o['mean']:+.2f}  CI {ci[0]:+.2f}..{ci[1]:+.2f}" + "".join(f"   {lab} {o[lab]['mean']:+.2f} ({o[lab]['ci'][0]:+.2f}..{o[lab]['ci'][1]:+.2f})" for lab in (halves or {}) if lab in o))
    return o
def corr(a, b):
    ma, mb = st.mean(a), st.mean(b); num_ = sum((x - ma) * (y - mb) for x, y in zip(a, b)); den = (sum((x - ma) ** 2 for x in a) * sum((y - mb) ** 2 for y in b)) ** .5
    return num_ / den if den else 0
OUT = {"team": {}, "player": {}}
TH = {"2016-20": (2016, 2020), "2021-25": (2021, 2025)}
print("A. TEAM points minus implied total (closing line), 2006-25")
T = OUT["team"]
T["all_div"] = report("division games", [r for r in TR if r["div"]], halves=TH)
T["all_nondiv"] = report("non-division games", [r for r in TR if not r["div"]], halves=TH)
T["div_meet1"] = report("division, first meeting", [r for r in TR if r["div"] and r["meet"] == 1], halves=TH)
T["div_meet2"] = report("division, second meeting", [r for r in TR if r["div"] and r["meet"] == 2], halves=TH)
R2 = [r for r in TR if r["meet"] == 2 and r["div"] and r.get("f1_res") is not None]
T["rematch_lost_first"] = report("rematch: team LOST the first meeting", [r for r in R2 if not r["f1_won"]], halves=TH)
T["rematch_won_first"] = report("rematch: team WON the first meeting", [r for r in R2 if r["f1_won"]], halves=TH)
T["rematch_blown_out"] = report("rematch: team lost the first meeting by 14+", [r for r in R2 if r["f1_margin"] <= -14], halves=TH)
T["rematch_blowout_win"] = report("rematch: team won the first meeting by 14+", [r for r in R2 if r["f1_margin"] >= 14], halves=TH)
T["rematch_scored_over"] = report("rematch: team beat its implied total by 7+ in meeting 1", [r for r in R2 if r["f1_res"] >= 7], halves=TH)
T["rematch_scored_under"] = report("rematch: team fell 7+ short of its implied total in meeting 1", [r for r in R2 if r["f1_res"] <= -7], halves=TH)
T["div_big_fav"] = report("division, team favoured by 7+", [r for r in TR if r["div"] and r["fav"] is not None and r["fav"] >= 7], halves=TH)
T["nondiv_big_fav"] = report("non-division, team favoured by 7+", [r for r in TR if not r["div"] and r["fav"] is not None and r["fav"] >= 7], halves=TH)
T["div_big_dog"] = report("division, team an underdog by 7+", [r for r in TR if r["div"] and r["fav"] is not None and r["fav"] <= -7], halves=TH)
T["nondiv_big_dog"] = report("non-division, team an underdog by 7+", [r for r in TR if not r["div"] and r["fav"] is not None and r["fav"] <= -7], halves=TH)
T["div_late"] = report("division, week 13+ (late season)", [r for r in TR if r["div"] and r["w"] >= 13], halves=TH)
# rematch persistence: first-meeting residual -> second-meeting residual (same team, same opponent), vs a non-division control
a = [r["f1_res"] for r in R2]; b = [r["res"] for r in R2]
T["rematch_corr"] = dict(n=len(a), r=round(corr(a, b), 3))
print(f"  rematch: corr(first-meeting residual, rematch residual) = {T['rematch_corr']['r']:+.3f} (n {len(a)})")
# game totals in division games vs the line
GT = [dict(gid=g["id"], y=g["y"], res=g["hs"] + g["as_"] - g["tl"], div=g["div"]) for g in GM if g["tl"] is not None]
T["total_div"] = report("game total minus closing total, division", [r for r in GT if r["div"]], halves=TH)
T["total_nondiv"] = report("game total minus closing total, non-division", [r for r in GT if not r["div"]], halves=TH)
T["under_rate_div"] = round(sum(1 for r in GT if r["div"] and r["res"] < 0) / max(1, sum(1 for r in GT if r["div"] and r["res"] != 0)), 3)
T["under_rate_nondiv"] = round(sum(1 for r in GT if not r["div"] and r["res"] < 0) / max(1, sum(1 for r in GT if not r["div"] and r["res"] != 0)), 3)
print(f"  unders: division {T['under_rate_div']:.3f}  non-division {T['under_rate_nondiv']:.3f}")
# favourites winning outright in division vs non-division, matched on the spread
def wr(rs): return round(sum(r["won"] for r in rs) / len(rs), 3) if rs else None
for lo, hi in ((3, 6.5), (7, 30)):
    d = [r for r in TR if r["div"] and r["fav"] is not None and lo <= r["fav"] <= hi]; nd = [r for r in TR if not r["div"] and r["fav"] is not None and lo <= r["fav"] <= hi]
    T[f"fav_{lo}_{hi}_winrate"] = dict(div=wr(d), nondiv=wr(nd), n_div=len(d), n_nondiv=len(nd))
    print(f"  favourites by {lo}-{hi}: won {wr(d)} in division (n {len(d)}) vs {wr(nd)} non-division (n {len(nd)})")

print("\nB. PLAYERS: real PPR minus Sleeper projection, 2018-26 (proj >= 5, played)")
g2s = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): g2s[r["gsis_id"]] = s
P, A = {}, {}
for f in ["bt/sleeper_proj.json.gz", "bt/sleeper_proj_old.json.gz"]: P.update(json.load(gzip.open(f, "rt"))["w"])
for f in ["bt/sleeper_stats.json.gz", "bt/sleeper_stats_old.json.gz"]: A.update(json.load(gzip.open(f, "rt"))["w"])
TRk = {(r["y"], r["gid"], r["team"]): r for r in TR}
GMk = {}
for g in GM: GMk[(g["y"], g["w"], g["h"])] = g; GMk[(g["y"], g["w"], g["a"])] = g
PR = []
for y in range(2018, 2027):
    try: it = rows(f"bt/nfl/snaps/{y}.csv.gz")
    except FileNotFoundError: continue
    for r in it:
        if r["game_type"] != "REG" or r["position"] not in ("QB", "RB", "WR", "TE"): continue
        if (num(r["offense_snaps"]) or 0) <= 0: continue
        w = int(r["week"]); team = fx(r["team"]); s = g2s.get(r["gsis_id"]); g = GMk.get((y, w, team))
        if not s or not g: continue
        pr = P.get(f"{y}-{w}", {}).get(s); ac = A.get(f"{y}-{w}", {}).get(s)
        if not pr or ac is None or (pr.get("pts_ppr") or 0) < 5: continue
        tr = TRk.get((y, g["id"], team))
        PR.append(dict(y=y, w=w, gid=g["id"], pid=s, pos=r["position"], team=team, opp=fx(r["opponent"]), div=g["div"], res=(ac.get("pts_ppr") or 0) - pr["pts_ppr"],
                       meet=tr["meet"] if tr else 1, f1_won=(tr or {}).get("f1_won"), fav=(tr or {}).get("fav")))
# adjust for position x season bias of Sleeper's projection
mb = collections.defaultdict(list)
for r in PR: mb[(r["pos"], r["y"])].append(r["res"])
mb = {k: st.mean(v) for k, v in mb.items()}
for r in PR: r["res"] -= mb[(r["pos"], r["y"])]
PH = {"2018-21": (2018, 2021), "2022-26": (2022, 2026)}
Pp = OUT["player"]
print(f"  player-weeks {len(PR)}")
for pos in ("ALL", "QB", "RB", "WR", "TE"):
    s = [r for r in PR if pos == "ALL" or r["pos"] == pos]
    Pp[f"{pos}_div"] = report(f"{pos} division", [r for r in s if r["div"]], halves=PH)
    Pp[f"{pos}_div_meet2"] = report(f"{pos} division, second meeting", [r for r in s if r["div"] and r["meet"] == 2], halves=PH)
    Pp[f"{pos}_lost_first"] = report(f"{pos} rematch, his team lost the first meeting", [r for r in s if r["div"] and r["meet"] == 2 and r["f1_won"] is False], halves=PH)
    Pp[f"{pos}_won_first"] = report(f"{pos} rematch, his team won the first meeting", [r for r in s if r["div"] and r["meet"] == 2 and r["f1_won"] is True], halves=PH)
    Pp[f"{pos}_div_dog7"] = report(f"{pos} division, team underdog by 7+", [r for r in s if r["div"] and r["fav"] is not None and r["fav"] <= -7], halves=PH)
# persistence: player's residual in meeting 1 vs meeting 2 (same opponent), against the residual in the game before meeting 2 (control)
by = collections.defaultdict(list)
for r in sorted(PR, key=lambda r: (r["y"], r["w"])): by[(r["pid"], r["y"])].append(r)
same, ctrl = [], []
for k, gs in by.items():
    for i, r in enumerate(gs):
        if not (r["div"] and r["meet"] == 2) or i == 0: continue
        f1 = [x for x in gs[:i] if x["opp"] == r["opp"]]
        if not f1: continue
        others = [x for x in gs[:i] if x["opp"] != r["opp"]]
        if not others: continue
        same.append((f1[-1]["res"], r["res"])); ctrl.append((others[-1]["res"], r["res"]))
Pp["persist_same_opp"] = dict(n=len(same), r=round(corr([a for a, _ in same], [b for _, b in same]), 3))
Pp["persist_last_game"] = dict(n=len(ctrl), r=round(corr([a for a, _ in ctrl], [b for _, b in ctrl]), 3))
print(f"  does meeting 1 predict meeting 2? corr {Pp['persist_same_opp']['r']:+.3f} (n {len(same)}); his last other game: {Pp['persist_last_game']['r']:+.3f}")
# boom in meeting 1 (beat projection by 10+) -> meeting 2
b10 = [b for a, b in same if a >= 10]; m10 = [b for a, b in same if a <= -7]
Pp["meet1_boom10_then"] = dict(n=len(b10), mean=round(st.mean(b10), 3) if b10 else None)
Pp["meet1_bust7_then"] = dict(n=len(m10), mean=round(st.mean(m10), 3) if m10 else None)
print(f"  beat projection by 10+ in meeting 1 -> meeting 2 residual {Pp['meet1_boom10_then']['mean']:+.2f} (n {len(b10)}); fell 7+ short -> {Pp['meet1_bust7_then']['mean']:+.2f} (n {len(m10)})")
json.dump(OUT, open("backtest/x30_results.json", "w"), indent=1)
# game total vs closing total, division first vs second meeting (and the gap, bootstrapped over games)
seen = set(); GT2 = []
for g in GM:
    if g["tl"] is None or not g["div"]: continue
    pair = (g["y"],) + tuple(sorted((g["h"], g["a"]))); m = 2 if pair in seen else 1; seen.add(pair)
    GT2.append(dict(y=g["y"], m=m, res=g["hs"] + g["as_"] - g["tl"]))
def gap(rs): a = [r["res"] for r in rs if r["m"] == 2]; b = [r["res"] for r in rs if r["m"] == 1]; return st.mean(a) - st.mean(b) if a and b else 0
bs = sorted(gap([random.choice(GT2) for _ in GT2]) for _ in range(2000))
OUT["team"]["total_meet2_minus_meet1"] = dict(gap=round(gap(GT2), 2), ci=[round(bs[50], 2), round(bs[1949], 2)],
    halves={lab: round(gap([r for r in GT2 if a <= r["y"] <= b]), 2) for lab, (a, b) in TH.items()},
    over_rate_m1=round(sum(r["res"] > 0 for r in GT2 if r["m"] == 1) / sum(r["res"] != 0 for r in GT2 if r["m"] == 1), 3),
    over_rate_m2=round(sum(r["res"] > 0 for r in GT2 if r["m"] == 2) / sum(r["res"] != 0 for r in GT2 if r["m"] == 2), 3))
print("  division game totals, second minus first meeting:", OUT["team"]["total_meet2_minus_meet1"])
json.dump(OUT, open("backtest/x30_results.json", "w"), indent=1)
# control for timing: first meetings come earlier in the season. Compare each division game with the non-division games of
# the SAME season and week (residual minus that week's non-division average).
wk = collections.defaultdict(list)
for g in GM:
    if g["tl"] is not None and not g["div"]: wk[(g["y"], g["w"])].append(g["hs"] + g["as_"] - g["tl"])
seen = set(); GT3 = []
for g in GM:
    if g["tl"] is None or not g["div"] or len(wk[(g["y"], g["w"])]) < 3: continue
    pair = (g["y"],) + tuple(sorted((g["h"], g["a"]))); m = 2 if pair in seen else 1; seen.add(pair)
    GT3.append(dict(y=g["y"], m=m, res=g["hs"] + g["as_"] - g["tl"] - st.mean(wk[(g["y"], g["w"])])))
o = {}
for m in (1, 2):
    xs = [r for r in GT3 if r["m"] == m]; bs = sorted(st.mean(random.choice(xs)["res"] for _ in xs) for _ in range(1000))
    o[f"meet{m}"] = dict(n=len(xs), mean=round(st.mean(r["res"] for r in xs), 2), ci=[round(bs[25], 2), round(bs[974], 2)],
                        halves={lab: round(st.mean(r["res"] for r in xs if a <= r["y"] <= b), 2) for lab, (a, b) in TH.items()})
bs = sorted(gap([random.choice(GT3) for _ in GT3]) for _ in range(2000)); o["gap"] = round(gap(GT3), 2); o["gap_ci"] = [round(bs[50], 2), round(bs[1949], 2)]
OUT["team"]["total_vs_same_week_nondiv"] = o
print("  same-week control:", o)
json.dump(OUT, open("backtest/x30_results.json", "w"), indent=1)
for pos in ("ALL", "QB", "RB", "WR", "TE"):
    s = [r for r in PR if (pos == "ALL" or r["pos"] == pos) and r["div"] and r["meet"] == 1]
    OUT["player"][f"{pos}_div_meet1"] = report(f"{pos} division, first meeting", s, halves=PH)
json.dump(OUT, open("backtest/x30_results.json", "w"), indent=1)
