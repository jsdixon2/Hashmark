"""v213: team middle-half range centred on each league-season level from its earlier weeks (the app adds lgCal).
Run backtest/e30_team.py first (writes .build/agents/a3/work/e30_rows.pkl). Prints z25/z75 fit 2021-24 and 2025/2026 coverage."""
import os; os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))
import pickle, collections, statistics as st
R = pickle.load(open(".build/agents/a3/work/e30_rows.pkl", "rb"))
# prospective league level: mean (actual - mu) over this league-season's earlier weeks (all teams), like the app's lgCal; 0 until 2 weeks
by = collections.defaultdict(list)
for r in R: by[(r[7], r[0])].append(r)
X = []
for k, rs in by.items():
    wk = collections.defaultdict(list)
    for r in rs: wk[r[8]].append(r)
    acc = []
    for w in sorted(wk):
        cal = st.mean(acc) if len(acc) >= 2 * len(wk[w]) else 0.0
        for r in wk[w]: X.append((r[0], r[2] + cal, r[3], r[4], r[1]))
        acc += [r[4] - r[2] for r in wk[w]]
def qt(xs, p): xs = sorted(xs); i = (len(xs) - 1) * p; lo = int(i); return xs[lo] + (xs[min(len(xs) - 1, lo + 1)] - xs[lo]) * (i - lo)
tr = [x for x in X if x[0] <= 2024]; z = [(x[3] - x[1]) / x[2] for x in tr]
Z25, Z75, Z10, Z90 = qt(z, .25), qt(z, .75), qt(z, .1), qt(z, .9)
print("centred on league level: z25 %.3f z75 %.3f | z10 %.3f z90 %.3f" % (Z25, Z75, Z10, Z90))
for y in (2025, 2026):
    t = [x for x in X if x[0] == y]
    for nm, a, b in (("old mid (-.463/1.032)", -.463, 1.032), ("centred mid", Z25, Z75)):
        lo = sum(x[3] < x[1] + a * x[2] for x in t) / len(t); hi = sum(x[3] > x[1] + b * x[2] for x in t) / len(t)
        print(y, nm, "inside %.3f below %.3f above %.3f width %.1f" % (1 - lo - hi, lo, hi, st.mean((b - a) * x[2] for x in t)))
    print(y, "median actual - centred mu: %.1f   share above summed projection: %.3f" % (st.median(x[3] - x[1] for x in t), sum(x[3] > x[4] for x in t) / len(t)))
