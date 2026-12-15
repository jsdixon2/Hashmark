"""Clock for the Instagram poster (2026-12-06: GitHub's scheduler dropped or delayed most cron runs for hours).
One long job (ig-clock.yml) wakes every minute and starts each slot with workflow_dispatch at its exact ET time, then hands
over to the next clock run before GitHub's 6-hour job limit. Posts are idempotent (auto.sh exits when the slot key is
already in state), so a slot fired twice at a handover does nothing the second time.
Slot = (days, "HH:MM" ET, workflow file, inputs). days: Mon..Sun as 0..6.
"""
import json, os, time, datetime, urllib.request
from zoneinfo import ZoneInfo
ET = ZoneInfo("America/New_York"); REPO = os.environ.get("GITHUB_REPOSITORY", "jsdixon2/Hashmark"); TOK = os.environ.get("GH_TOKEN", "")
ALL = range(7); MON, TUE, WED, THU, FRI, SAT, SUN = range(7)
S = []
def add(days, times, wf, **inp):
    for d in ([days] if isinstance(days, int) else days):
        for t in times.split(): S.append((d, t, wf, inp))
A = "ig-auto.yml"; ST = "ig-story.yml"; SU = "ig-sunday.yml"
# daily feed post + one retry 25 min later
# owner 2026-12-13 redesign: one series post a day on the feed (Sun The Call, Mon We tested it, Tue Receipts, Wed Breakout watch
# + Throwback reel, Thu Start 'em, Fri Who's playing, Sat Devy); playoffs (Mon) and edges (Sat) post as STORIES now (make.js
# STORYK), matchups/research were folded into Start 'em / We tested it.
for d, t, k in [(SUN, "09:47", "proj"), (MON, "12:47", "playoffs"), (TUE, "11:47", "receipts"), (WED, "11:47", "breakout"),
                (SAT, "11:47", "edges")]:
    h, m = map(int, t.split(":")); r = f"{h + (m + 25) // 60:02d}:{(m + 25) % 60:02d}"
    add(d, f"{t} {r}", A, kind=k, test="0")
add(TUE, "19:00 19:25 19:50", A, kind="streamers", test="0"); add(MON, "17:47 18:12", A, kind="reportcard", test="0"); add(WED, "17:47 18:12", A, kind="spotlight", test="0"); add(SAT, "15:47 16:12", A, kind="devy", test="0")  # proof.js: first Monday only; add(WED, "08:30", A, kind="streamers", test="0")
# owner 2026-12-06: monthly twins (2nd Monday) and rookie re-draft (3rd Monday), weekly race reel (Tuesday), you ask we test
# (Monday, next unposted entry in asks.js), history story (Wednesday night), call-for-takes story (Thursday night),
# comments -> "Takes to test" issue (Monday morning). extra.js / asks.js gate themselves by date and state.
add(MON, "19:47 20:12", A, kind="monthly", test="0")   # make.js: days 8-14 twins, 15-21 redraft, 22-28 league (The league)
add(TUE, "13:47 14:12", A, kind="race", test="0"); add(MON, "15:47 16:12", A, kind="tested", test="0")   # follower takes first, else the next research topic
add(WED, "21:00 21:25", A, kind="histreel", test="0")   # owner 2026-12-07: history is a reel now (was a story)
add(MON, "10:00 10:25", A, kind="call", test="0")      # the one big call from Sunday's recaps (Reels tab only since 2026-12-13)
add(THU, "21:00 21:25", ST, kind="story-askprompt", test="0")   # call for takes (story)
add(MON, "08:40", A, kind="takes", test="0")
add(FRI, "20:47 21:12 21:37", A, kind="injuries", test="0"); add(SAT, "09:02", A, kind="injuries", test="0")   # not 09:17: news runs then and ig-auto keeps one pending run
# NFL picks (Thursday, before the night game) and results (Tuesday, graded on what was posted)
# owner 2026-12-11 (Windsor: image posts reached 1-8 accounts): NFL picks/results off the schedule to cut feed volume;
# both kinds still run by hand (dispatch ig-auto kind=picks / nflresults). Restore by uncommenting:
# add(THU, "15:00 15:25", A, kind="picks", test="0"); add(TUE, "15:00 15:25", A, kind="nflresults", test="0")
# weekly lineups: Thursday picks, Saturday check story (after the final injury report), Tuesday grade
add(THU, "17:00 17:25", A, kind="startem", test="0")
add(ALL, "11:30 17:15 18:00", A, kind="prime", test="0")
add(TUE, "20:15 20:40", A, kind="nameteam", test="0"); add(WED, "13:30 13:55", A, kind="onestat", test="0"); add(FRI, "12:30 12:55", A, kind="truth", test="0")   # fun2.js weekly
add(SAT, "10:30 10:55", A, kind="blind", test="0"); add(SUN, "21:00 21:25", A, kind="five", test="0")
add(TUE, "21:30 21:55", A, kind="fan", test="0"); add(WED, "19:30 19:55", A, kind="fan", test="0"); add(SAT, "21:00 21:25", A, kind="fan", test="0")   # fan slot: rotates fun2.js FMT   # primetime spotlight: next unposted night/Saturday game today (scripts/ig/prime.js)
add(THU, "18:47 19:12", A, kind="guess", test="0"); add(SAT, "13:47 14:12", A, kind="weird", test="0")   # owner 2026-12-14 fun series (scripts/ig/fun.js)   # top starts + defenses to attack + best lineup (lineup saved for Tuesday)
add(SAT, "10:30 10:55", ST, kind="story-lineup", test="0")
add(TUE, "09:30 09:55 10:20", A, kind="lgrade", test="0")
add(ALL, " ".join(f"{h:02d}:17" for h in range(7, 23)), A, kind="news", test="0")
# stories: am (Sun 10:15) and pm, each with retries; story.js picks am/pm by the ET time
add([MON, TUE, WED, THU, FRI, SAT], "12:30 12:55 13:20", ST, kind="story", test="0"); add(SUN, "10:15 10:40 11:05", ST, kind="story", test="0")
add(ALL, "19:30 19:55 20:20", ST, kind="story", test="0")
add([MON, TUE, WED, THU, FRI, SAT], "16:30 16:55", ST, kind="story-mid", test="0")   # owner 2026-12-06: more stories, no repeats (Sunday has its own slate)
# Sundays
add(SAT, "22:15 23:15", SU, kind="baseline", test="0")
add(SUN, "08:30 08:45 09:00 09:15", SU, kind="early", test="0")
add(SUN, "11:47 11:57 12:07 12:15", SU, kind="sunday", test="0")
add(SUN, "12:28 12:38 12:48", SU, kind="story-late", test="0")
add(SUN, "15:40 15:55 19:40 19:55", SU, kind="snap", test="0")
add(SUN, " ".join(f"{h:02d}:{m:02d}" for h in range(15, 24) for m in (5, 20, 35, 50)), SU, kind="recap", test="0")
add(MON, " ".join(f"{h:02d}:{m:02d}" for h in range(0, 2) for m in (5, 20, 35, 50)), SU, kind="recap", test="0")
# data the posts depend on
add([TUE, FRI], "08:05", "drift.yml")
# comment games (owner 2026-12-14): winners.js reads comments hourly, picks winners (issue to the owner, who replies himself);
# results go in a story the next morning
add(ALL, " ".join(f"{h:02d}:08" for h in range(24)), "ig-winners.yml")
add(ALL, "11:15 11:40", ST, kind="story-winners", test="0")
add([TUE, FRI], "09:40", "h2h.yml")  # head-to-head archive for the primetime spotlight (scripts/build_h2h.py)
add([TUE, FRI], "09:23", "injprof.yml")  # injury profiles for the player card (scripts/build_injprof.py)  # model drift alert (scripts/drift_check.py)
add(ALL, "10:05 18:05", "avail-audit.yml"); add(SUN, "12:40", "avail-audit.yml")   # app recommends only players expected to play (scripts/qa/avail_audit.js)
add([TUE], "11:13", "rostered.yml"); add([SAT], "07:13", "rostered.yml")
# injury feed (owner 2026-12-08: accurate injury news all week, fast on game days): every 30 min 7am-midnight, every 5 min
# around inactives (90 min before kickoff) for Sunday early/late/night, Monday and Thursday night; every 10 min Saturdays
F = "injury-feed.yml"
add(ALL, " ".join(f"{h:02d}:{m:02d}" for h in range(7, 24) for m in (3, 33)), F)
def win(days, h0, m0, h1, m1, step):
    t = h0 * 60 + m0; out = []
    while t <= h1 * 60 + m1:
        if t % 30 != 3: out.append(f"{t // 60:02d}:{t % 60:02d}")
        t += step
    add(days, " ".join(out), F)
win(SUN, 10, 58, 13, 13, 5); win(SUN, 14, 28, 16, 33, 5); win(SUN, 18, 43, 20, 28, 5)
win([MON, THU], 18, 43, 20, 28, 5); win(SAT, 11, 8, 20, 28, 10)

def dispatch(wf, inp):
    body = json.dumps({"ref": "main", "inputs": inp} if inp else {"ref": "main"}).encode()
    req = urllib.request.Request(f"https://api.github.com/repos/{REPO}/actions/workflows/{wf}/dispatches", data=body, method="POST",
                                 headers={"Authorization": f"Bearer {TOK}", "Accept": "application/vnd.github+json", "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r: return r.status
    except Exception as e: return str(e)

def due(now, window=6):
    """slots whose time is within the last `window` minutes (so a slot missed at a handover still fires)"""
    out = []
    for d, t, wf, inp in S:
        h, m = map(int, t.split(":")); at = now.replace(hour=h, minute=m, second=0, microsecond=0)
        at -= datetime.timedelta(days=(now.weekday() - d) % 7)
        if datetime.timedelta(0) <= now - at < datetime.timedelta(minutes=window): out.append((at.isoformat(), wf, inp))
    return out

if __name__ == "__main__":
    if os.environ.get("CLOCK_LIST"):
        for s in sorted(S, key=lambda x: (x[0], x[1])): print(s)
        raise SystemExit
    start = time.time(); limit = float(os.environ.get("CLOCK_HOURS", "5.75")) * 3600; fired = set()
    # don't re-fire what the previous clock already started in its last minutes
    first = True
    while time.time() - start < limit:
        now = datetime.datetime.now(ET)
        for key, wf, inp in due(now, 2 if first else 6):
            k = (key, wf, json.dumps(inp, sort_keys=True))
            if k in fired: continue
            fired.add(k); print(now.strftime("%a %H:%M:%S"), "dispatch", wf, inp, "->", dispatch(wf, inp), flush=True)
        first = False
        time.sleep(60 - time.time() % 60 + 2)
    print("handing over:", dispatch("ig-clock.yml", None), flush=True)
