"""x45: the player page's "Beats tough coverage" / "Shrinks vs tough Ds" tag (coverageBeater: his average vs defenses
ranked 22nd+ in points allowed to his position / his season average, >= .95 = beats). Replayed with proj_panel rows
2021-26 (PPR): at each later game against a tough defense, real points minus Hashmark's projection (and Sleeper's) by the
tag he carried going in. If the tag means something, "beats" players should beat their projection vs tough Ds more."""
import sys, collections, statistics as st, random
sys.path.insert(0, "scripts"); import proj_panel as PP
rows = PP.build(seasons=range(2021, 2027), feats=True)
by = collections.defaultdict(list)
for r in rows: by[(r["s"], r["pid"])].append(r)
random.seed(4); out = collections.defaultdict(list)
for k, L in by.items():
    L.sort(key=lambda r: r["w"]); past = []
    for r in L:
        if r["rk"] is not None and r["rk"] >= 22 and r["base"] >= 5 and len(past) >= 3:
            tough = [x for x in past if x["rk"] is not None and x["rk"] >= 22]
            if tough:
                m = st.mean(x["a"] for x in past)
                if m > 0:
                    idx = st.mean(x["a"] for x in tough) / m; tag = "beats" if idx >= .95 else "shrinks"
                    out[(tag, "A" if r["s"] <= 2023 else "B")].append((r["a"] - r["hm"], r["a"] - r["base"], len(tough)))
        past.append(r)
def ci(xs):
    bs = sorted(st.mean(random.choices(xs, k=len(xs))) for _ in range(1000)); return f"{st.mean(xs):+.2f} [{bs[25]:+.2f},{bs[974]:+.2f}]"
for (tag, h), X in sorted(out.items()):
    print(f"{tag:8s} {'2021-23' if h=='A' else '2024-26'} n {len(X):5d} | real - Hashmark {ci([x[0] for x in X])} | real - Sleeper {ci([x[1] for x in X])}")
for h in ("A", "B"):
    b = [x[0] for x in out[("beats", h)]]; s = [x[0] for x in out[("shrinks", h)]]
    d = [random.choice(b) - random.choice(s) for _ in range(1)]
    bs = sorted(st.mean(random.choices(b, k=len(b))) - st.mean(random.choices(s, k=len(s))) for _ in range(1000))
    print(h, "beats minus shrinks (vs Hashmark)", f"{st.mean(b) - st.mean(s):+.2f} [{bs[25]:+.2f},{bs[974]:+.2f}]")
