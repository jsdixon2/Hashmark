#!/usr/bin/env python3
"""data/history.json for the "This week in fantasy history" story (owner 2026-12-06).
Every regular-season QB/RB/WR/TE game since 1999 (nflverse player stats, CC-BY 4.0): the 30 best PPR games for each
week number, and the single-game record for each counting stat (most catches, yards ...), so a story can say
"the most catches in any game since 1999". Run after each season (build-tm.yml does it with build_tm.py).
Sources: player_stats.csv.gz (1999-2024, one file) + stats_player_week_<Y>.csv for 2025 on.
Usage: python3 scripts/build_history.py [last_season]
"""
import csv, gzip, io, json, os, sys, urllib.request, datetime
NV = "https://github.com/nflverse/nflverse-data/releases/download/"
DL = "/tmp/hm_dl"; os.makedirs(DL, exist_ok=True)
def get(url, name):
    p = os.path.join(DL, name)
    if not os.path.exists(p) or os.path.getsize(p) < 1000:
        urllib.request.urlretrieve(url, p)
    return p
now = datetime.date.today(); LAST = int(sys.argv[1]) if len(sys.argv) > 1 else (now.year - 1 if now.month < 9 else now.year - 1)
def rows():
    with gzip.open(get(NV + "player_stats/player_stats.csv.gz", "ps_all.csv.gz"), "rt", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if int(r["season"]) <= 2024: yield r
    for y in range(2025, LAST + 1):
        try: p = get(NV + f"stats_player/stats_player_week_{y}.csv", f"spw_{y}.csv")
        except Exception as e: print("no", y, e); continue
        with open(p, encoding="utf-8") as f:
            for r in csv.DictReader(f):
                r["recent_team"] = r.get("team", ""); r["interceptions"] = r.get("passing_interceptions", r.get("interceptions", "0")); yield r
n = lambda r, k: float(r.get(k) or 0)
F = ["passing_yards", "passing_tds", "interceptions", "carries", "rushing_yards", "rushing_tds", "receptions", "receiving_yards", "receiving_tds"]
REC = {"receptions": "catches", "receiving_yards": "receiving yards", "receiving_tds": "receiving TDs", "rushing_yards": "rushing yards",
       "rushing_tds": "rushing TDs", "passing_yards": "passing yards", "passing_tds": "passing TDs", "fantasy_points_ppr": "PPR points"}
W = {}; best = {}; total = 0; first = 9999; last = 0
for r in rows():
    if r.get("season_type") != "REG" or r.get("position") not in ("QB", "RB", "WR", "TE"): continue
    s, w = int(r["season"]), int(r["week"]); ppr = n(r, "fantasy_points_ppr"); total += 1; first = min(first, s); last = max(last, s)
    g = [s, r["player_display_name"], r["position"], r["recent_team"], r["opponent_team"], round(ppr, 2)] + [int(n(r, k)) for k in F]
    L = W.setdefault(w, []); L.append(g)
    if len(L) > 200: L.sort(key=lambda x: -x[5]); del L[30:]
    for k in REC:
        v = n(r, k)
        if k not in best or v > best[k][0]: best[k] = [v, s, w, r["player_display_name"]]
        elif v == best[k][0]: best[k].append(r["player_display_name"])   # ties: more names after the first
for w in W: W[w].sort(key=lambda x: -x[5]); del W[w][30:]
out = {"built": now.isoformat(), "first": first, "last": last, "games": total, "cols": ["season", "name", "pos", "team", "opp", "ppr"] + F,
       "weeks": {str(w): W[w] for w in sorted(W)}, "records": {k: {"label": REC[k], "v": v[0], "season": v[1], "week": v[2], "names": v[3:]} for k, v in best.items()},
       "src": "nflverse player stats (CC-BY 4.0)"}
json.dump(out, open("data/history.json", "w"), separators=(",", ":"))
print("games", total, first, last, "weeks", len(W), "size", os.path.getsize("data/history.json"))
for k, v in out["records"].items(): print(" ", v["label"], v["v"], v["season"], v["week"], v["names"][:3])
