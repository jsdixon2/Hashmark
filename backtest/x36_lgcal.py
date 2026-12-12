"""x36 (owner 2026-12-11: "-19.1 league-scoring adjustment ... no explanation"): which league calibration puts a team's
projected total closest to its real score? Replays lgCal prospectively on bt/leagues.json.gz (only earlier weeks of the
same league-season), team total = the app's median projection (PJC on Sleeper's projection, as build_calib/spaTeam).
Variants: A shipped c = sum(r - G_w)/(n + 12), capped +-25 (r = actual - projection, G_w = all-league mean r that week);
B = A + mean G of the earlier weeks (league level = all-league level + league's own difference); C = shrunk mean r;
D = no adjustment. Prints MAE, mean miss (actual - projected) and share above, by season and scoring kind."""
import gzip, json, statistics as st, collections, sys
sys.path.insert(0, "scripts"); import build_calib as B
C = B.load_pjc()
import csv, io, urllib.request
txt = urllib.request.urlopen(urllib.request.Request("https://raw.githubusercontent.com/dynastyprocess/data/master/files/db_playerids.csv", headers={"User-Agent": "hm"}), timeout=60).read().decode()
pos = {r["sleeper_id"].split(".")[0]: r["position"] for r in csv.DictReader(io.StringIO(txt)) if r.get("sleeper_id") not in ("", "NA")}
SP = json.load(gzip.open("bt/sleeper_proj.json.gz", "rt"))["w"]
L = json.load(gzip.open("bt/leagues.json.gz", "rt"))["leagues"]
G = json.load(open("bt/calib.json"))["w"]
rows = []  # season, kind, actual, proj, cA, cB, cC
for lg in L.values():
    if lg.get("guillotine"): continue
    sc = lg.get("sc") or {}; pws = lg.get("pws") or 15
    bonus = any(k.startswith("bonus") for k in sc) or (sc.get("pass_td", 4) != 4)
    kind = ("ppr" if sc.get("rec", 1) >= .75 else "half" if sc.get("rec", 1) >= .25 else "std") + ("+custom" if bonus else "")
    byw = collections.defaultdict(list)
    for w, ws in lg["weeks"].items():
        w = int(w)
        if w >= pws: continue
        P = SP.get(f"{lg['season']}-{w}"); g = G.get(f"{lg['season']}-{w}")
        if not P or not g: continue
        for rid, mid, pt, stt in ws:
            hit = [s for s in stt if s in P]
            if not stt or len(hit) / len(stt) < .9 or not pt: continue
            t = 0
            for s in hit:
                v = B.pts(P[s], sc); c = C.get(pos.get(s))
                if c: v = max(0, c[0] + sum(c[1:6]) * v + (0 if w <= 2 else c[8] + c[9]))
                t += v
            if t > 30: byw[w].append((pt, t, g[0]))
    acc = []  # (r, G)
    for w in sorted(byw):
        if len(acc) >= 2 * len(byw[w]):
            n = len(acc); sA = sum(r - gg for r, gg in acc); cA = max(-25, min(25, sA / (n + 12)))
            gbar = st.mean(gg for _, gg in acc); cB = gbar + cA
            cC = sum(r for r, _ in acc) / (n + 12)
            for pt, t, gg in byw[w]: rows.append((lg["season"], kind, pt, t, cA, cB, cC))
        acc += [(pt - t, gg) for pt, t, gg in byw[w]]
def rep(nm, rs):
    if len(rs) < 200: return
    out = [nm.ljust(18), f"n {len(rs):6d}"]
    for lab, i in (("A shipped", 4), ("B +level", 5), ("C raw", 6), ("D none", None)):
        e = [r[2] - r[3] - (r[i] if i else 0) for r in rs]
        out.append(f"{lab}: MAE {st.mean(abs(x) for x in e):5.1f} miss {st.mean(e):+5.1f} above {sum(x > 0 for x in e) / len(e):.0%}")
    print(" | ".join(out))
for y in sorted({r[0] for r in rows}): rep(str(y), [r for r in rows if r[0] == y])
rep("all", rows)
for k in sorted({r[1] for r in rows}): rep(k, [r for r in rows if r[1] == k])
big = [r for r in rows if r[4] <= -15]; rep("A says <= -15", big)
