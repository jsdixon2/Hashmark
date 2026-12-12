"""x49 data (career tests, 2009-26; derived from x39_data.py). Same episodes, longer history: injury reports 2009+,
weekly rosters (RES codes detailed from 2016; earlier just RES), stats; snaps only 2016+.
Original x39 notes:
x39 data (owner 2026-12-12: IR / injury tests). Builds injury absence episodes for QB/RB/WR/TE 2016-26 from nflverse:
weekly rosters (status: RES R01 IR, R48 IR designated to return, R04 PUP, R05 NFI ...), official injury reports (body part,
status, practice), snap counts (offense_pct) and weekly stats (PPR). An episode = a regular (played 2+ of his last 3 team
games, 35%+ snaps or 8+ PPR in one) missing team games while hurt (roster RES or report Out/Doubtful, no snaps). Kept per
episode: kind (ir / ir_return / pup / nfi / out), body part (last report within 3 weeks before, else during/after),
team games missed, returned that season, pre-injury PPG/snaps (up to 6 games before the injury game), the injury game,
return games 1-4 (snaps, PPR, Sleeper projection 2018+), next season games/PPG, and earlier episodes (history).
Writes /tmp/x39_eps.pkl and /tmp/x39_pw.pkl (player-week table used by the tests)."""
import csv, gzip, json, collections, pickle, re, os, statistics as st
DL = "/tmp/hm_dl"; NV = "bt/nfl"; YRS = range(2009, 2027)
POS = {"QB", "RB", "WR", "TE"}
def bodyn(s):
    s = (s or "").lower()
    for k, rx in (("concussion", "concuss|head"), ("acl", r"\bacl\b"), ("achilles", "achilles"), ("hamstring", "hamstring"),
                  ("knee", "knee|mcl|meniscus|patella"), ("ankle", "ankle"), ("foot", "foot|toe|heel|lisfranc|plantar"),
                  ("calf", "calf|shin|leg"), ("groin", "groin|hip|abdomen|oblique|core|adductor"), ("quad", "quad|thigh"),
                  ("shoulder", "shoulder|collarbone|clavicle|pectoral|chest|ribs?$|rib|arm|bicep|tricep|elbow"),
                  ("hand", "hand|wrist|finger|thumb"), ("back", "back|neck|spine"), ("illness", "illness|not injury|personal|coach")):
        if re.search(rx, s): return k
    return "other" if s else None
# ids
g2s = {}
for r in csv.DictReader(open("backtest/dl/ids.csv" if os.path.exists("backtest/dl/ids.csv") else f"{DL}/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if r.get("gsis_id") not in ("", "NA", None) and s not in ("", "NA"): g2s[r["gsis_id"]] = s
SP = json.load(gzip.open("bt/sleeper_proj.json.gz", "rt"))["w"]
if os.path.exists("bt/sleeper_proj_old.json.gz"): SP.update(json.load(gzip.open("bt/sleeper_proj_old.json.gz", "rt"))["w"])
# team schedule: team games per season (week list) + kickoff order
tgames = collections.defaultdict(list)
for r in csv.DictReader(open(f"{DL}/games.csv", encoding="utf-8")):
    if r["game_type"] != "REG": continue
    y, w = int(r["season"]), int(r["week"])
    if not r.get("home_score"): continue   # unplayed
    for t in (r["home_team"], r["away_team"]): tgames[(y, t)].append(w)
FIXT = {"LA": "LA", "LAR": "LA", "STL": "LA", "SD": "LAC", "OAK": "LV"}
ft = lambda t: FIXT.get(t, t)
for k in tgames: tgames[k].sort()
rost = {}; info = {}
for y in YRS:
    f = f"{DL}/rw_{y}.csv"
    if not os.path.exists(f): continue
    for r in csv.DictReader(open(f, encoding="utf-8")):
        if r["game_type"] != "REG" or r["position"] not in POS: continue
        g = r["gsis_id"]
        if not g: continue
        rost[(y, int(r["week"]), g)] = (r["status"], r["status_description_abbr"], ft(r["team"]))
        info[g] = dict(name=r["full_name"], pos=r["position"], birth=r["birth_date"], rookie=r.get("rookie_year"))
inj = {}
for y in YRS:
    f = f"{NV}/injuries/{y}.csv.gz"
    src = gzip.open(f, "rt") if os.path.exists(f) else (open(f"{DL}/inj_{y}.csv", encoding="utf-8") if os.path.exists(f"{DL}/inj_{y}.csv") else None)
    if not src: continue
    for r in csv.DictReader(src):
        if r.get("game_type", "REG") != "REG": continue
        inj[(y, int(r["week"]), r["gsis_id"])] = (r["report_status"], bodyn(r["report_primary_injury"] or r["practice_primary_injury"]), r["practice_status"], r["report_primary_injury"] or r["practice_primary_injury"])
snap = {}
for y in YRS:
    f = f"{NV}/snaps/{y}.csv.gz"
    if not os.path.exists(f): continue
    pfr = {}
    for r in csv.DictReader(gzip.open(f, "rt")):
        if r["game_type"] != "REG": continue
        snap[(y, int(r["week"]), r["pfr_player_id"])] = float(r["offense_pct"] or 0)
# pfr -> gsis via players.csv
p2g = {}
for r in csv.DictReader(gzip.open(f"{NV}/players.csv.gz", "rt")):
    if r.get("pfr_id") and r.get("gsis_id"): p2g[r["pfr_id"]] = r["gsis_id"]
snapg = {(y, w, p2g[p]): v for (y, w, p), v in snap.items() if p in p2g}
pw = {}
for y in YRS:
    f = f"{DL}/pw_{y}.csv"
    if not os.path.exists(f): continue
    for r in csv.DictReader(open(f, encoding="utf-8")):
        if r.get("season_type") != "REG" or r.get("position") not in POS: continue
        g = r["player_id"]; w = int(r["week"])
        pw[(y, w, g)] = dict(ppr=float(r.get("fantasy_points_ppr") or 0), team=ft(r["team"]), car=float(r.get("carries") or 0),
                            tgt=float(r.get("targets") or 0), att=float(r.get("attempts") or 0))
        if g not in info: info[g] = dict(name=r.get("player_display_name") or r.get("player_name"), pos=r["position"], birth="", rookie="")
print("rost", len(rost), "inj", len(inj), "snaps", len(snapg), "pw", len(pw))
# per player-season timeline over the TEAM's games
players = collections.defaultdict(set)
for (y, w, g) in list(pw) + [k for k in rost if rost[k][0] in ("ACT", "RES", "INA")]: players[(y, g)].add(w)
eps = []; PWT = {}
for (y, g), ws in players.items():
    # team per week: from stats, else roster
    teamw = {}
    for w in range(1, 19):
        t = (pw.get((y, w, g)) or {}).get("team") or (rost.get((y, w, g)) or (None, None, None))[2]
        if t: teamw[w] = t
    if not teamw: continue
    line = []   # (w, played, ppr, snaps, status, abbr, rep, body, prac, team)
    for w in range(1, 19):
        t = teamw.get(w) or (line[-1][9] if line else None)
        if not t or w not in tgames.get((y, t), []): continue
        s = pw.get((y, w, g)); sn = snapg.get((y, w, g)); ro = rost.get((y, w, g)) or ("", "", t); ij = inj.get((y, w, g)) or ("", None, "", "")
        played = bool(s) or (sn or 0) > 0
        line.append((w, played, s["ppr"] if s else 0.0, sn, ro[0], ro[1], ij[0], ij[1], ij[2], t, ij[3]))
    PWT[(y, g)] = line
    i = 0
    while i < len(line):
        L = line[i]
        hurt = (not L[1]) and (L[4] == "RES" or L[6] in ("Out", "Doubtful"))
        if not hurt: i += 1; continue
        prev = [x for x in line[:i] if x[1]]
        last3 = line[max(0, i - 3):i]
        reg = sum(1 for x in last3 if x[1]) >= 2 and any((x[3] or 0) >= .35 or x[2] >= (6 if x[3] is None else 8) for x in last3 if x[1])
        j = i
        while j < len(line) and not line[j][1]: j += 1
        if not reg: i = j; continue
        miss = line[i:j]; ab = [x[5] for x in miss if x[4] == "RES"]
        kind = "out"
        if ab:
            a = collections.Counter(ab).most_common(1)[0][0]
            kind = {"R01": "ir", "R48": "ir_return", "R04": "pup", "R05": "nfi", "R27": "ir", "A01": "res", "I01": "res"}.get(a, "res_" + a)
            if "R48" in ab: kind = "ir_return"
        if any(x[10] and bodyn(x[10]) == "illness" for x in miss) and kind == "out": kind = "illness"
        # body part: reports in the window [i-3, j+2]
        bp = [x[7] for x in line[max(0, i - 3):min(len(line), j + 3)] if x[7]]
        raw = [x[10] for x in line[max(0, i - 3):min(len(line), j + 3)] if x[10]]
        body = collections.Counter(bp).most_common(1)[0][0] if bp else None
        inj_game = line[i - 1] if i >= 1 and line[i - 1][1] else None
        base = prev[:-1][-6:] if inj_game and len(prev) >= 3 else prev[-6:]
        ret = line[j:j + 4]
        rr = []
        for x in ret:
            if not x[1]: break
            s = g2s.get(g); pr = (SP.get(f"{y}-{x[0]}") or {}).get(s, {}) if s else {}
            rr.append(dict(w=x[0], ppr=x[2], snap=x[3], sl=pr.get("pts_ppr"), rep=x[6], prac=x[8]))
        eps.append(dict(y=y, g=g, sid=g2s.get(g), name=info[g]["name"], pos=info[g]["pos"], birth=info[g].get("birth"), rookie=info[g].get("rookie"),
                        w0=miss[0][0], miss=len(miss), returned=j < len(line), kind=kind, body=body, raw=raw[:3], wk_left=len(line) - i,
                        pre_ppg=st.mean(x[2] for x in base) if base else None, pre_snap=st.mean(x[3] for x in base if x[3] is not None) if any(x[3] is not None for x in base) else None,
                        pre_n=len(base), inj_game=dict(ppr=inj_game[2], snap=inj_game[3]) if inj_game else None, ret=rr,
                        first_status=miss[0][4], first_rep=miss[0][6]))
        i = j
print("episodes", len(eps), collections.Counter(e["kind"] for e in eps).most_common())
print(collections.Counter(e["body"] for e in eps).most_common())
pickle.dump(eps, open("/tmp/x49_eps.pkl", "wb")); pickle.dump(dict(PWT=PWT, info=info), open("/tmp/x49_pw.pkl", "wb"))
