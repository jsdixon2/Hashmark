"""x43 (owner 2026-12-12): dynasty value of injured players, in season. At every in-season ECR date (Oct-Dec, seasons
2020-25; bt/hv.json.gz dynasty overall ranks), each ranked QB-TE (rank <= 250) gets a state from that week's nflverse roster
status + official report: on IR/PUP (RES), tagged Out/Doubtful, active again after an injury absence earlier this season, or
no absence. Value = today's Dynasty Dealer curve at that rank (rank -> value, data/values.json); groups get a value
multiplier; graded by within-position Spearman (per date, averaged) with next season's points per team game and the next
two seasons'. Shipped app rule: Out/IR/Doubtful/PUP x.87 (valueEngine vl), questionable x.9, history nothing.
Multipliers fit on seasons 2020-22, held out 2023-25."""
import json, gzip, csv, datetime, math, statistics as st, collections, pickle, random
H = json.load(gzip.open("bt/hv.json.gz", "rt")); ids = H["ids"]; dates = H["d"]
V = json.load(open("data/values.json"))["v"]; CUR = sorted([x["dd"] for x in V.values() if x.get("dd")], reverse=True)
val = lambda r: CUR[min(len(CUR), r) - 1] * (1 if r <= len(CUR) else (len(CUR) / r) ** 2)
s2g = {}; info = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): s2g[s] = r["gsis_id"]; info[s] = r.get("position")
P = pickle.load(open("/tmp/x39_pw.pkl", "rb")); PWT = P["PWT"]
E = [e for e in pickle.load(open("/tmp/x39_eps.pkl", "rb")) if e["kind"] not in ("res_R59", "res_R40", "res_A01", "res_I01", "res_R33", "illness") and e["body"] != "illness"]
byg = collections.defaultdict(list)
for e in E: byg[(e["y"], e["g"])].append(e)
kick = {}
for r in csv.DictReader(gzip.open("bt/nfl/schedules.csv.gz", "rt")):
    if r["game_type"] == "REG" and r["week"] == "1": y = int(r["season"]); kick[y] = min(kick.get(y, "9999"), r["gameday"])
def ptg(y, g):
    L = PWT.get((y, g)); return sum(x[2] for x in L) / len(L) if L else 0.0
def state(y, g, wk):
    L = PWT.get((y, g)) or []
    cur = [x for x in L if x[0] == wk]
    for e in byg.get((y, g), []):
        # weeks covered by the episode: its team games from w0, miss games
        ws = [x[0] for x in L]
        if e["w0"] in ws:
            i = ws.index(e["w0"]); cov = ws[i:i + e["miss"]]
            if wk in cov or (cov and cov[0] <= wk <= cov[-1]): return "ir" if e["first_status"] == "RES" else "out"
    if any(e["w0"] < wk for e in byg.get((y, g), [])): return "back"
    if cur and cur[0][6] == "Questionable": return "q"
    return "none"
D = []
for di, d in enumerate(dates):
    dt = datetime.date.fromisoformat(d)
    if dt.month not in (10, 11, 12) or dt.year < 2020 or dt.year > 2025: continue
    y = dt.year; k0 = datetime.date.fromisoformat(kick[y]); wk = (dt - k0).days // 7 + 1
    if wk < 3 or wk > 17: continue
    lst = H["t"]["do"][di]
    for i, j in enumerate(lst[:250]):
        s = ids[j]; g = s2g.get(s); pos = info.get(s)
        if not g or pos not in ("QB", "RB", "WR", "TE"): continue
        if not PWT.get((y, g)): continue
        D.append(dict(y=y, d=d, pos=pos, rank=i + 1, st=state(y, g, wk), o1=ptg(y + 1, g), o2=ptg(y + 1, g) + ptg(y + 2, g) if y + 2 <= 2026 else None))
print("rows", len(D), collections.Counter(x["st"] for x in D))
def spear(a, b):
    def rk(x):
        o = sorted(range(len(x)), key=lambda i: x[i]); r = [0] * len(x)
        for jj, ii in enumerate(o): r[ii] = jj
        return r
    ra, rb = rk(a), rk(b); ma, mb = st.mean(ra), st.mean(rb)
    num = sum((x - ma) * (y - mb) for x, y in zip(ra, rb)); den = math.sqrt(sum((x - ma) ** 2 for x in ra) * sum((y - mb) ** 2 for y in rb))
    return num / den if den else 0
def score(X, M, key="o1"):
    out = []
    by = collections.defaultdict(list)
    for x in X:
        if x[key] is not None: by[(x["d"], x["pos"])].append(x)
    for Z in by.values():
        if len(Z) < 15: continue
        out.append(spear([val(x["rank"]) * M.get(x["st"], 1) for x in Z], [x[key] for x in Z]))
    return st.mean(out)
tr = [x for x in D if x["y"] <= 2022]; te = [x for x in D if x["y"] >= 2023]
SHIP = {"ir": .87, "out": .87, "q": .9}
print("no injury rule      train %.4f  held out %.4f | two seasons %.4f" % (score(tr, {}), score(te, {}), score([x for x in te if x['o2'] is not None], {}, 'o2')))
print("shipped (.87/.9)    train %.4f  held out %.4f | two seasons %.4f" % (score(tr, SHIP), score(te, SHIP), score([x for x in te if x['o2'] is not None], SHIP, 'o2')))
# coordinate search per group on train
grid = [x / 100 for x in range(40, 121, 4)]
M = {"ir": 1, "out": 1, "back": 1, "q": 1}
for _ in range(2):
    for k in M:
        M[k] = max(grid, key=lambda g: score(tr, {**M, k: g}))
print("fitted", M)
print("fitted              train %.4f  held out %.4f | two seasons %.4f" % (score(tr, M), score(te, M), score([x for x in te if x['o2'] is not None], M, 'o2')))
for y in range(2020, 2026):
    X = [x for x in D if x["y"] == y]
    print(y, "none %.4f shipped %.4f fitted %.4f" % (score(X, {}), score(X, SHIP), score(X, M)))
for k in ("ir", "out", "back", "q", "none"):
    X = [x for x in D if x["st"] == k]; print(k, len(X), "mean rank", round(st.mean(x["rank"] for x in X)))
pickle.dump(D, open("/tmp/x43_rows.pkl", "wb"))
