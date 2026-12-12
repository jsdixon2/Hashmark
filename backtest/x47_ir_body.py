"""x47b: IR rest-of-season share by body part / position (on top of p218's games-left share), and players BACK from an
absence this season: is the shipped rest-of-season estimate (v114 + p217/p218 replay) biased for them, by position, body
part, absence length? rpt_ros rows 2022-26 (/tmp/x37rows.pkl, x40 rows); fit 2022-24, held out 2025-26."""
import pickle, csv, statistics as st, collections, random, sys
sys.path.insert(0, "scripts"); import rpt_ros as R
D = pickle.load(open("/tmp/x40_rows.pkl", "rb"))   # IR rows (no ids) -> rebuild with ids
RW = pickle.load(open("/tmp/x37rows.pkl", "rb")); A, M = R.load_ros114()
E = [e for e in pickle.load(open("/tmp/x39_eps.pkl", "rb")) if e["kind"] not in ("res_R59", "res_R40", "res_A01", "res_I01", "res_R33", "illness") and e["body"] != "illness"]
s2g = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA") and r.get("gsis_id") not in ("", "NA", None): s2g[s] = r["gsis_id"]
ST = {}
for y in range(2022, 2027):
    for r in csv.DictReader(open(f"/tmp/hm_dl/rw_{y}.csv", encoding="utf-8")):
        if r["game_type"] == "REG" and r["gsis_id"]: ST[(y, int(r["week"]), r["gsis_id"])] = (r["status"], r["status_description_abbr"])
byg = collections.defaultdict(list)
for e in E: byg[(e["y"], e["g"])].append(e)
def app(r):
    old = R.app_old(r); c = M.get(r["pos"]); v = (1 - A) * old + A * (R.fit(r, c) if c else old)
    if (r["inj"] or "").lower().startswith("out"): v *= .87
    return v
SH = [.235, .359, .422]
ir, back = [], []
for y, rows in RW.items():
    seen = set()
    for r in rows:
        if r["gR"] < 1 or (r["pid"], r["w"]) in seen: continue
        seen.add((r["pid"], r["w"])); g = s2g.get(r["pid"])
        if not g: continue
        s = ST.get((y, r["w"], g)); ep = [e for e in byg.get((y, g), []) if e["w0"] < r["w"]]
        if s and s[0] == "RES" and s[1] in ("R01", "R48", "R04", "R05"):
            cur = ep[-1] if ep else None
            h = dict(r); h["inj"] = None; h["proj"] = None; healthy = app(h); n = r["gR"]
            ir.append(dict(y=y, pos=r["pos"], body=(cur or {}).get("body") or "none", healthy=healthy, ship=healthy * SH[0 if n <= 5 else 1 if n <= 9 else 2], y_=r["yR"] / r["gR"], n=n))
        elif ep and not (r["inj"] or "") and (s is None or s[0] == "ACT"):
            last = ep[-1]
            if not last["returned"]: continue
            ret_w = last["w0"] + last["miss"]   # approx first week back (team games)
            back.append(dict(y=y, pos=r["pos"], body=last["body"] or "none", miss=last["miss"], since=r["w"] - ret_w, neps=len(ep), ship=app(r), y_=r["yR"] / r["gR"],
                             y4=r["y4"] / r["g4"] if r.get("g4") else None))
print("IR rows", len(ir), "back rows", len(back))
random.seed(1)
def rom(X): return sum(d["y_"] for d in X) / max(1e-9, sum(d["ship"] for d in X))
def grp(name, X, key, minn=15):
    tr = [d for d in X if d["y"] <= 2024]; te = [d for d in X if d["y"] >= 2025]
    print("==", name, "| real / shipped (mean ratio); 1 = unbiased")
    print(f"   all: train {rom(tr):.2f} (n {len(tr)}) held out {rom(te):.2f} (n {len(te)})")
    for v in sorted({key(d) for d in X}, key=str):
        a = [d for d in tr if key(d) == v]; b = [d for d in te if key(d) == v]
        if len(a) >= minn and len(b) >= 8: print(f"   {str(v):14s} train {rom(a):.2f} (n {len(a)}) held out {rom(b):.2f} (n {len(b)})")
grp("IR by position", ir, lambda d: d["pos"]); grp("IR by body part", ir, lambda d: d["body"], 10)
grp("BACK by position", back, lambda d: d["pos"]); grp("BACK by body part", back, lambda d: d["body"])
grp("BACK by absence length", back, lambda d: "1" if d["miss"] == 1 else "2-3" if d["miss"] <= 3 else "4+")
grp("BACK by weeks since return", back, lambda d: "0-1" if d["since"] <= 1 else "2-4" if d["since"] <= 4 else "5+")
grp("BACK by absences this season", back, lambda d: "1" if d["neps"] == 1 else "2+")
# MAE test of a flat factor for BACK rows
tr = [d for d in back if d["y"] <= 2024]; te = [d for d in back if d["y"] >= 2025]
grid = [x / 100 for x in range(70, 121)]
k = min(grid, key=lambda g: sum(abs(d["ship"] * g - d["y_"]) for d in tr))
mae = lambda X, g: st.mean(abs(d["ship"] * g - d["y_"]) for d in X)
print("BACK flat factor fit", k, "held out MAE", round(mae(te, 1), 3), "->", round(mae(te, k), 3))
for pos in ("QB", "RB", "WR", "TE"):
    a = [d for d in tr if d["pos"] == pos]; b = [d for d in te if d["pos"] == pos]
    kk = min(grid, key=lambda g: sum(abs(d["ship"] * g - d["y_"]) for d in a)); print("  ", pos, "fit", kk, "held out", round(mae(b, 1), 3), "->", round(mae(b, kk), 3), "n", len(b))
pickle.dump(dict(ir=ir, back=back), open("/tmp/x47b.pkl", "wb"))
