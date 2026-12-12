"""x49 (owner 2026-12-12 "do injuries play a part in career-long production?"): careers after injuries, 2009-26 (x49 data).
Unit: player-season Y (2010-2023) of a QB-TE who was a regular the season before (Y-1: 6+ games, 6+ PPR PPG; that season
is the baseline, untouched by the injury). Severity in Y = worst absence that season: none / 1 game / 2-3 / 4-7 / 8+ or
season-ending; body groups for 4+ (knee-achilles-foot, soft tissue, upper body, concussion, ankle, other). Outcomes in
Y+1..Y+3: points per team game (0 if he didn't play), PPG when playing, share of games played, still playing (any game).
Expected = mean of players with NO absence in Y in the same position x age (Y) x Y-1 PPG band (3-pt bins) x Y-1 games band
cell (cells with 5+ controls). Effect = real - expected, CI by resampling players; halves 2010-15 / 2016-23."""
import pickle, statistics as st, collections, random, math, json, sys
E = [e for e in pickle.load(open("/tmp/x49_eps.pkl", "rb")) if e["kind"] not in ("res_R59", "res_R40", "res_A01", "res_I02", "res_R33", "illness") and e["body"] != "illness"]
P = pickle.load(open("/tmp/x49_pw.pkl", "rb")); PWT, info = P["PWT"], P["info"]
def sea(y, g):
    L = PWT.get((y, g))
    if not L: return dict(tg=17, gp=0, ppg=None, ptg=0.0)
    pl = [x for x in L if x[1]]
    return dict(tg=len(L), gp=len(pl), ppg=st.mean(x[2] for x in pl) if pl else None, ptg=sum(x[2] for x in L) / max(1, len(L)))
def age(g, y):
    b = (info.get(g) or {}).get("birth") or ""
    try: return y - int(b[:4]) - (1 if int(b[5:7]) >= 9 else 0)
    except Exception: return None
byg = collections.defaultdict(list)
for e in E: byg[e["g"]].append(e)
SOFT = {"hamstring", "calf", "groin", "quad"}; LOW = {"knee", "achilles", "foot"}; UP = {"shoulder", "hand", "back"}
players = {g for (y, g) in PWT}
rows = []
for g in players:
    pos = (info.get(g) or {}).get("pos")
    if pos not in ("QB", "RB", "WR", "TE"): continue
    for y in range(2010, 2024):
        b = sea(y - 1, g)
        if b["gp"] < 6 or (b["ppg"] or 0) < 6: continue
        a = age(g, y)
        if a is None: continue
        ey = [e for e in byg[g] if e["y"] == y]
        worst = max(ey, key=lambda e: e["miss"] + (99 if not e["returned"] else 0)) if ey else None
        sev = "none" if not worst else "1 game" if worst["miss"] == 1 and worst["returned"] else "2-3" if worst["miss"] <= 3 and worst["returned"] else "4-7" if worst["miss"] <= 7 and worst["returned"] else "8+ / season-ending"
        body = None
        if worst and sev in ("4-7", "8+ / season-ending"):
            bb = worst["body"]
            body = "knee/achilles/foot" if bb in LOW else "soft tissue" if bb in SOFT else "upper body" if bb in UP else "concussion" if bb == "concussion" else "ankle" if bb == "ankle" else "other/unknown"
        prior_major = sum(1 for e in byg[g] if e["y"] < y and (e["miss"] >= 8 or not e["returned"]))
        prior_conc = sum(1 for e in byg[g] if e["y"] <= y and e["body"] == "concussion")
        out = {k: sea(y + k, g) for k in (1, 2, 3)}
        rows.append(dict(g=g, y=y, pos=pos, age=a, ppg0=b["ppg"], gp0=b["gp"], sev=sev, body=body, pm=prior_major, conc=prior_conc, out=out,
                         ycap=2026 - y))
print("player-seasons", len(rows), collections.Counter(r["sev"] for r in rows))
def cell(r): return (r["pos"], r["age"], int(r["ppg0"] // 3), 0 if r["gp0"] < 12 else 1)
ctrl = collections.defaultdict(list)
for r in rows:
    if r["sev"] == "none": ctrl[cell(r)].append(r)
def oc(r, k, m):
    o = r["out"][k]
    if m == "ptg": return o["ptg"]
    if m == "avail": return o["gp"] / max(1, o["tg"])
    if m == "alive": return 1.0 if o["gp"] > 0 else 0.0
    if m == "ppg": return o["ppg"]
random.seed(21)
def eff(X, k, m, rel=False):
    d = []
    for r in X:
        if k > r["ycap"]: continue
        cs = [c for c in ctrl.get(cell(r), []) if c is not r]
        if len(cs) < 5: continue
        v = oc(r, k, m)
        if v is None: continue
        cv = [oc(c, k, m) for c in cs]; cv = [x for x in cv if x is not None]
        if not cv: continue
        e = st.mean(cv)
        d.append((v - e) / e if rel and e else v - e)
    if len(d) < 8: return None
    bs = sorted(st.mean(random.choices(d, k=len(d))) for _ in range(600)); return (st.mean(d), bs[15], bs[584], len(d))
def fmt(t, pct=False):
    if not t: return "   n/a          "
    m, a, b, n = t
    return (f"{m*100:+5.0f}% [{a*100:+.0f},{b*100:+.0f}]" if pct else f"{m:+5.2f} [{a:+.2f},{b:+.2f}]") + f" n{n}"
R = {}
def table(title, groups, halves=True):
    print("=" * 8, title)
    for nm, f in groups:
        X = [r for r in rows if f(r)]
        line = [f"{nm:28s}"]
        for k in (1, 2, 3):
            line.append(f"Y+{k}: pts/team game {fmt(eff(X, k, 'ptg'))} | PPG when playing {fmt(eff(X, k, 'ppg', True), True)} | games {fmt(eff(X, k, 'avail', False))} | still playing {fmt(eff(X, k, 'alive'))}")
        print(line[0]); [print("    ", s) for s in line[1:]]
        if halves:
            for hn, h in (("2010-15", lambda r: r["y"] <= 2015), ("2016-23", lambda r: r["y"] >= 2016)):
                Z = [r for r in X if h(r)]
                print(f"       {hn}: Y+1 pts/team game {fmt(eff(Z, 1, 'ptg'))}  Y+2 {fmt(eff(Z, 2, 'ptg'))}  Y+1 PPG {fmt(eff(Z, 1, 'ppg', True), True)}")
SEV = ["1 game", "2-3", "4-7", "8+ / season-ending"]
table("severity ladder (all positions)", [(s, lambda r, s=s: r["sev"] == s) for s in SEV])
for pos in ("QB", "RB", "WR", "TE"):
    table(f"{pos}: by severity", [(s, lambda r, s=s, p=pos: r["sev"] == s and r["pos"] == p) for s in ("2-3", "4-7", "8+ / season-ending")], halves=False)
table("major (4+ games) by body part", [(b, lambda r, b=b: r["body"] == b) for b in ("knee/achilles/foot", "soft tissue", "upper body", "concussion", "ankle", "other/unknown")])
table("8+ / season-ending by age", [(f"age {lo}-{hi}", lambda r, lo=lo, hi=hi: r["sev"] == "8+ / season-ending" and lo <= r["age"] <= hi) for lo, hi in ((20, 25), (26, 28), (29, 40))])
table("8+ / season-ending RB by age", [(f"RB age {lo}-{hi}", lambda r, lo=lo, hi=hi: r["pos"] == "RB" and r["sev"] == "8+ / season-ending" and lo <= r["age"] <= hi) for lo, hi in ((20, 25), (26, 40))], halves=False)
table("history", [("second major (1+ earlier)", lambda r: r["sev"] == "8+ / season-ending" and r["pm"] >= 1), ("first major", lambda r: r["sev"] == "8+ / season-ending" and r["pm"] == 0),
                  ("2+ earlier majors, healthy now", lambda r: r["sev"] == "none" and r["pm"] >= 2), ("2+ concussions so far", lambda r: r["conc"] >= 2), ("3+ concussions so far", lambda r: r["conc"] >= 3)])
pickle.dump(rows, open("/tmp/x49_rows.pkl", "wb"))
