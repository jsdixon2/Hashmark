"""x35 (owner 2026-12-11 "find the trends that are difficult to notice"): scan Hashmark's replayed projection (2021-26) for
groups of players it misses in the SAME direction, beyond the overall median miss of that position.
Each group is checked twice: found on 2021-23, confirmed on 2024-26. A pattern counts only if it points the same way in both
periods, holds 150+ player-weeks in each, and is at least .5 points from the position's own median miss. Surviving groups get
a one-number correction (median shift fitted on 2021-23) tested on 2024-26 (MAE, CI by resampling weeks).
Usage: python3 backtest/x35_scan.py  (writes backtest/x35_scan.json)"""
import sys, csv, gzip, json, collections, random, statistics as st
sys.path.insert(0, "scripts"); import proj_panel as PP
R = [r for r in PP.build(range(2021, 2027), feats=True) if r["base"] >= 3]
ids = {}
for r in csv.DictReader(open("backtest/dl/ids.csv", encoding="utf-8")):
    s = str(r.get("sleeper_id") or "").split(".")[0]
    if s not in ("", "NA"): ids[s] = r
G = {}
for r in csv.DictReader(gzip.open("bt/nfl/schedules.csv.gz", "rt")):
    if r["game_type"] != "REG": continue
    y, w = int(r["season"]), int(r["week"])
    for t, home in ((r["home_team"], 1), (r["away_team"], 0)):
        G[(y, w, t)] = {"home": home, "rest": int(r["home_rest"] if home else r["away_rest"] or 7) if (r["home_rest"] if home else r["away_rest"]) not in ("", "NA") else 7,
                        "prime": r["gametime"] >= "19:00" or r["weekday"] in ("Monday", "Thursday"), "div": r["div_game"] == "1", "roof": r["roof"],
                        "tot": float(r["total_line"]) if r["total_line"] not in ("", "NA") else None}
tm = {}
for y in range(2021, 2027):
    try:
        for r in csv.DictReader(open(f"/tmp/hm_dl/pw_{y}.csv", encoding="utf-8")):
            if r.get("season_type") == "REG": tm[(y, int(r["week"]), r["player_id"])] = r["team"]
    except FileNotFoundError: pass
g2s = {r["gsis_id"]: s for s, r in ids.items() if r.get("gsis_id") not in ("", "NA", None)}
T2 = {(y, w, g2s[g]): t for (y, w, g), t in tm.items() if g in g2s}
def age(r):
    b = ids.get(r["pid"], {}).get("birthdate") or ""
    try: return r["s"] - int(b[:4])
    except ValueError: return None
def yexp(r):
    d = ids.get(r["pid"], {}).get("draft_year") or ""
    try: return r["s"] - int(d)
    except ValueError: return None
SEG = {
 "rookie": lambda r: yexp(r) == 0, "2nd year": lambda r: yexp(r) == 1, "age 30+": lambda r: (age(r) or 0) >= 30, "age 23 or less": lambda r: (age(r) or 99) <= 23,
 "home": lambda r: r["_g"] and r["_g"]["home"] == 1, "road": lambda r: r["_g"] and r["_g"]["home"] == 0, "prime time": lambda r: r["_g"] and r["_g"]["prime"],
 "short rest (<=5)": lambda r: r["_g"] and r["_g"]["rest"] <= 5, "off a bye (10+ rest)": lambda r: r["_g"] and r["_g"]["rest"] >= 10, "dome": lambda r: r["_g"] and r["_g"]["roof"] in ("dome", "closed"),
 "high total 48+": lambda r: r["_g"] and (r["_g"]["tot"] or 0) >= 48, "low total <40": lambda r: r["_g"] and (r["_g"]["tot"] or 99) < 40,
 "hot last 3 (l3 > ppg+5)": lambda r: r["l3"] is not None and r["ppg"] is not None and r["l3"] > r["ppg"] + 5, "cold last 3 (l3 < ppg-5)": lambda r: r["l3"] is not None and r["ppg"] is not None and r["l3"] < r["ppg"] - 5,
 "lucky (ppg > xfp+3)": lambda r: r["ppg"] is not None and r["xs"] is not None and r["ppg"] > r["xs"] + 3, "unlucky (ppg < xfp-3)": lambda r: r["ppg"] is not None and r["xs"] is not None and r["ppg"] < r["xs"] - 3,
 "role rising (x3 > xfp+3)": lambda r: r["x3"] is not None and r["xs"] is not None and r["x3"] > r["xs"] + 3, "role falling (x3 < xfp-3)": lambda r: r["x3"] is not None and r["xs"] is not None and r["x3"] < r["xs"] - 3,
 "no PPG yet (weeks 1-2 / new)": lambda r: r["ppg"] is None, "questionable": lambda r: r["q"], "early season (wk 1-4)": lambda r: r["w"] <= 4, "late season (wk 15+)": lambda r: r["w"] >= 15,
 "big projection gap vs Sleeper (hm < base-3)": lambda r: r["hm"] < r["base"] - 3, "hm above Sleeper by 3+": lambda r: r["hm"] > r["base"] + 3,
 "tough matchup (DvP rank 25+)": lambda r: (r["rk"] or 0) >= 25, "easy matchup (DvP rank <=8)": lambda r: r["rk"] is not None and r["rk"] <= 8,
}
for r in R: t = T2.get((r["s"], r["w"], r["pid"])); r["_g"] = G.get((r["s"], r["w"], t)) if t else None
med = lambda v: st.median(v) if v else None
out = {"rows": len(R), "found": []}
for pos in ("QB", "RB", "WR", "TE"):
    L = [r for r in R if r["pos"] == pos]; A = [r for r in L if r["s"] <= 2023]; B = [r for r in L if r["s"] >= 2024]
    mA, mB = med([r["a"] - r["hm"] for r in A]), med([r["a"] - r["hm"] for r in B])
    for name, f in SEG.items():
        a = [r["a"] - r["hm"] for r in A if f(r)]; b = [r["a"] - r["hm"] for r in B if f(r)]
        if len(a) < 150 or len(b) < 150: continue
        dA, dB = med(a) - mA, med(b) - mB
        row = {"pos": pos, "group": name, "n": [len(a), len(b)], "shift_2021_23": round(dA, 2), "shift_2024_26": round(dB, 2), "same_way": dA * dB > 0}
        if abs(dA) >= .5 and dA * dB > 0 and abs(dB) >= .25: out["found"].append(row)
        out.setdefault("all", []).append(row)
# corrections for survivors: hm + shift (fit 2021-23, median of the group's miss minus the position median), tested 2024-26
random.seed(9)
for row in out["found"]:
    f = SEG[row["group"]]; L = [r for r in R if r["pos"] == row["pos"]]; A = [r for r in L if r["s"] <= 2023]; B = [r for r in L if r["s"] >= 2024]
    best = None
    for k in [i / 10 for i in range(-40, 41)]:
        e = sum(abs(r["a"] - r["hm"] - (k if f(r) else 0)) for r in A if f(r))
        if best is None or e < best[0]: best = (e, k)
    k = best[1]; G2 = [r for r in B if f(r)]
    d = [abs(r["a"] - r["hm"]) - abs(r["a"] - r["hm"] - k) for r in G2]
    wk = collections.defaultdict(list)
    for v, r in zip(d, G2): wk[(r["s"], r["w"])].append(v)
    W = list(wk.values()); D = []
    for _ in range(800):
        s = [v for _ in W for v in random.choice(W)]; D.append(sum(s) / len(s))
    D.sort()
    row.update(fix=k, test_gain_group=round(st.mean(d), 4), ci90=[round(D[40], 4), round(D[759], 4)], by_year={yy: round(st.mean([v for v, r in zip(d, G2) if r["s"] == yy]), 4) for yy in (2024, 2025, 2026)},
               gain_per_all_rows_of_pos=round(sum(d) / len(B), 4))
json.dump(out, open("backtest/x35_scan.json", "w"), indent=1)
for row in out["found"]: print(row)
