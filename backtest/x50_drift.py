"""x50 (owner "go" 2026-12-12): extra dynasty-rank drift after injury for the trade calculator's Value over time chart.
Players ranked in late January (bt/hv.json.gz dynasty overall, 2019-24 bases) who missed 25%+ of team games or ended the
season on IR (x48 rows). Baseline = median log-rank change of unflagged players in the same position x rank band (what
the chart's cells already do, roughly); candidate = baseline + group drift fit on 2019-21, graded 2022-24 by MAE of the
log rank 1 and 2 years later (players who drop out of the top 500 count as rank 500)."""
import pickle, json, gzip, datetime, math, statistics as st, random, collections
rows = pickle.load(open("/tmp/x48_rows.pkl", "rb"))
H = json.load(gzip.open("bt/hv.json.gz", "rt")); ids = H["ids"]; dates = H["d"]
def rm(t):
    b = min(range(len(dates)), key=lambda i: abs((datetime.date.fromisoformat(dates[i]) - t).days))
    if abs((datetime.date.fromisoformat(dates[b]) - t).days) > 25: return None
    l = H["t"]["do"][b]; return {ids[j]: i + 1 for i, j in enumerate(l)} if l else None
F = lambda r: r["miss_share"] >= .25 or r["se"]
band = lambda r: (r["pos"], min(5, int(r["lr"] / .7)))
random.seed(8)
out = {}
for k in (1, 2):
    D = []
    for r in rows:
        m = rm(datetime.date(r["y"] + 1 + k, 1, 25))
        if m: D.append(dict(r=r, d=math.log(min(500, m.get(r["sid"], 500))) - r["lr"]))
    tr = [x for x in D if x["r"]["y"] <= 2021]; te = [x for x in D if x["r"]["y"] >= 2022]
    def base(X):
        b = collections.defaultdict(list)
        for x in X:
            if not F(x["r"]): b[band(x["r"])].append(x["d"])
        return {kk: st.median(v) for kk, v in b.items() if len(v) >= 5}
    B = base(tr)
    fl_tr = [x for x in tr if F(x["r"]) and band(x["r"]) in B]; fl_te = [x for x in te if F(x["r"]) and band(x["r"]) in B]
    grid = [g / 100 for g in range(-20, 81, 2)]
    dl = min(grid, key=lambda g: sum(abs(x["d"] - B[band(x["r"])] - g) for x in fl_tr))
    a = st.mean(abs(x["d"] - B[band(x["r"])]) for x in fl_te); b = st.mean(abs(x["d"] - B[band(x["r"])] - dl) for x in fl_te)
    d = [abs(x["d"] - B[band(x["r"])]) - abs(x["d"] - B[band(x["r"])] - dl) for x in fl_te]
    bs = sorted(st.mean(random.choices(d, k=len(d))) for _ in range(2000))
    per = {}
    for y in sorted({x["r"]["y"] for x in fl_te}):
        Z = [x for x in fl_te if x["r"]["y"] == y]
        per[y] = (round(st.mean(abs(x["d"] - B[band(x["r"])]) for x in Z), 3), round(st.mean(abs(x["d"] - B[band(x["r"])] - dl) for x in Z), 3), len(Z))
    print(f"{k} yr: extra drift fit 2019-21 = +{dl:.2f} log rank (rank x{math.exp(dl):.2f}), n train {len(fl_tr)} | held out 2022-24 MAE {a:.3f} -> {b:.3f}, gain {a-b:+.3f} [{bs[50]:+.3f},{bs[1949]:+.3f}] n {len(fl_te)} | per year {per}")
    out[k] = dl
json.dump(out, open("/tmp/x50.json", "w"))
