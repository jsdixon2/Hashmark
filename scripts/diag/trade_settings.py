#!/usr/bin/env python3
"""Diagnostic (owner 2026-12-06: sell-high still shown after trading closed). Prints, for a Sleeper user's leagues this
season, only the trade-window numbers (no league names; ids hashed): type, status, trade_deadline, disable_trades,
playoff_week_start, last_scored_leg, plus Sleeper's state week. Usage: python3 scripts/diag/trade_settings.py <username>"""
import json, sys, urllib.request, hashlib
g = lambda u: json.load(urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "hashmark-diag"}), timeout=30))
st = g("https://api.sleeper.app/v1/state/nfl"); print("state", {k: st.get(k) for k in ("week", "leg", "display_week", "season", "season_type", "league_season")})
u = g(f"https://api.sleeper.app/v1/user/{sys.argv[1]}")["user_id"]
for l in g(f"https://api.sleeper.app/v1/user/{u}/leagues/nfl/{st['league_season']}"):
    s = l.get("settings") or {}
    print(hashlib.sha256(l["league_id"].encode()).hexdigest()[:8], {k: s.get(k) for k in ("type", "trade_deadline", "disable_trades", "playoff_week_start", "last_scored_leg", "leg", "trade_review_days")}, "status", l.get("status"))
