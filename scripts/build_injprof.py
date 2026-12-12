#!/usr/bin/env python3
"""Injury profiles for the player card (v220, owner "go" 2026-12-12; tests in backtest/x49_*.py).

Writes data/injprof.json:
  p:     {sleeper_id: [[season, team games, games played, [[body, games missed, on reserve 0/1, status], ...]
         status 1 back, 0 season-ending (missed his last 3+ team games), 2 still out (this season), 3 sat the
         last game(s) of a season (not season-ending)], ...]}
         for QB/RB/WR/TE who played in the last two seasons; seasons 2009+ (official injury reports start 2009).
  out:   recovery after an Out/Doubtful tag by body part (back next game, within 3 games, season over, n), 2009-now.
  eff:   tested career effects (x49 method: next 3 seasons vs healthy players of the same position, age, prior PPG and
         prior games; points per team game, missed games count 0) with 95% intervals; the app shows only those whose
         interval excludes 0 (or explicit "no lasting drop" groups).
Sources (public nflverse + DynastyProcess ids): weekly rosters (status RES = reserve), injury reports, weekly stats,
snap counts, nfldata games.csv. An absence = a regular (2+ of his last 3 team games, 35%+ snaps or 8+ PPR; 6+ PPR when
no snap data) missing team games while on reserve or listed Out/Doubtful. Public data about public figures only.
Run: python3 scripts/build_injprof.py [cache_dir]   (default /tmp/hm_dl; downloads what is missing)
"""
import csv, io, json, os, sys, time, statistics as st, collections, random, re, urllib.request

NV = "https://github.com/nflverse/nflverse-data/releases/download/"
GAMES = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
DP_IDS = "https://raw.githubusercontent.com/dynastyprocess/data/master/files/db_playerids.csv"
DL = sys.argv[1] if len(sys.argv) > 1 else "/tmp/hm_dl"
POS = {"QB", "RB", "WR", "TE"}
os.makedirs(DL, exist_ok=True)


def fetch(url, name, max_age_days=None):
    f = os.path.join(DL, name)
    if os.path.exists(f) and os.path.getsize(f) > 1000 and (max_age_days is None or time.time() - os.path.getmtime(f) < max_age_days * 86400):
        return f
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "hashmark-injprof"}), timeout=120) as r:
                b = r.read()
            open(f, "wb").write(b); return f
        except Exception as e:
            if k == 2:
                print("  skip", url, e); return None
            time.sleep(3)


def rd(f):
    return list(csv.DictReader(open(f, encoding="utf-8"))) if f else []


def season_now():
    t = time.gmtime(); return t.tm_year if t.tm_mon >= 8 else t.tm_year - 1


def bodyn(s):
    s = (s or "").lower()
    for k, rx in (("concussion", "concuss|head"), ("achilles", "achilles"), ("hamstring", "hamstring"),
                  ("knee", r"knee|mcl|\bacl\b|meniscus|patella"), ("ankle", "ankle"), ("foot", "foot|toe|heel|lisfranc|plantar"),
                  ("calf", "calf|shin|leg"), ("groin", "groin|hip|abdomen|oblique|core|adductor"), ("quad", "quad|thigh"),
                  ("shoulder", "shoulder|collarbone|clavicle|pectoral|chest|rib|arm|bicep|tricep|elbow"),
                  ("hand", "hand|wrist|finger|thumb"), ("back", "back|neck|spine"), ("illness", "illness|not injury|personal|coach")):
        if re.search(rx, s): return k
    return "other" if s else None


FIX = {"LA": "LA", "LAR": "LA", "STL": "LA", "SD": "LAC", "OAK": "LV"}
ft = lambda t: FIX.get(t, t)


def main():
    cur = season_now(); yrs = list(range(2009, cur + 1))
    recent = lambda y: 1 if y >= cur - 1 else None   # refresh the last two seasons' files daily
    g2s = {}
    for r in rd(fetch(DP_IDS, "ids.csv", 7)):
        s = str(r.get("sleeper_id") or "").split(".")[0]
        if r.get("gsis_id") not in ("", "NA", None) and s not in ("", "NA"): g2s[r["gsis_id"]] = s
    p2g = {r["pfr_id"]: r["gsis_id"] for r in rd(fetch(NV + "players/players.csv", "players.csv", 7)) if r.get("pfr_id") and r.get("gsis_id")}
    tgames = collections.defaultdict(list)
    for r in rd(fetch(GAMES, "games.csv", 1)):
        if r["game_type"] != "REG" or not r.get("home_score"): continue
        y, w = int(r["season"]), int(r["week"])
        for t in (r["home_team"], r["away_team"]): tgames[(y, ft(t))].append(w)
    rost, inj, snap, pw, info = {}, {}, {}, {}, {}
    for y in yrs:
        for r in rd(fetch(NV + f"weekly_rosters/roster_weekly_{y}.csv", f"rw_{y}.csv", recent(y))):
            if r.get("game_type") != "REG" or r.get("position") not in POS or not r.get("gsis_id"): continue
            rost[(y, int(r["week"]), r["gsis_id"])] = (r["status"], r.get("status_description_abbr", ""), ft(r["team"]))
            info[r["gsis_id"]] = dict(pos=r["position"], birth=r.get("birth_date") or "")
        for r in rd(fetch(NV + f"injuries/injuries_{y}.csv", f"inj_{y}.csv", recent(y))):
            if r.get("game_type", "REG") != "REG" or not r.get("gsis_id"): continue
            raw = r.get("report_primary_injury") or r.get("practice_primary_injury") or ""
            inj[(y, int(r["week"]), r["gsis_id"])] = (r.get("report_status") or "", bodyn(raw))
        for r in rd(fetch(NV + f"snap_counts/snap_counts_{y}.csv", f"snap_{y}.csv", recent(y)) if y >= 2012 else None):
            if r.get("game_type") != "REG": continue
            g = r.get("gsis_id") or p2g.get(r.get("pfr_player_id"))
            if g:
                try: snap[(y, int(r["week"]), g)] = float(r.get("offense_pct") or 0)
                except ValueError: pass
        for r in rd(fetch(NV + f"stats_player/stats_player_week_{y}.csv", f"pw_{y}.csv", recent(y))):
            if r.get("season_type") != "REG" or r.get("position") not in POS: continue
            pw[(y, int(r["week"]), r["player_id"])] = (float(r.get("fantasy_points_ppr") or 0), ft(r["team"]))
            info.setdefault(r["player_id"], dict(pos=r["position"], birth=""))
        print("season", y, "rosters", len(rost), "reports", len(inj), "stats", len(pw), flush=True)
    seen = collections.defaultdict(set)
    for (y, w, g) in list(pw) + [k for k, v in rost.items() if v[0] in ("ACT", "RES", "INA")]: seen[(y, g)].add(w)
    PWT, eps = {}, []
    for (y, g), _ in seen.items():
        line = []
        for w in range(1, 19):
            t = (pw.get((y, w, g)) or (None, None))[1] or (rost.get((y, w, g)) or (None, None, None))[2] or (line[-1][7] if line else None)
            if not t or w not in tgames.get((y, t), []): continue
            s = pw.get((y, w, g)); sn = snap.get((y, w, g)); ro = rost.get((y, w, g)) or ("", "", t); ij = inj.get((y, w, g)) or ("", None)
            played = bool(s) or (sn or 0) > 0
            line.append((w, played, s[0] if s else 0.0, sn, ro[0], ij[0], ij[1], t))
        PWT[(y, g)] = line
    def prevreg(y, g):
        L = PWT.get((y - 1, g)) or []
        pl = [x for x in L if x[1]]
        return len(pl) >= 6 and st.mean(x[2] for x in pl) >= 6
    for (y, g), line in PWT.items():
        i = 0
        while i < len(line):
            L = line[i]
            if L[1] or not (L[4] == "RES" or L[5] in ("Out", "Doubtful")): i += 1; continue
            i0 = i                                  # a Questionable week he sat out right before counts as part of it
            while i0 > 0 and not line[i0 - 1][1] and line[i0 - 1][5] == "Questionable": i0 -= 1
            last3 = line[max(0, i0 - 3):i0]
            reg = sum(1 for x in last3 if x[1]) >= 2 and any((x[3] or 0) >= .35 or x[2] >= (6 if x[3] is None else 8) for x in last3 if x[1])
            # early in a season (or hurt in week 1) a regular from last season counts too (Rodgers 2023, McCaffrey 2024)
            if not reg and i0 <= 2 and (all(x[1] for x in line[:i0]) or not any(x[1] for x in line[:i0])) and prevreg(y, g): reg = True
            j = i
            while j < len(line) and not line[j][1]: j += 1
            if reg:
                miss = line[i0:j]
                # body: the latest report from the start week back 3 weeks, then during the absence; "illness" only
                # counts (and drops the absence) when it is the report at the start
                win = [x[6] for x in reversed(line[max(0, i0 - 3):i + 1]) if x[6]] + [x[6] for x in miss if x[6]]
                start_ill = (line[i0][6] == "illness")
                body = next((b for b in win if b != "illness"), None)
                if not (start_ill and body is None):
                    ret = j < len(line)
                    # 1 back, 0 season-ending (missed his last 3+ team games), 2 still out (this season),
                    # 3 sat the last game(s) of a season (rest / short absence, not season-ending)
                    stt = 1 if ret else 2 if y == cur else 0 if len(miss) >= 3 else 3
                    eps.append(dict(y=y, g=g, w0=miss[0][0], miss=len(miss), returned=ret, stt=stt, ir=any(x[4] == "RES" for x in miss),
                                    body=body, wk_left=len(line) - i, pos=info.get(g, {}).get("pos")))
            i = j
    print("absences", len(eps))
    # ---- per-player history (players who played in the last two seasons)
    active = {g for (y, g), L in PWT.items() if y >= cur - 1 and any(x[1] for x in L)}
    byg = collections.defaultdict(list)
    for e in eps: byg[e["g"]].append(e)
    P = {}
    for g in active:
        s = g2s.get(g)
        if not s or info.get(g, {}).get("pos") not in POS: continue
        rows = []
        for (y, gg), L in sorted(((k, v) for k, v in PWT.items() if k[1] == g), key=lambda t: t[0][0]):
            if not L: continue
            ab = [[e["body"] or "unknown", e["miss"], 1 if e["ir"] else 0, e["stt"]] for e in byg[g] if e["y"] == y]
            rows.append([y, len(L), sum(1 for x in L if x[1]), ab])
        if any(r[2] for r in rows): P[s] = rows
    # ---- recovery after an Out/Doubtful tag, by body part
    OUT = {}
    X0 = [e for e in eps if not e["ir"] and e["body"] and e["wk_left"] >= 6 and e["stt"] != 2]
    for b in sorted({e["body"] for e in X0}):
        X = [e for e in X0 if e["body"] == b]
        if len(X) < 20: continue
        OUT[b] = dict(n=len(X), next=round(sum(e["returned"] and e["miss"] == 1 for e in X) / len(X), 3),
                      in3=round(sum(e["returned"] and e["miss"] <= 3 for e in X) / len(X), 3), over=round(sum(e["stt"] == 0 for e in X) / len(X), 3))
    # ---- career effects (x49 method)
    def sea(y, g):
        L = PWT.get((y, g))
        if not L: return dict(tg=17, gp=0, ppg=None, ptg=0.0)
        pl = [x for x in L if x[1]]
        return dict(tg=len(L), gp=len(pl), ppg=st.mean(x[2] for x in pl) if pl else None, ptg=sum(x[2] for x in L) / len(L))
    def age(g, y):
        b = info.get(g, {}).get("birth") or ""
        try: return y - int(b[:4]) - (1 if int(b[5:7]) >= 9 else 0)
        except Exception: return None
    SOFT = {"hamstring", "calf", "groin", "quad"}; LOW = {"knee", "achilles", "foot"}; UP = {"shoulder", "hand", "back"}
    R = []
    for (y, g) in list(PWT):
        if y < 2010 or y > cur - 1: continue
        pos = info.get(g, {}).get("pos")
        if pos not in POS: continue
        b = sea(y - 1, g)
        if b["gp"] < 6 or (b["ppg"] or 0) < 6: continue
        a = age(g, y)
        if a is None: continue
        ey = [e for e in byg[g] if e["y"] == y]
        w = max(ey, key=lambda e: e["miss"] + (99 if e["stt"] == 0 else 0)) if ey else None
        sev = "none" if not w else "s8" if (w["miss"] >= 8 or w["stt"] == 0) else "s4" if w["miss"] >= 4 else "s1"
        grp = None
        if w and sev in ("s4", "s8"):
            bb = w["body"]; grp = "low" if bb in LOW else "soft" if bb in SOFT else "upper" if bb in UP else "conc" if bb == "concussion" else "ankle" if bb == "ankle" else "other"
        pm = sum(1 for e in byg[g] if e["y"] < y and (e["miss"] >= 8 or e["stt"] == 0))
        R.append(dict(y=y, pos=pos, age=a, ppg0=b["ppg"], gp0=b["gp"], sev=sev, grp=grp, pm=pm, out={k: sea(y + k, g) for k in (1, 2, 3)}, cap=cur - y))
    cell = lambda r: (r["pos"], r["age"], int(r["ppg0"] // 3), 0 if r["gp0"] < 12 else 1)
    ctrl = collections.defaultdict(list)
    for r in R:
        if r["sev"] == "none": ctrl[cell(r)].append(r)
    random.seed(21)
    def eff(f, k):
        d = []
        for r in R:
            if not f(r) or k > r["cap"] - (1 if k == r["cap"] else 0): continue
            cs = ctrl.get(cell(r), [])
            if len(cs) < 5: continue
            d.append(r["out"][k]["ptg"] - st.mean(c["out"][k]["ptg"] for c in cs))
        if len(d) < 15: return None
        bs = sorted(st.mean(random.choices(d, k=len(d))) for _ in range(1000))
        return [round(st.mean(d), 2), round(bs[25], 2), round(bs[974], 2), len(d)]
    G = {"s4": lambda r: r["sev"] == "s4", "s8": lambda r: r["sev"] == "s8"}
    for p in POS: G["s8_" + p] = (lambda p: lambda r: r["sev"] == "s8" and r["pos"] == p)(p)
    for b in ("low", "soft", "upper", "conc", "ankle"): G["b_" + b] = (lambda b: lambda r: r["grp"] == b)(b)
    G["s8_age2628"] = lambda r: r["sev"] == "s8" and 26 <= r["age"] <= 28
    G["s8_age25"] = lambda r: r["sev"] == "s8" and r["age"] <= 25
    G["s8_second"] = lambda r: r["sev"] == "s8" and r["pm"] >= 1
    G["s1"] = lambda r: r["sev"] == "s1"
    EFF = {k: [eff(f, 1), eff(f, 2), eff(f, 3)] for k, f in G.items()}
    for k, v in EFF.items(): print(" ", k, v)
    out = dict(built=time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()), season=cur, since=2009, out=OUT, eff=EFF, n_eff=len(R), p=P)
    json.dump(out, open("data/injprof.json", "w"), separators=(",", ":"))
    print("players", len(P), "bytes", os.path.getsize("data/injprof.json"))


if __name__ == "__main__":
    main()
