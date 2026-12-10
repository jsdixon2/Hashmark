#!/usr/bin/env python3
"""Injury feed (owner 2026-12-08: "injury news for gamedays as well as accurate updates throughout the week").
One shared fetch of Sleeper's player list -> a small file every app and post reads, instead of each phone re-reading the
5 MB list once a day. Run by ig-clock: every 30 min, every 5 min around game-day inactives (clock.py INJ windows).
Output (public, cdn.hashmarkff.com/sleeper/injuries.json):
  {built, src_age, s: {id: [injury_status, body_part, practice, status, team]}  only players with a tag or not Active,
   chg: [[unix, id, name, pos, team, from, to, kind]]  last 72 h; kind "s" = status, "p" = practice, "t" = team}
Fantasy-relevant only: QB/RB/WR/TE/K on a team with Sleeper search_rank <= 600 or depth chart <= 2.
Usage: python3 scripts/injury_feed.py [out.json]   (uploads with wrangler when CLOUDFLARE_API_TOKEN is set)
"""
import json, os, sys, time, urllib.request, subprocess
OUT = sys.argv[1] if len(sys.argv) > 1 else "/tmp/injuries.json"
def get(u, t=90):
    r = urllib.request.urlopen(urllib.request.Request(u, headers={"user-agent": "hashmark-injury-feed"}), timeout=t)
    return json.loads(r.read())
P = get("https://api.sleeper.app/v1/players/nfl")
now = int(time.time())
def rel(p):
    if p.get("position") not in ("QB", "RB", "WR", "TE", "K") or not p.get("team"): return False
    sr = p.get("search_rank") or 9999; dc = p.get("depth_chart_order") or 99
    return sr <= 600 or dc <= 2
cur = {}
for pid, p in P.items():
    if not rel(p): continue
    cur[pid] = [p.get("injury_status") or "", p.get("injury_body_part") or "", p.get("practice_participation") or "", p.get("status") or "", p.get("team") or "",
                p.get("full_name") or f"{p.get('first_name','')} {p.get('last_name','')}".strip(), p.get("position") or ""]
prev = {}; chg = []
try:
    old = get("https://cdn.hashmarkff.com/sleeper/injuries.json", 20)
    prev = old.get("all") or {}; chg = [c for c in old.get("chg", []) if now - c[0] < 72 * 3600]
except Exception as e:
    print("no previous feed:", e)
if prev:
    for pid, v in cur.items():
        o = prev.get(pid)
        if not o: continue
        if o[0] != v[0]: chg.append([now, pid, v[5], v[6], v[4], o[0] or "Active", v[0] or "Active", "s"])
        if o[2] != v[2] and v[2]: chg.append([now, pid, v[5], v[6], v[4], o[2] or "-", v[2], "p"])
        if o[4] != v[4] and v[4]: chg.append([now, pid, v[5], v[6], v[4], o[4] or "FA", v[4], "t"])
s = {pid: v[:5] for pid, v in cur.items() if v[0] or (v[3] and v[3] != "Active")}
# "all" keeps the compact last state of every relevant player so the next run can diff; small (a few hundred KB)
out = {"built": now, "n": len(cur), "s": s, "chg": chg[-400:], "all": {pid: [v[0], "", v[2], "", v[4]] for pid, v in cur.items()}}
json.dump(out, open(OUT, "w"), separators=(",", ":"))
print(f"injury feed: {len(cur)} relevant players, {len(s)} tagged, {len([c for c in chg if now - c[0] < 3600])} changes in the last hour, {os.path.getsize(OUT)//1024} KB")
# slim player list for the app's first launch (v202): the fields index.html reads from Sleeper's player objects
LK = ["first_name", "last_name", "full_name", "position", "fantasy_positions", "team", "age", "years_exp", "college", "height", "weight",
      "number", "depth_chart_order", "injury_status", "injury_body_part", "practice_participation", "news_updated"]
lite = {pid: {k: p[k] for k in LK if p.get(k) is not None and p.get(k) != "" and p.get(k) != []} for pid, p in P.items()}
LITE = OUT.replace(".json", "") + "_players_lite.json"
json.dump({"built": now, "n": len(lite), "p": lite}, open(LITE, "w"), separators=(",", ":"))
print(f"players-lite: {len(lite)} players, {os.path.getsize(LITE)//1024} KB raw")
if os.environ.get("CLOUDFLARE_API_TOKEN"):
    r = subprocess.run(["npx", "-y", "wrangler@3.114.0", "r2", "object", "put", "hashmark-data/sleeper/injuries.json", "--file", OUT,
                        "--content-type", "application/json", "--cache-control", "public, max-age=60"], capture_output=True, text=True)
    print("upload", "ok" if r.returncode == 0 else ("failed: " + ((r.stderr or "") + (r.stdout or ""))[-1200:]))
    if len(lite) > 3000:
        r = subprocess.run(["npx", "-y", "wrangler@3.114.0", "r2", "object", "put", "hashmark-data/sleeper/players-lite.json", "--file", LITE,
                            "--content-type", "application/json", "--cache-control", "public, max-age=300"], capture_output=True, text=True)
        print("upload players-lite", "ok" if r.returncode == 0 else ("failed: " + ((r.stderr or "") + (r.stdout or ""))[-600:]))
