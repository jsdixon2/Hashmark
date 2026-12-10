#!/usr/bin/env python3
"""data/history_ctx.json: the story behind every game in data/history.json (owner 2026-12-09: the Clinton Portis post
should "elaborate on player performance, stats and analytics"). All from nflverse (CC-BY 4.0):
  player stats (weekly, 1999+)  -> how rare the game was (rank of all games), next best at his position that week,
                                   half-PPR / standard points, his season (PPR total, games, finish at his position),
                                   the defense entering the game (fantasy points it had allowed to the position)
  schedules (nfldata games.csv) -> final score, betting spread and total, both teams' records entering the game
  play-by-play (1999+)          -> share of his team's carries / targets, longest play, every TD's length, red-zone
                                   touches, success rate, EPA. Kept only when play-by-play agrees with the box score
                                   (carries, rushing yards, catches, receiving yards, passing yards, TDs); otherwise
                                   that game gets no play-by-play fields.
Team codes are shown as they were that season (STL, SD, OAK), and history.json's team/opp are corrected the same way.
Usage: python3 scripts/build_history_ctx.py   (after scripts/build_history.py; downloads to /tmp/hm_dl)
"""
import csv, gzip, json, os, sys, urllib.request, datetime, collections
NV = "https://github.com/nflverse/nflverse-data/releases/download/"
GAMES = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
DL = "/tmp/hm_dl"; os.makedirs(DL, exist_ok=True)
def get(url, name):
    p = os.path.join(DL, name)
    if not os.path.exists(p) or os.path.getsize(p) < 1000:
        urllib.request.urlretrieve(url, p)
    return p
H = json.load(open("data/history.json")); COLS = H["cols"]; LAST = H["last"]
def era(t, s):  # franchise code as it was that season (player stats use today's codes)
    if t == "LA" and s <= 2015: return "STL"
    if t == "LAC" and s <= 2016: return "SD"
    if t == "LV" and s <= 2019: return "OAK"
    return t
f = lambda r, k: float(r.get(k) or 0)

# ---------- weekly player stats ----------
def rows():
    with gzip.open(get(NV + "player_stats/player_stats.csv.gz", "ps_all.csv.gz"), "rt", encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            if int(r["season"]) <= 2024: yield r
    for y in range(2025, LAST + 1):
        with open(get(NV + f"stats_player/stats_player_week_{y}.csv", f"spw_{y}.csv"), encoding="utf-8") as fh:
            for r in csv.DictReader(fh):
                r["recent_team"] = r.get("team", ""); r["interceptions"] = r.get("passing_interceptions", r.get("interceptions", "0")); yield r
G = []   # [season, week, pid, name, pos, team, opp, ppr, std, carries, rush_yds, rec, rec_yds, pass_yds, rush_td, rec_td, pass_td]
for r in rows():
    if r.get("season_type") != "REG" or r.get("position") not in ("QB", "RB", "WR", "TE"): continue
    s = int(r["season"])
    G.append([s, int(r["week"]), r["player_id"], r["player_display_name"], r["position"], era(r["recent_team"], s), era(r["opponent_team"], s),
              round(f(r, "fantasy_points_ppr"), 2), round(f(r, "fantasy_points"), 2), int(f(r, "carries")), int(f(r, "rushing_yards")),
              int(f(r, "receptions")), int(f(r, "receiving_yards")), int(f(r, "passing_yards")), int(f(r, "rushing_tds")), int(f(r, "receiving_tds")), int(f(r, "passing_tds"))])
N = len(G); assert N == H["games"], (N, H["games"])
allppr = sorted((g[7] for g in G), reverse=True)
import bisect
neg = [-x for x in allppr]
def rank(p): return bisect.bisect_left(neg, -p) + 1   # 1 + number of games with more points
# the listed games (history.json weeks) -> their weekly row
idx = collections.defaultdict(list)
for g in G: idx[(g[0], g[1], g[3])].append(g)
want = {}
for w, L in H["weeks"].items():
    for h in L:
        c = [g for g in idx[(h[0], int(w), h[1])] if abs(g[7] - h[5]) < .01]
        assert len(c) == 1, (h, len(c)); want[(h[0], int(w), h[1])] = c[0]
# season totals and finish at the position
tot = collections.defaultdict(lambda: [0.0, 0]); posof = {}
for g in G: t = tot[(g[0], g[2])]; t[0] += g[7]; t[1] += 1; posof[(g[0], g[2])] = g[4]
fin = {}
for s in set(k[0] for k in tot):
    for p in ("QB", "RB", "WR", "TE"):
        L = sorted([k for k in tot if k[0] == s and posof[k] == p], key=lambda k: -tot[k][0])
        for i, k in enumerate(L): fin[k] = i + 1
# same position, same season-week
byw = collections.defaultdict(list)
for g in G: byw[(g[0], g[1], g[4])].append(g)

# ---------- schedules: score, line, records entering ----------
SG = {}; rec = collections.defaultdict(lambda: [0, 0, 0]); RE = {}
gl = sorted((r for r in csv.DictReader(open(get(GAMES, "games.csv"), encoding="utf-8")) if r["game_type"] == "REG" and r["home_score"] != ""),
            key=lambda r: (int(r["season"]), int(r["week"])))
games_by = collections.defaultdict(set)
for r in gl:
    s, w, a, h = int(r["season"]), int(r["week"]), r["away_team"], r["home_team"]
    for t in (a, h): RE[(s, w, t)] = list(rec[(s, t)]); games_by[(s, t)].add(w)
    SG[(s, w, a)] = r; SG[(s, w, h)] = r
    hs, as_ = int(r["home_score"]), int(r["away_score"])
    for t, me, op in ((h, hs, as_), (a, as_, hs)): rec[(s, t)][0 if me > op else 1 if me < op else 2] += 1
def recs(x): return f"{x[0]}-{x[1]}" + (f"-{x[2]}" if x[2] else "")

# ---------- defense vs position entering the game ----------
dv = collections.defaultdict(float)   # (s, def, pos, week) -> points allowed that week
for g in G: dv[(g[0], g[6], g[4], g[1])] += g[7]
def dvp(s, w, d, p):
    teams = set(t for (ss, t) in games_by if ss == s)
    vals = {}
    for t in teams:
        wk = [x for x in games_by[(s, t)] if x < w]
        if len(wk) < 4: continue
        vals[t] = sum(dv.get((s, t, p, x), 0) for x in wk) / len(wk)
    if d not in vals or len(vals) < 20: return None
    order = sorted(vals, key=lambda t: -vals[t])
    return [round(vals[d], 1), order.index(d) + 1, len(order), round(sum(vals.values()) / len(vals), 1)]

# ---------- play-by-play ----------
need = collections.defaultdict(dict)   # season -> {(week, pid): key}
for k, g in want.items(): need[g[0]][(g[1], g[2])] = k
PB = {}; bad = []
for s in sorted(need):
    p = get(NV + f"pbp/play_by_play_{s}.csv.gz", f"pbp_{s}.csv.gz")
    wk_need = set(w for (w, _) in need[s]); pids = set(pid for (_, pid) in need[s])
    acc = collections.defaultdict(lambda: collections.defaultdict(list)); team = collections.defaultdict(lambda: [0, 0])  # (gid,posteam) -> rushes, targets
    gid_of = {}
    with gzip.open(p, "rt", encoding="utf-8") as fh:
        for r in csv.DictReader(fh):
            if r["season_type"] != "REG" or int(r["week"]) not in wk_need: continue
            two = r["two_point_attempt"] == "1"; gid = r["game_id"]; pt = r["posteam"]
            ru, rc, pa = r["rusher_player_id"], r["receiver_player_id"], r["passer_player_id"]
            if r["rush_attempt"] == "1" and not two: team[(gid, pt)][0] += 1
            if r["pass_attempt"] == "1" and r["sack"] != "1" and not two and rc: team[(gid, pt)][1] += 1
            yg = int(float(r["yards_gained"] or 0)); td = r["touchdown"] == "1" and r["td_player_id"]
            rz = r["yardline_100"] not in ("", "NA") and float(r["yardline_100"]) <= 20
            row = (yg, td, rz, r["success"], r["epa"], r["air_yards"], r["first_down"])
            for pid, kind in ((ru, "ru"), (rc, "rc"), (pa, "pa")):
                if pid in pids and not two:
                    key = (int(r["week"]), pid)
                    if key not in need[s]: continue
                    if kind == "ru" and r["rush_attempt"] != "1": continue
                    if kind == "rc" and not (r["pass_attempt"] == "1" and r["sack"] != "1"): continue
                    if kind == "pa" and not (r["pass_attempt"] == "1" and r["sack"] != "1"): continue
                    acc[key][kind].append(row + (r["complete_pass"], r["td_player_id"]))
                    gid_of[key] = (gid, pt)
    for key, k in need[s].items():
        g = want[k]; a = acc.get(key)
        if not a: bad.append((k, "no plays")); continue
        ru, rc, pa = a.get("ru", []), [x for x in a.get("rc", [])], a.get("pa", [])
        cmp_ = [x for x in rc if x[7] == "1"]; pcmp = [x for x in pa if x[7] == "1"]
        chk = {"carries": (len(ru), g[9]), "rush_yds": (sum(x[0] for x in ru), g[10]), "rec": (len(cmp_), g[11]), "rec_yds": (sum(x[0] for x in cmp_), g[12]),
               "pass_yds": (sum(x[0] for x in pcmp), g[13]),
               "rush_td": (sum(1 for x in ru if x[8] == g[2]), g[14]), "rec_td": (sum(1 for x in cmp_ if x[8] == g[2]), g[15]),
               "pass_td": (sum(1 for x in pcmp if x[1] and x[8] != g[2]), g[16])}
        off = {n: v for n, v in chk.items() if v[0] != v[1]}
        if off: bad.append((k, off)); continue
        gid, pt = gid_of[key]; tr, tt = team[(gid, pt)]
        num = lambda v: float(v) if v not in ("", "NA") else None
        sr = [num(x[3]) for x in ru if num(x[3]) is not None]; ep = [num(x[4]) for x in ru + rc + pa if num(x[4]) is not None]
        d = {"car": len(ru), "tm_rush": tr, "tgt": len(rc), "tm_tgt": tt,
             "long_run": max([x[0] for x in ru], default=None), "long_rec": max([x[0] for x in cmp_], default=None),
             "long_pass": max([x[0] for x in pcmp], default=None),
             "run10": sum(1 for x in ru if x[0] >= 10), "run20": sum(1 for x in ru if x[0] >= 20),
             "td_runs": sorted([x[0] for x in ru if x[8] == g[2]], reverse=True), "td_recs": sorted([x[0] for x in cmp_ if x[8] == g[2]], reverse=True),
             "td_pass": sorted([x[0] for x in pcmp if x[1] and x[8] != g[2]], reverse=True),
             "rz_car": sum(1 for x in ru if x[2]), "rz_tgt": sum(1 for x in rc if x[2]),
             "succ": round(sum(sr) / len(sr), 3) if len(sr) >= 5 else None, "epa": round(sum(ep), 1) if ep else None,
             "air": sum(int(float(x[5])) for x in cmp_ if x[5] not in ("", "NA")) if cmp_ else None,
             "pa_att": len(pa), "pa_cmp": len(pcmp)}
        PB[k] = d
    print(s, "games", len(need[s]), "pbp ok", sum(1 for k in need[s].values() if k in PB), flush=True)

# ---------- assemble ----------
out = {}
for k, g in want.items():
    s, w, pid, name, pos, tm, op, ppr, std = g[:9]
    same = sorted([x for x in byw[(s, w, pos)] if x[2] != pid], key=lambda x: -x[7])
    nx = same[0] if same else None
    sc = SG.get((s, w, tm)); gm = None
    if sc and op in (sc["home_team"], sc["away_team"]):
        home = sc["home_team"] == tm; me, them = (int(sc["home_score"]), int(sc["away_score"])) if home else (int(sc["away_score"]), int(sc["home_score"]))
        sl = float(sc["spread_line"]) if sc["spread_line"] not in ("", "NA") else None   # home team's expected margin
        gm = {"home": home, "pf": me, "pa": them, "fav": (sl if home else -sl) if sl is not None else None,
              "tot": float(sc["total_line"]) if sc["total_line"] not in ("", "NA") else None,
              "rec": recs(RE[(s, w, tm)]), "orec": recs(RE[(s, w, op)]), "ot": sc["overtime"] == "1", "div": sc["div_game"] == "1",
              "roof": sc["roof"], "temp": sc["temp"] or None, "wind": sc["wind"] or None}
    t = tot[(s, pid)]
    out[f"{s}|{w}|{name}"] = {"r": rank(ppr), "half": round((ppr + std) / 2, 2), "std": std, "tm": tm, "opp": op,
        "nx": [nx[3], nx[5], nx[7]] if nx else None, "sea": [round(t[0], 1), t[1], fin[(s, pid)]],
        "g": gm, "dv": dvp(s, w, op, pos), "pb": PB.get(k)}
json.dump({"built": datetime.date.today().isoformat(), "games": N, "first": H["first"], "last": LAST, "ctx": out,
           "src": "nflverse player stats, schedules and play-by-play (CC-BY 4.0)"}, open("data/history_ctx.json", "w"), separators=(",", ":"))
# history.json: show team codes as they were that season
for w, L in H["weeks"].items():
    for h in L:
        c = out[f"{h[0]}|{w}|{h[1]}"]; h[3], h[4] = c["tm"], c["opp"]
json.dump(H, open("data/history.json", "w"), separators=(",", ":"))
print("games", len(out), "with play-by-play", len(PB), "with schedule", sum(1 for v in out.values() if v["g"]), "with defense rank", sum(1 for v in out.values() if v["dv"]))
print("play-by-play left out (disagrees with the box score):", len(bad))
for b in bad[:25]: print("  ", b)
print("size", os.path.getsize("data/history_ctx.json"))
