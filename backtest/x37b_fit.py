"""x37b: fit one factor per event (out, down, q, back, up) on 2022-24, check 2025-26, for rest of season and next 4 weeks.
Factor multiplies the whole estimate (v114 blend). Grid .5..1.2 by .01, minimise MAE on train."""
import importlib.util, json, gzip, re, sys, statistics as st, collections, pickle, os
sys.path.insert(0, "scripts"); import rpt_ros as R
CACHE = "/tmp/x37rows.pkl"
if os.path.exists(CACHE): RW = pickle.load(open(CACHE, "rb"))
else:
    spec = importlib.util.spec_from_file_location("pp", "scripts/proj_panel.py"); PP = importlib.util.module_from_spec(spec); spec.loader.exec_module(PP)
    ST = json.load(gzip.open("bt/sleeper_stats.json.gz", "rt"))["w"]; SP = json.load(gzip.open("bt/sleeper_proj.json.gz", "rt"))["w"]
    RW = {s: R.build_rows(s, ST, SP, PP, checks=(4, 5, 8, 9, 11, 12)) for s in (2022, 2023, 2024, 2025, 2026)}; pickle.dump(RW, open(CACHE, "wb"))
A, M = R.load_ros114()
D = []
for s, rows in RW.items():
    by = {(r["pid"], r["w"]): r for r in rows}
    for r in rows:
        if r["w"] not in (5, 9, 12): continue
        p = by.get((r["pid"], r["w"] - 1)); inj = r["inj"] or ""; pinj = (p or {}).get("inj") or ""
        ev = set()
        if re.search("quest", inj, re.I): ev.add("q")
        if re.search(r"^out", inj, re.I): ev.add("out")
        if re.search(r"^doubt", inj, re.I): ev.add("doubt")
        if p and re.search("quest|out|doubt", pinj, re.I) and not inj: ev.add("back")
        if p and r["dc"] == 1 and (p.get("dc") or 1) > 1: ev.add("up")
        if p and (r["dc"] or 1) > 1 and p.get("dc") == 1: ev.add("down")
        old = R.app_old(r); c = M.get(r["pos"]); base = (1 - A) * old + A * (R.fit(r, c) if c else old)
        D.append((s, ev, base, r))
grid = [x / 100 for x in range(5, 121)]
for hz, yk, gk in (("rest of season", "yR", "gR"), ("next 4 weeks", "y4", "g4")):
    print("==", hz)
    for e in ("out", "doubt", "down", "q", "back", "up"):
        tr = [(b, r[yk] / r[gk]) for s, ev, b, r in D if e in ev and s <= 2024 and r[gk] >= 1]
        te = [(b, r[yk] / r[gk]) for s, ev, b, r in D if e in ev and s >= 2025 and r[gk] >= 1]
        if len(tr) < 20 or len(te) < 10: print(e, "too few", len(tr), len(te)); continue
        f = min(grid, key=lambda g: sum(abs(b * g - y) for b, y in tr))
        mae = lambda xs, g: st.mean(abs(b * g - y) for b, y in xs)
        print(f"{e:5s} fit {f:.2f} | train n {len(tr)} {mae(tr,1):.3f} -> {mae(tr,f):.3f} | held out 2025-26 n {len(te)} {mae(te,1):.3f} -> {mae(te,f):.3f}")
