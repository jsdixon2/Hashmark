"""x46: the waiver 4-week vector (wvVec) counts a player tagged Out at 0 this week and 60% of his rate in each of the next
3 weeks (IR/PUP 0 for all 4). From x39 episodes that START with an Out/Doubtful tag (not RES): real points in the 3 team
games after the first missed one vs rate (pre-injury PPG) x availability. Flat .6 (shipped) vs a fitted week curve vs
per-body-part curves (fit 2016-21, held out 2022-26)."""
import pickle, statistics as st, collections, random
E = [e for e in pickle.load(open("/tmp/x39_eps.pkl", "rb")) if e["first_status"] != "RES" and e["kind"] == "out" and e["body"] not in (None, "illness") and e["wk_left"] >= 4 and e["pre_ppg"]]
P = pickle.load(open("/tmp/x39_pw.pkl", "rb"))["PWT"]
for e in E:
    L = P[(e["y"], e["g"])]; ws = [x[0] for x in L]; i = ws.index(e["w0"]); nxt = L[i + 1:i + 4]
    e["real3"] = [x[2] if x[1] else 0.0 for x in nxt]; e["pl3"] = [1 if x[1] else 0 for x in nxt]
E = [e for e in E if len(e["real3"]) == 3]
tr = [e for e in E if e["y"] <= 2021]; te = [e for e in E if e["y"] >= 2022]
def curve(X): return [st.mean(e["pl3"][k] for e in X) for k in range(3)]
C = curve(tr); print("n", len(tr), len(te), "fitted availability weeks 2-4:", [round(c, 2) for c in C], "held-out actual", [round(c, 2) for c in curve(te)])
# scoring rate when playing after return vs pre ppg
rr = [sum(r for r, p in zip(e["real3"], e["pl3"])) / max(1, sum(e["pl3"])) / e["pre_ppg"] for e in tr if sum(e["pl3"])]
print("PPG when back / pre-injury PPG (train median)", round(st.median(rr), 2))
mae = lambda X, f: st.mean(abs(sum(f(e)) - sum(e["real3"])) for e in X)
BP = {}
for b in {e["body"] for e in tr}:
    X = [e for e in tr if e["body"] == b]
    if len(X) >= 25: BP[b] = curve(X)
random.seed(9)
for nm, f in (("flat .6 (shipped)", lambda e: [e["pre_ppg"] * .6] * 3), ("fitted week curve", lambda e: [e["pre_ppg"] * c for c in C]),
              ("body-part curves", lambda e: [e["pre_ppg"] * c for c in BP.get(e["body"], C)])):
    print(f"  {nm:22s} train {mae(tr, f):.3f}  held out {mae(te, f):.3f}")
print({b: [round(x, 2) for x in v] for b, v in BP.items()})
d = [abs(sum([e["pre_ppg"] * .6] * 3) - sum(e["real3"])) - abs(sum(e["pre_ppg"] * c for c in BP.get(e["body"], C)) - sum(e["real3"])) for e in te]
bs = sorted(st.mean(random.choices(d, k=len(d))) for _ in range(2000)); print("body vs flat held-out gain", round(st.mean(d), 3), "CI", round(bs[50], 3), round(bs[1949], 3))
d = [abs(sum([e["pre_ppg"] * .6] * 3) - sum(e["real3"])) - abs(sum(e["pre_ppg"] * c for c in C) - sum(e["real3"])) for e in te]
bs = sorted(st.mean(random.choices(d, k=len(d))) for _ in range(2000)); print("curve vs flat held-out gain", round(st.mean(d), 3), "CI", round(bs[50], 3), round(bs[1949], 3))
