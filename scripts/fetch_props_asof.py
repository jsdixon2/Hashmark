#!/usr/bin/env python3
"""x32b: player props as they stood EARLIER in the week (test: are early-week lines, what the live app has, as good as
closing lines?). Same OddsPapi history as fetch_props_hist.py, but each price is the last one posted before a cutoff:
  ASOF=tue  Tuesday 11 pm ET of the game's week (the live app pulls props Monday night / Tuesday)
  ASOF=sat  24 hours before kickoff
Writes bt/props_asof_<tag>.json.gz (same format as bt/props_hist.json.gz). Usage: ASOF=tue python3 scripts/fetch_props_asof.py"""
import os, sys
from datetime import datetime, timedelta, timezone
sys.path.insert(0, os.path.dirname(__file__))
import fetch_props_hist as F
TAG = os.environ.get("ASOF", "tue")
F.OUT = f"bt/props_asof_{TAG}.json.gz"
orig = F.closing
def cutoff(start):
    k = datetime.fromisoformat(start.replace("Z", "+00:00"))
    if TAG == "sat": c = k - timedelta(hours=24)
    else:
        et = k - timedelta(hours=5); tue = (et - timedelta(days=(et.weekday() - 1) % 7)).replace(hour=23, minute=0, second=0, microsecond=0)
        c = tue + timedelta(hours=5)
        if c >= k: c = k - timedelta(hours=1)
    return c.strftime("%Y-%m-%dT%H:%M:%S.000Z")
F.closing = lambda rows, start: orig(rows, min(start, cutoff(start)))
if __name__ == "__main__": F.main()
