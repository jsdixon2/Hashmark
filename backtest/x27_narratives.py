"""x27 (owner 2026-12-06, "test 6-8"): do popular game-day narratives beat the projection?
Outcome: real PPR points minus Sleeper's pregame projection (2018-26, player-weeks with a Sleeper projection >= 5 who
played). If a narrative is real, players in it should beat their projection on average.
  6  revenge game: facing a team he played for in an earlier game (snaps 2016+)
  7  history: his past results vs this opponent / in this stadium (residual vs projection, and raw PPG vs his own
     average) -> does it predict this week's residual? Control: his residual vs everyone else.
  8  team situations: off a bye, short week, extra rest, Monday night last week, West Coast team at 1 pm ET on the road,
     division game, dome team outdoors in the cold; plus weather (wind 15+, temp <= 25) for the Sunday weather post.
Uncertainty: bootstrap over games (clustered), 1,000 draws. Usage: python3 backtest/x27_narratives.py
"""
import gzip, json, csv, io, random, collections, statistics as st, sys
random.seed(27)
def rows(p): return csv.DictReader(io.TextIOWrapper(gzip.open(p), encoding="utf-8"))
g2s = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): g2s[r["gsis_id"]] = s
P, A = {}, {}
for f in ["bt/sleeper_proj.json.gz", "bt/sleeper_proj_old.json.gz"]: P.update(json.load(gzip.open(f, "rt"))["w"])
for f in ["bt/sleeper_stats.json.gz", "bt/sleeper_stats_old.json.gz"]: A.update(json.load(gzip.open(f, "rt"))["w"])
FIX = {"OAK": "LV", "SD": "LAC", "STL": "LA", "LAR": "LA"}
fx = lambda t: FIX.get(t, t)
# games
G = {}
for r in rows("bt/nfl/schedules.csv.gz"):
    if r["game_type"] != "REG": continue
    k = (int(r["season"]), int(r["week"]))
    def num(x):
        try: return float(x)
        except: return None
    g = dict(id=r["game_id"], h=fx(r["home_team"]), a=fx(r["away_team"]), wd=r["weekday"], t=r["gametime"], ar=num(r["away_rest"]), hr=num(r["home_rest"]),
             div=r["div_game"] == "1", roof=r["roof"], wind=num(r["wind"]), temp=num(r["temp"]), stad=r["stadium_id"], loc=r["location"])
    G[(k, g["h"])] = g; G[(k, g["a"])] = g
# last week's game per team (Monday night last week)
# player weeks from snaps (team + opponent each game he played)
PW = []
for y in range(2016, 2027):
    try:
        for r in rows(f"bt/nfl/snaps/{y}.csv.gz"):
            if r["game_type"] != "REG" or r["position"] not in ("QB", "RB", "WR", "TE"): continue
            try: sn = float(r["offense_snaps"] or 0)
            except: sn = 0
            if sn <= 0: continue
            PW.append((y, int(r["week"]), r["gsis_id"], r["position"], fx(r["team"]), fx(r["opponent"])))
    except FileNotFoundError: pass
PW.sort()
DOME = {"ARI", "ATL", "DAL", "DET", "HOU", "IND", "LV", "LA", "MIN", "NO"}   # fixed/retractable roofs (2020+ stadiums)
WEST = {"SEA", "SF", "LA", "LAC", "LV"}
teams_before = collections.defaultdict(set)      # gsis -> teams he has played for so far
hist = collections.defaultdict(list)             # (gsis, opp) -> past residuals / points
hist_st = collections.defaultdict(list)          # (gsis, stadium) -> past residuals
allres = collections.defaultdict(list)           # gsis -> past residuals (all opponents)
allpts = collections.defaultdict(list)
mnf_last = {}                                    # (season, week, team) played Monday last week
for (k, t), g in G.items():
    if g["wd"] == "Monday": mnf_last[(k[0], k[1] + 1, t)] = True
out = []
for y, w, gid, pos, team, opp in PW:
    s = g2s.get(gid); key = f"{y}-{w}"; g = G.get(((y, w), team))
    pr = P.get(key, {}).get(s) if s else None; ac = A.get(key, {}).get(s) if s else None
    if s and g and pr and ac is not None and (pr.get("pts_ppr") or 0) >= 5:
        res = (ac.get("pts_ppr") or 0) - pr["pts_ppr"]; home = g["h"] == team
        rest = g["hr"] if home else g["ar"]; orest = g["ar"] if home else g["hr"]
        f = dict(y=y, w=w, pos=pos, gid=g["id"], res=res, proj=pr["pts_ppr"], act=ac.get("pts_ppr") or 0,
                 revenge=opp in teams_before[gid] and opp != team,
                 h_opp=list(hist[(gid, opp)]), h_st=list(hist_st[(gid, g["stad"])]) if not home else [], h_all=list(allres[gid]), p_all=list(allpts[gid]),
                 bye=rest is not None and rest >= 13, short=rest is not None and rest <= 5, extra=rest is not None and 9 <= rest <= 12,
                 mnf=bool(mnf_last.get((y, w, team))), west1=(not home and team in WEST and g["t"] in ("13:00", "12:00", "13:05")),
                 div=g["div"], domecold=(team in DOME and g["roof"] in ("outdoors", "open") and g["temp"] is not None and g["temp"] <= 40),
                 wind=g["roof"] in ("outdoors", "open") and (g["wind"] or 0) >= 15, cold=g["roof"] in ("outdoors", "open") and g["temp"] is not None and g["temp"] <= 25,
                 restadv=(rest or 7) - (orest or 7))
        out.append(f)
        hist[(gid, opp)].append((res, f["act"])); allres[gid].append(res); allpts[gid].append(f["act"])
        if not home: hist_st[(gid, g["stad"])].append(res)
    teams_before[gid].add(team)
import os
if os.environ.get("X27_Y"): lo_, hi_ = map(int, os.environ["X27_Y"].split("-")); out = [x for x in out if lo_ <= x["y"] <= hi_]
print(f"player-weeks: {len(out)} (Sleeper proj >= 5, played), seasons {min(x['y'] for x in out)}-{max(x['y'] for x in out)}")
# residual adjusted for position x season (Sleeper's bias differs by position and year)
mb = collections.defaultdict(list)
for x in out: mb[(x["pos"], x["y"])].append(x["res"])
mb = {k: st.mean(v) for k, v in mb.items()}
for x in out: x["r"] = x["res"] - mb[(x["pos"], x["y"])]
games = sorted({x["gid"] for x in out}); byg = collections.defaultdict(list)
for x in out: byg[x["gid"]].append(x)
def boot(sel, pos=None, n=1000):
    """mean adjusted residual of flagged minus unflagged players, 95% CI by resampling games (per-game sums)"""
    agg = []
    for gg in games:
        a = b = na = nb = 0
        for x in byg[gg]:
            if pos and x["pos"] not in pos: continue
            if sel(x): a += x["r"]; na += 1
            else: b += x["r"]; nb += 1
        if na or nb: agg.append((a, na, b, nb))
    def diff(rows):
        A = sum(r[0] for r in rows); NA = sum(r[1] for r in rows); B = sum(r[2] for r in rows); NB = sum(r[3] for r in rows)
        return (A / NA - B / NB) if NA and NB else 0, NA
    d, na = diff(agg); bs = sorted(diff(random.choices(agg, k=len(agg)))[0] for _ in range(n))
    return d, na, bs[int(.025 * n)], bs[int(.975 * n)]
def line(name, sel, pos=None):
    d, na, lo, hi = boot(sel, pos); sig = "  <- real" if lo > 0 or hi < 0 else ""
    print(f"  {name:46s} n {na:6d}  {d:+.2f} pts vs projection  (95% CI {lo:+.2f} .. {hi:+.2f}){sig}")
    return d, na, lo, hi
R = {}
print("\n6. Revenge games (facing a former team)")
R["revenge"] = line("all positions", lambda x: x["revenge"])
for p in ("QB", "RB", "WR", "TE"): R["revenge_" + p] = line(p, lambda x: x["revenge"], {p})
print("\n7. History vs this opponent / in this stadium")
def pred(name, fsel, minn):
    """slope of this week's residual on his past mean residual vs this opponent (n >= minn), controlling for his past residual vs everyone"""
    X = [(st.mean(r for r, _ in x[fsel]) if fsel == "h_opp" else st.mean(x[fsel]), st.mean(x["h_all"]), x["r"]) for x in out if len(x[fsel]) >= minn and len(x["h_all"]) >= 8]
    n = len(X)
    import math
    def ols(rows):  # r ~ a + b1*opp + b2*all
        m = [[0] * 3 for _ in range(3)]; v = [0] * 3
        for o, a, r in rows:
            z = (1, o, a)
            for i in range(3):
                v[i] += z[i] * r
                for j in range(3): m[i][j] += z[i] * z[j]
        # solve 3x3
        import copy
        M = copy.deepcopy(m); V = v[:]
        for i in range(3):
            pv = M[i][i]
            for j in range(3): M[i][j] /= pv
            V[i] /= pv
            for k in range(3):
                if k != i:
                    f = M[k][i]
                    for j in range(3): M[k][j] -= f * M[i][j]
                    V[k] -= f * V[i]
        return V
    b = ols(X); bs = sorted(ols(random.choices(X, k=n))[1] for _ in range(300))
    co = st.correlation([o for o, _, _ in X], [r for _, _, r in X])
    sig = "  <- real" if bs[7] > 0 or bs[292] < 0 else ""
    print(f"  {name:46s} n {n:6d}  slope {b[1]:+.3f} (95% CI {bs[7]:+.3f} .. {bs[292]:+.3f}), corr {co:+.3f}{sig}")
    return dict(n=n, slope=b[1], lo=bs[7], hi=bs[292], corr=co)
R["opp2"] = pred("past residual vs this opponent (2+ games)", "h_opp", 2)
R["opp4"] = pred("past residual vs this opponent (4+ games)", "h_opp", 4)
R["stad2"] = pred("past residual in this stadium, road (2+)", "h_st", 2)
# raw "he averages X vs them": flag players whose past PPG vs this opponent is 30%+ above their own average
def own(x, up):
    if len(x["h_opp"]) < 2 or len(x["p_all"]) < 8: return False
    o = st.mean(a for _, a in x["h_opp"]); m = st.mean(x["p_all"])
    return o >= 1.3 * m if up else o <= .7 * m
R["owns"] = line("'owns' this opponent (past PPG 30%+ above his avg)", lambda x: own(x, True))
R["owned"] = line("struggles vs this opponent (30%+ below)", lambda x: own(x, False))
print("\n8. Team situations")
for k, nm in [("bye", "off a bye"), ("short", "short week (<= 5 days rest)"), ("extra", "extra rest (9-12 days, e.g. after TNF)"), ("mnf", "played Monday night last week"),
              ("west1", "West Coast team, 1 pm ET road game"), ("div", "division game"), ("domecold", "dome team outdoors, 40F or colder")]:
    R[k] = line(nm, lambda x, k=k: x[k])
R["restadv3"] = line("rest advantage 3+ days over opponent", lambda x: x["restadv"] >= 3)
print("\n   weather (for the Sunday weather post)")
for p in (None, ("QB",), ("RB",), ("WR", "TE")):
    R["wind_" + ("all" if not p else "".join(p))] = line("wind 15+ mph " + ("all" if not p else "/".join(p)), lambda x: x["wind"], set(p) if p else None)
for p in (None, ("QB",), ("RB",), ("WR", "TE")):
    R["cold_" + ("all" if not p else "".join(p))] = line("25F or colder " + ("all" if not p else "/".join(p)), lambda x: x["cold"], set(p) if p else None)
if not os.environ.get("X27_Y"): json.dump({k: (list(v) if isinstance(v, tuple) else v) for k, v in R.items()}, open("backtest/x27_results.json", "w"), indent=1)
