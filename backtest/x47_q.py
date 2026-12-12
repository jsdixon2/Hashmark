"""x47a: questionable play rate by practice x position x body part x recent games missed. Population like e33_q: official
report Questionable, QB-TE regulars (PPG >= 8 PPR in games before), team played that week; played = any offensive snap or
a stat line. Fit 2016-23, held out 2024-26. Models: Q127 table (shipped), + body-part logit shift, + "missed last week"
shift, + both; graded by log loss and Brier, calibration by bin."""
import pickle, math, statistics as st, collections, random
P = pickle.load(open("/tmp/x39_pw.pkl", "rb")); PWT, info = P["PWT"], P["info"]
Q127 = {"FP": {"QB": 85, "RB": 95, "WR": 90, "TE": 90}, "LP": {"QB": 45, "RB": 75, "WR": 75, "TE": 80}, "DNP": {"QB": 35, "RB": 55, "WR": 65, "TE": 55}}
def prac(s):
    s = (s or "").lower()
    return "DNP" if "did not" in s or s == "out" else "LP" if "limited" in s else "FP" if "full" in s else None
R = []
for (y, g), L in PWT.items():
    pos = (info.get(g) or {}).get("pos")
    if pos not in ("QB", "RB", "WR", "TE"): continue
    for i, x in enumerate(L):
        if x[6] != "Questionable": continue
        past = [z for z in L[:i] if z[1]]
        if len(past) < 2 or st.mean(z[2] for z in past) < 8: continue
        pr = prac(x[8]); prev = L[i - 1] if i else None
        R.append(dict(y=y, pos=pos, pr=pr, body=x[7] or "none", played=1 if x[1] else 0, missed_last=1 if prev and not prev[1] else 0,
                      wks_q=sum(1 for z in L[max(0, i - 3):i] if z[6] == "Questionable")))
print("rows", len(R), "played", round(st.mean(r["played"] for r in R), 3), collections.Counter(r["pr"] for r in R))
lg = lambda p: math.log(p / (1 - p)); sg = lambda z: 1 / (1 + math.exp(-z))
def base(r): return (Q127[r["pr"]][r["pos"]] if r["pr"] else 70) / 100
tr = [r for r in R if r["y"] <= 2023]; te = [r for r in R if r["y"] >= 2024]
def fit_shift(X, key, k=20):
    out = {}
    for v in {r[key] for r in X}:
        Z = [r for r in X if r[key] == v]
        # one-step logit shift: mean residual / mean p(1-p), shrunk by n/(n+k)
        num = sum(r["played"] - base(r) for r in Z); den = sum(base(r) * (1 - base(r)) for r in Z)
        out[v] = (num / den) * len(Z) / (len(Z) + k) if den else 0
    return out
def ll(X, f): return -st.mean(r["played"] * math.log(f(r)) + (1 - r["played"]) * math.log(1 - f(r)) for r in X)
def br(X, f): return st.mean((f(r) - r["played"]) ** 2 for r in X)
cl = lambda p: min(.995, max(.005, p))
B = fit_shift(tr, "body"); M = fit_shift(tr, "missed_last")
models = {"shipped Q127": lambda r: cl(base(r)), "+ body part": lambda r: cl(sg(lg(cl(base(r))) + B.get(r["body"], 0))),
          "+ missed last week": lambda r: cl(sg(lg(cl(base(r))) + M.get(r["missed_last"], 0)))}
# both: fit body after missed
for r in tr: r["_b"] = sg(lg(cl(base(r))) + M.get(r["missed_last"], 0))
def fit2(X):
    out = {}
    for v in {r["body"] for r in X}:
        Z = [r for r in X if r["body"] == v]; num = sum(r["played"] - r["_b"] for r in Z); den = sum(r["_b"] * (1 - r["_b"]) for r in Z)
        out[v] = (num / den) * len(Z) / (len(Z) + 20) if den else 0
    return out
B2 = fit2(tr); models["+ both"] = lambda r: cl(sg(lg(cl(base(r))) + M.get(r["missed_last"], 0) + B2.get(r["body"], 0)))
print("body shifts", {k: round(v, 2) for k, v in sorted(B.items(), key=lambda t: t[1])}); print("missed-last shift", {k: round(v, 2) for k, v in M.items()})
for nm, f in models.items(): print(f"  {nm:20s} train LL {ll(tr, f):.4f} Brier {br(tr, f):.4f} | held out LL {ll(te, f):.4f} Brier {br(te, f):.4f}")
for y in (2024, 2025, 2026):
    X = [r for r in te if r["y"] == y]; print(" ", y, len(X), " ".join(f"{nm}: {ll(X, f):.4f}" for nm, f in models.items()))
print("held-out play rates by body (n>=25):")
for b in sorted({r["body"] for r in te}):
    X = [r for r in te if r["body"] == b]
    if len(X) >= 25: print(f"   {b:11s} n {len(X):4d} played {st.mean(r['played'] for r in X):.2f} shipped said {st.mean(base(r) for r in X):.2f} body model {st.mean(models['+ both'](r) for r in X):.2f}")
X = [r for r in te if r["missed_last"]]; print("   missed last week n", len(X), "played", round(st.mean(r["played"] for r in X), 2), "shipped", round(st.mean(base(r) for r in X), 2))
X = [r for r in te if not r["missed_last"]]; print("   played last week n", len(X), "played", round(st.mean(r["played"] for r in X), 2), "shipped", round(st.mean(base(r) for r in X), 2))
pickle.dump(dict(B2=B2, M=M, B=B), open("/tmp/x47q.pkl", "wb"))
