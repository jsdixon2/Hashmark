"""x36b: (1) shrink strength k for the league's own gap (C: c = sum(r)/(n+k)); (2) win-chance Brier when the totals fed to
winProb carry no adjustment, the shipped one (A) or C. Same replay as x36 (earlier weeks only)."""
import gzip, json, statistics as st, collections, sys, math
sys.path.insert(0, "scripts"); import build_calib as B
C = B.load_pjc()
import csv, io, urllib.request
txt = urllib.request.urlopen(urllib.request.Request("https://raw.githubusercontent.com/dynastyprocess/data/master/files/db_playerids.csv", headers={"User-Agent": "hm"}), timeout=60).read().decode()
pos = {r["sleeper_id"].split(".")[0]: r["position"] for r in csv.DictReader(io.StringIO(txt)) if r.get("sleeper_id") not in ("", "NA")}
SP = json.load(gzip.open("bt/sleeper_proj.json.gz", "rt"))["w"]; L = json.load(gzip.open("bt/leagues.json.gz", "rt"))["leagues"]; G = json.load(open("bt/calib.json"))["w"]
def wp(a, b, k=.16, c=5, bb=.918): sd = math.sqrt((a*k+c)**2+(b*k+c)**2) or 1; return 1/(1+math.exp(-1.7*bb*(a-b)/sd))
KS = (0, 2, 4, 8, 12, 24, 48); E = collections.defaultdict(list); BR = collections.defaultdict(list)
for lg in L.values():
    if lg.get("guillotine"): continue
    sc = lg.get("sc") or {}; pws = lg.get("pws") or 15; byw = {}
    for w, ws in lg["weeks"].items():
        w = int(w); P = SP.get(f"{lg['season']}-{w}"); g = G.get(f"{lg['season']}-{w}")
        if w >= pws or not P or not g: continue
        tm = []
        for rid, mid, pt, stt in ws:
            hit = [s for s in stt if s in P]
            if not stt or len(hit)/len(stt) < .9 or not pt: continue
            t = 0
            for s in hit:
                v = B.pts(P[s], sc); cc = C.get(pos.get(s))
                if cc: v = max(0, cc[0] + sum(cc[1:6]) * v + (0 if w <= 2 else cc[8] + cc[9]))
                t += v
            if t > 30: tm.append((mid, pt, t, g[0]))
        byw[w] = tm
    acc = []
    for w in sorted(byw):
        tm = byw[w]
        if len(acc) >= 2*len(tm):
            n = len(acc); sr = sum(r for r, _ in acc); cA = max(-25, min(25, sum(r-gg for r, gg in acc)/(n+12)))
            for mid, pt, t, gg in tm:
                for k in KS: E[k].append((lg["season"], pt-t-sr/(n+k)))
            ms = collections.defaultdict(list)
            for x in tm: ms[x[0]].append(x)
            cC = sr/(n+4)
            for mid, xs in ms.items():
                if mid is None or len(xs) != 2 or xs[0][1] == xs[1][1]: continue
                (_, pa, ta, _), (_, pb, tb, _) = xs; y = 1 if pa > pb else 0
                for lab, c in (("none", 0), ("A shipped", cA), ("C k4", cC)): BR[lab].append((lg["season"], (wp(ta+c, tb+c)-y)**2))
        acc += [(pt-t, gg) for _, pt, t, gg in tm]
for k in KS:
    e = E[k]; ho = [x for y, x in e if y >= 2025]
    print(f"C k={k:2d}: MAE all {st.mean(abs(x) for _, x in e):5.2f} miss {st.mean(x for _, x in e):+5.2f} | 2025-26 MAE {st.mean(abs(x) for x in ho):5.2f} miss {st.mean(ho):+5.2f}")
for lab, v in BR.items():
    ho = [x for y, x in v if y >= 2025]
    print(f"win chance {lab:10s}: Brier all {st.mean(x for _, x in v):.4f} (n {len(v)}) | 2025-26 {st.mean(ho):.4f} (n {len(ho)})")
