"""x40 (owner 2026-12-12): rest of season for players on IR / PUP / NFI. The app's ROS for them: old rosPPG x .8 (25% of the
v114 blend) and the fitted model, which only knows Out/Doubtful (an "IR" tag counts as healthy there). Rows: rpt_ros
checkpoints (weeks 4,5,8,9,11,12; 2022-26, /tmp/x37rows.pkl from x37b) whose nflverse weekly roster status that week is
RES (IR R01 / R48 designated to return / PUP R04 / NFI R05). Truth: points per team game to week 17 (missed games 0).
Candidates: shipped; healthy estimate (tag removed) x factor fit per group on 2022-24, held out 2025-26; and an expected
share of remaining games from x39 return timing (IR minimum 4 games)."""
import pickle, csv, re, sys, os, collections, statistics as st, random
sys.path.insert(0, "scripts"); import rpt_ros as R
RW = pickle.load(open("/tmp/x37rows.pkl", "rb")); A, M = R.load_ros114()
s2g = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): s2g[s] = r["gsis_id"]
ST = {}
for y in range(2022, 2027):
    for r in csv.DictReader(open(f"/tmp/hm_dl/rw_{y}.csv", encoding="utf-8")):
        if r["game_type"] == "REG" and r["gsis_id"]: ST[(y, int(r["week"]), r["gsis_id"])] = (r["status"], r["status_description_abbr"])
# weeks on reserve so far this season (consecutive, up to w)
def resweeks(y, g, w):
    n = 0
    for k in range(w, 0, -1):
        s = ST.get((y, k, g))
        if s and s[0] == "RES": n += 1
        else: break
    return n
def app(r):
    old = R.app_old(r); c = M.get(r["pos"]); return (1 - A) * old + A * (R.fit(r, c) if c else old)
D = []
for y, rows in RW.items():
    seen = set()
    for r in rows:
        g = s2g.get(r["pid"]); s = ST.get((y, r["w"], g)) if g else None
        if not s or s[0] != "RES" or s[1] not in ("R01", "R48", "R04", "R05") or r["gR"] < 1: continue
        if (r["pid"], r["w"]) in seen: continue
        seen.add((r["pid"], r["w"]))
        rr = dict(r); rr["inj"] = "IR"; ship = app(rr)
        h = dict(r); h["inj"] = None; healthy = app(h)
        n = resweeks(y, g, r["w"]); left = r["gR"]
        D.append(dict(y=y, w=r["w"], pos=r["pos"], ab=s[1], n=n, left=left, ship=ship, healthy=healthy, y_=r["yR"] / r["gR"], ppg=r["ppg"]))
print("IR rows", len(D), collections.Counter(d["ab"] for d in D))
mae = lambda X, f: st.mean(abs(f(d) - d["y_"]) for d in X)
for s in sorted({d["y"] for d in D}):
    X = [d for d in D if d["y"] == s]; print(s, len(X), f"shipped {mae(X, lambda d: d['ship']):.3f} | healthy {mae(X, lambda d: d['healthy']):.3f} | zero {mae(X, lambda d: 0):.3f}", "mean real", round(st.mean(d['y_'] for d in X), 2), "mean shipped", round(st.mean(d['ship'] for d in X), 2))
# expected share of remaining games played, from the x39 episodes (IR stints, fit 2016-21): P(returned and games played | weeks on IR so far, games left)
E = [e for e in pickle.load(open("/tmp/x39_eps.pkl", "rb")) if e["first_status"] == "RES" and e["kind"] in ("ir", "ir_return", "pup", "nfi", "res_")]
def share_model(train):
    # for a stint that has already lasted n team games, with L games left: average share of the L games played
    def f(n, L):
        xs = []
        for e in train:
            if e["miss"] < n: continue          # still out after n games
            rem_miss = (e["miss"] - n) if e["returned"] else 99
            tot = e["wk_left"] - n              # games left in that player's season after n
            if tot < 1: continue
            # scale to L games: played = max(0, L - remaining missed)
            xs.append(max(0, L - min(L, rem_miss)) / L)
        return st.mean(xs) if len(xs) >= 8 else None
    return f
tr = [e for e in E if e["y"] <= 2021]; SH = share_model(tr)
grid = [x / 100 for x in range(0, 101, 2)]
def evalf(name, f):
    tr_ = [d for d in D if d["y"] <= 2024]; te = [d for d in D if d["y"] >= 2025]
    print(f"{name:38s} 2022-24 {mae(tr_, f):.3f}  held out 2025-26 {mae(te, f):.3f}")
evalf("shipped", lambda d: d["ship"]); evalf("healthy x 0", lambda d: 0)
k = min(grid, key=lambda g: sum(abs(d["healthy"] * g - d["y_"]) for d in D if d["y"] <= 2024)); print("fitted flat factor", k)
evalf(f"healthy x {k}", lambda d: d["healthy"] * k)
def shr(d):
    v = SH(max(1, d["n"]), max(1, min(16, d["left"])))
    return v if v is not None else .3
evalf("healthy x share of games (x39 2016-21)", lambda d: d["healthy"] * shr(d))
k2 = min(grid, key=lambda g: sum(abs(d["healthy"] * shr(d) * g / .5 - d["y_"]) for d in D if d["y"] <= 2024)) / .5
evalf(f"healthy x share x {k2:.2f}", lambda d: d["healthy"] * shr(d) * k2)
te = [d for d in D if d["y"] >= 2025]; random.seed(2)
dd = [abs(d["ship"] - d["y_"]) - abs(d["healthy"] * shr(d) * k2 - d["y_"]) for d in te]
bs = sorted(st.mean(random.choices(dd, k=len(dd))) for _ in range(2000)); print("held-out gain vs shipped", round(st.mean(dd), 3), "CI", round(bs[50], 3), round(bs[1949], 3))
for nb in ((1, 2), (3, 5), (6, 30)):
    X = [d for d in D if nb[0] <= d["n"] <= nb[1]]
    if X: print("weeks on IR", nb, len(X), "real", round(st.mean(d["y_"] for d in X), 2), "shipped", round(st.mean(d["ship"] for d in X), 2), "healthy", round(st.mean(d["healthy"] for d in X), 2), "share model", round(st.mean(shr(d) for d in X), 2))
pickle.dump(D, open("/tmp/x40_rows.pkl", "wb"))
