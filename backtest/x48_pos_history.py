"""x48 (owner 2026-12-12 "injury history by position"): next season after each player-season 2019-25 (ranked in the late-Jan
dynasty ECR, bt/hv.json.gz) by position x injury-history group. Outcomes: share of team games played, PPG when playing,
points per team game; each as the residual vs the market (per position quadratic in log rank, fit on everyone) so the
number is what the market MISSED. Halves 2019-21 / 2022-25 base seasons; 95% CIs by resampling. Groups use only what was
known in January: this season's absences (x39 episodes), games missed share, season-ending (IR/RES not returned), repeat
body part over 2016+, soft tissue, 2+ seasons with an absence (last 3), age bands."""
import json, gzip, pickle, math, statistics as st, random, collections, csv, datetime
H = json.load(gzip.open("bt/hv.json.gz", "rt")); ids = H["ids"]; dates = H["d"]
E = [e for e in pickle.load(open("/tmp/x39_eps.pkl", "rb")) if e["kind"] not in ("res_R59", "res_R40", "res_A01", "res_I01", "res_R33", "illness") and e["body"] != "illness"]
P = pickle.load(open("/tmp/x39_pw.pkl", "rb")); PWT, info = P["PWT"], P["info"]
g2s = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): g2s[r["gsis_id"]] = s
def rankmap(target):
    best = min(range(len(dates)), key=lambda i: abs((datetime.date.fromisoformat(dates[i]) - target).days))
    if abs((datetime.date.fromisoformat(dates[best]) - target).days) > 25: return None
    lst = H["t"]["do"][best]; return {ids[j]: i + 1 for i, j in enumerate(lst)} if lst else None
byg = collections.defaultdict(list)
for e in E: byg[e["g"]].append(e)
SOFT = {"hamstring", "calf", "groin", "quad"}; MAJ = {"knee", "achilles", "foot"}
def sea(y, g):
    L = PWT.get((y, g))
    if not L: return None
    pl = [x for x in L if x[1]]
    return dict(tg=len(L), gp=len(pl), ppg=st.mean(x[2] for x in pl) if pl else None, ptg=sum(x[2] for x in L) / len(L))
def age(g, y):
    b = (info.get(g) or {}).get("birth") or ""
    try: return y - int(b[:4]) - (1 if int(b[5:7]) >= 9 else 0)
    except Exception: return None
rows = []
for y in range(2019, 2026):
    rm = rankmap(datetime.date(y + 1, 1, 25))
    if not rm: continue
    for (yy, g), L in PWT.items():
        if yy != y: continue
        s = g2s.get(g); rk = rm.get(s) if s else None; pos = (info.get(g) or {}).get("pos")
        if not rk or rk > 250 or pos not in ("QB", "RB", "WR", "TE"): continue
        s0 = sea(y, g)
        if not s0 or s0["gp"] < 3: continue
        s1 = sea(y + 1, g) or dict(tg=17, gp=0, ppg=None, ptg=0.0)
        ey = [e for e in byg[g] if e["y"] == y]; hist = [e for e in byg[g] if e["y"] <= y]
        se = [e for e in ey if e["first_status"] == "RES" and not e["returned"]]
        bodies = collections.Counter(e["body"] for e in hist if e["body"])
        yrs_abs = len({e["y"] for e in hist if e["y"] >= y - 2})
        rows.append(dict(g=g, sid=s, y=y, pos=pos, lr=math.log(rk), age=age(g, y), s0=s0, s1=s1, miss_share=1 - s0["gp"] / s0["tg"],
                         se=bool(se), se_maj=any(e["body"] in MAJ for e in se), ep=len(ey), soft=any(e["body"] in SOFT for e in ey),
                         rep=any(v >= 2 for v in bodies.values()), yrs_abs=yrs_abs, nh=len(hist)))
print("rows", len(rows), collections.Counter(r["pos"] for r in rows))
def fitq(X, f):
    xs = [r["lr"] for r in X]; ys = [f(r) for r in X]
    S = [[sum(x ** (i + j) for x in xs) for j in range(3)] for i in range(3)]; T = [sum(y * x ** i for x, y in zip(xs, ys)) for i in range(3)]
    for i in range(3):
        for j in range(i + 1, 3):
            q = S[j][i] / S[i][i]; S[j] = [a - q * b for a, b in zip(S[j], S[i])]; T[j] -= q * T[i]
    c = [0, 0, 0]
    for i in (2, 1, 0): c[i] = (T[i] - sum(S[i][k] * c[k] for k in range(i + 1, 3))) / S[i][i]
    return lambda x: c[0] + c[1] * x + c[2] * x * x
OUT = {"avail": lambda r: r["s1"]["gp"] / max(1, r["s1"]["tg"]), "ptg": lambda r: r["s1"]["ptg"], "ppg": lambda r: r["s1"]["ppg"]}
for pos in ("QB", "RB", "WR", "TE"):
    X = [r for r in rows if r["pos"] == pos]
    for k, f in OUT.items():
        Z = [r for r in X if f(r) is not None]; q = fitq(Z, f)
        for r in Z: r["res_" + k] = f(r) - q(r["lr"])
random.seed(17)
def ci(xs):
    if len(xs) < 8: return f"n{len(xs)}"
    bs = sorted(st.mean(random.choices(xs, k=len(xs))) for _ in range(800)); return f"{st.mean(xs):+.2f}[{bs[20]:+.2f},{bs[779]:+.2f}]n{len(xs)}"
G = [("season-ending", lambda r: r["se"]), ("season-ending knee/achilles/foot", lambda r: r["se_maj"]), ("missed 25%+ of games", lambda r: r["miss_share"] >= .25),
     ("missed 1-24%", lambda r: 0 < r["miss_share"] < .25), ("no games missed", lambda r: r["miss_share"] == 0 and r["ep"] == 0), ("soft tissue this season", lambda r: r["soft"]),
     ("same body part twice+", lambda r: r["rep"]), ("absences in 2+ of last 3 seasons", lambda r: r["yrs_abs"] >= 2), ("3+ absences (history)", lambda r: r["nh"] >= 3),
     ("season-ending, age 27+", lambda r: r["se"] and (r["age"] or 0) >= 27), ("season-ending, age <=26", lambda r: r["se"] and (r["age"] or 99) <= 26),
     ("missed 25%+, age 28+", lambda r: r["miss_share"] >= .25 and (r["age"] or 0) >= 28)]
for pos in ("QB", "RB", "WR", "TE"):
    print(f"===== {pos} (residual vs dynasty market: games-played share | PPG when playing | points per team game)")
    for nm, f in G:
        line = []
        for hn, h in (("19-21", lambda r: r["y"] <= 2021), ("22-25", lambda r: r["y"] >= 2022)):
            X = [r for r in rows if r["pos"] == pos and f(r) and h(r)]
            line.append(f"{hn}: avail {ci([r['res_avail'] for r in X if 'res_avail' in r])} ppg {ci([r['res_ppg'] for r in X if 'res_ppg' in r])} ptg {ci([r['res_ptg'] for r in X if 'res_ptg' in r])}")
        print(f"  {nm:34s} " + " || ".join(line))
pickle.dump(rows, open("/tmp/x48_rows.pkl", "wb"))
