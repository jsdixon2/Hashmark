#!/usr/bin/env python3
"""Roster % across a sample of public Sleeper REDRAFT leagues (this season), for streamer posts and the app.
Walks from the seed user's leagues to leaguemates' other leagues (like fetch_leagues.py) and counts, for every player,
in how many sampled redraft leagues (8-14 teams, not best ball, in season) he is on a roster (players + reserve + taxi).
Saves totals only: data/rostered.json {built, season, week, n, cut, pct: {player_id: share}}. No league or user ids.
Env: SEED_USER (default jackdixon), N_LEAGUES (default 500), MAX_CALLS (default 4000)."""
import json, os, time, urllib.request
from collections import deque

API = "https://api.sleeper.app/v1"
N = int(os.environ.get("N_LEAGUES", "500")); MAXC = int(os.environ.get("MAX_CALLS", "4000")); CALLS = [0]


def get(path):
    for k in range(4):
        try:
            CALLS[0] += 1
            with urllib.request.urlopen(urllib.request.Request(API + path, headers={"User-Agent": "hashmark-rostered"}), timeout=40) as r:
                time.sleep(0.07)
                return json.loads(r.read().decode() or "null")
        except urllib.error.HTTPError as e:
            if e.code == 429: time.sleep(10); continue
            if e.code == 404: return None
            time.sleep(2)
        except Exception:
            time.sleep(2 + 2 * k)
    return None


def main():
    st = get("/state/nfl") or {}
    season = str(st.get("league_season") or st.get("season")); week = int(st.get("display_week") or st.get("week") or 0)
    seed = get(f"/user/{os.environ.get('SEED_USER', 'jackdixon')}")
    users, seen_u, seen_l = deque([seed["user_id"]]), {seed["user_id"]}, set()
    count, n, sizes = {}, 0, {}
    while users and n < N and CALLS[0] < MAXC:
        uid = users.popleft()
        for lg in get(f"/user/{uid}/leagues/nfl/{season}") or []:
            lid = lg.get("league_id")
            if lid in seen_l: continue
            seen_l.add(lid)
            s = lg.get("settings") or {}
            redraft = s.get("type", 0) == 0 and not s.get("best_ball") and lg.get("status") == "in_season" and 8 <= (lg.get("total_rosters") or 0) <= 14
            if not redraft and len(users) > 200: continue          # enough people to visit: skip non-redraft leagues
            ros = get(f"/league/{lid}/rosters") or []
            for r in ros:
                o = r.get("owner_id")
                if o and o not in seen_u: seen_u.add(o); users.append(o)
            if not redraft or len(ros) < 8: continue
            on = set()
            for r in ros: on.update((r.get("players") or []) + (r.get("reserve") or []) + (r.get("taxi") or []))
            for p in on: count[p] = count.get(p, 0) + 1
            n += 1; sizes[len(ros)] = sizes.get(len(ros), 0) + 1
            if n >= N or CALLS[0] >= MAXC: break
    out = {"built": time.strftime("%Y-%m-%dT%H:%MZ", time.gmtime()), "season": season, "week": week, "n": n, "sizes": sizes,
           "note": "share of sampled public Sleeper redraft leagues (8-14 teams, not best ball) with the player on a roster",
           "pct": {p: round(c / n, 3) for p, c in sorted(count.items()) if n}}
    assert n >= 100, f"only {n} redraft leagues found"
    json.dump(out, open("data/rostered.json", "w"), separators=(",", ":"))
    print(f"rostered: {n} leagues ({sizes}), {len(count)} players, {CALLS[0]} Sleeper calls, season {season} week {week}")


if __name__ == "__main__":
    main()
