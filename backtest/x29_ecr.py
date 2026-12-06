"""x29 (owner 2026-12-06 "run it all"): does Hashmark's weekly projection ORDER beat FantasyPros' expert consensus ranks
(weekly PPR ECR, DynastyProcess mirror in bt/nfl/ecr, Friday snapshots) and Sleeper's projection order?
Population: QB/RB/WR/TE ranked inside the experts' top QB 24 / RB 48 / WR 60 / TE 24 that week, who played, with a
Sleeper projection. Scoring: full PPR (the ECR type "wp"). For each position-week: Spearman rank correlation of each
source's order with real points, and pairwise accuracy (of every pair of players, the share each source ordered right).
2026 is held out from every Hashmark fit; 2025 is inside the shipped weights' fit (2021-25), so read 2025 with that in mind.
Usage: python3 backtest/x29_ecr.py
"""
import csv, gzip, io, json, sys, collections, datetime, statistics as st, random
sys.path.insert(0, "scripts")
import proj_panel
TOP = {"QB": 24, "RB": 48, "WR": 60, "TE": 24}
fp2s = {}
for r in csv.DictReader(open(proj_panel._get("ids.csv", proj_panel.IDS), encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]; f = str(r.get("fantasypros_id") or "").split(".")[0]
    if s not in ("", "NA") and f not in ("", "NA"): fp2s[f] = s
# week start dates (first kickoff) per season
kick = collections.defaultdict(lambda: "9999")
for r in csv.DictReader(gzip.open("bt/nfl/schedules.csv.gz", "rt")):
    if r["game_type"] == "REG": k = (int(r["season"]), int(r["week"])); kick[k] = min(kick[k], r["gameday"])
def week_of(y, d):
    """the week a Friday snapshot is for: the week whose Sunday is the next one after d (Thursday game already played)"""
    best = None
    for (yy, w), g in kick.items():
        if yy != y: continue
        sun = (datetime.date.fromisoformat(g) + datetime.timedelta(days=(6 - datetime.date.fromisoformat(g).weekday()) % 7)).isoformat()
        if sun > d and (best is None or sun < best[0]): best = (sun, w)
    return best and best[1]
ECR = {}
for y in (2025, 2026):
    for m in range(9, 13):
        try: rr = csv.DictReader(io.TextIOWrapper(gzip.open(f"bt/nfl/ecr/{y}-{m:02d}.csv.gz"), encoding="utf-8"))
        except FileNotFoundError: continue
        for r in rr:
            if r["ecr_type"] != "wp" or r["pos"] not in TOP: continue
            w = week_of(y, r["scrape_date"]); s = fp2s.get(r["id"])
            if w and s: ECR[(y, w, s)] = float(r["ecr"])
print("ECR rows", len(ECR), "weeks", sorted({(y, w) for y, w, _ in ECR}))
rows = proj_panel.build(seasons=(2025, 2026), scoring="ppr")
G = collections.defaultdict(list)
for r in rows:
    e = ECR.get((r["s"], r["w"], r["pid"]))
    if e is None or e > TOP[r["pos"]]: continue
    G[(r["s"], r["w"], r["pos"])].append((r["hm"], r["base"], -e, r["a"]))
def rank(v):
    o = sorted(range(len(v)), key=lambda i: v[i]); r = [0] * len(v); i = 0
    while i < len(o):
        j = i
        while j + 1 < len(o) and v[o[j + 1]] == v[o[i]]: j += 1
        for k in range(i, j + 1): r[o[k]] = (i + j) / 2
        i = j + 1
    return r
def spear(a, b):
    ra, rb = rank(a), rank(b); ma, mb = st.mean(ra), st.mean(rb)
    num = sum((x - ma) * (y - mb) for x, y in zip(ra, rb)); den = (sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb)) ** .5
    return num / den if den else 0
def pair(a, act):
    ok = n = 0
    for i in range(len(a)):
        for j in range(i + 1, len(a)):
            if act[i] == act[j] or a[i] == a[j]: continue
            n += 1; ok += (a[i] > a[j]) == (act[i] > act[j])
    return ok, n
out = {}
for y in (2025, 2026):
    out[y] = {}
    for pos in list(TOP) + ["ALL"]:
        ks = [k for k in G if k[0] == y and (pos == "ALL" or k[2] == pos) and len(G[k]) >= 8]
        if not ks: continue
        res = {}; per = collections.defaultdict(list)
        for name, ix in (("hm", 0), ("sleeper", 1), ("experts", 2)):
            sp = []; ok = n = 0
            for k in ks:
                v = G[k]; a = [x[ix] for x in v]; act = [x[3] for x in v]
                s_ = spear(a, act); sp.append(s_); per[name].append(s_); o, nn = pair(a, act); ok += o; n += nn
            res[name] = dict(spearman=round(st.mean(sp), 4), pairs=round(ok / n, 4))
        # weeks won vs experts; bootstrap CI over position-weeks of the spearman gap
        d = [h - e for h, e in zip(per["hm"], per["experts"])]; rng = random.Random(29); bs = []
        for _ in range(2000): bs.append(st.mean(rng.choice(d) for _ in d))
        bs.sort(); res["gap_vs_experts"] = [round(st.mean(d), 4), round(bs[50], 4), round(bs[1949], 4)]
        res["won_vs_experts"] = f"{sum(1 for x in d if x > 0)}/{len(d)}"; res["players"] = sum(len(G[k]) for k in ks); res["pos_weeks"] = len(ks)
        out[y][pos] = res
        print(y, pos, json.dumps(res))
json.dump(out, open("backtest/x29_results.json", "w"), indent=1)
