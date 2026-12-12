"""x41b: does any return-game correction improve Hashmark's projection (MAE) held out? Multiplier m on hm for a group,
fit 2021-23 (min MAE), tested 2024-26; baseline = no change. Also vs all player-weeks: average real - hm for comparison."""
import pickle, statistics as st, random, sys, collections
rows = [r for r in pickle.load(open("/tmp/x41_rows.pkl", "rb")) if r["hm"] is not None and r["sl"] is not None and r["sl"] >= 3]
grid = [x / 100 for x in range(60, 131)]
random.seed(7)
def test(name, f):
    tr = [r for r in rows if f(r) and r["e"]["y"] <= 2023]; te = [r for r in rows if f(r) and r["e"]["y"] >= 2024]
    if len(tr) < 15 or len(te) < 10: print(f"{name:34s} too few {len(tr)}/{len(te)}"); return
    m = min(grid, key=lambda g: sum(abs(r["hm"] * g - r["ppr"]) for r in tr))
    a = st.mean(abs(r["hm"] - r["ppr"]) for r in te); b = st.mean(abs(r["hm"] * m - r["ppr"]) for r in te)
    d = [abs(r["hm"] - r["ppr"]) - abs(r["hm"] * m - r["ppr"]) for r in te]; bs = sorted(st.mean(random.choices(d, k=len(d))) for _ in range(1000))
    print(f"{name:34s} fit x{m:.2f} (n {len(tr)}) | held out n {len(te)} MAE {a:.3f} -> {b:.3f}  gain {a-b:+.3f} [{bs[25]:+.3f},{bs[974]:+.3f}]")
k = lambda r: r["k"]
test("all game 1", lambda r: k(r) == 1)
test("all game 2", lambda r: k(r) == 2)
test("all games 3-4", lambda r: k(r) >= 3)
for p in ("QB", "RB", "WR", "TE"):
    test(f"{p} game 1", lambda r, p=p: k(r) == 1 and r["e"]["pos"] == p); test(f"{p} game 2", lambda r, p=p: k(r) == 2 and r["e"]["pos"] == p)
for b in ("hand", "knee", "hamstring", "concussion", "ankle", "shoulder", "foot"):
    test(f"{b} game 1", lambda r, b=b: k(r) == 1 and r["e"]["body"] == b); test(f"{b} game 2", lambda r, b=b: k(r) == 2 and r["e"]["body"] == b)
test("missed 4+ game 1", lambda r: k(r) == 1 and r["e"]["miss"] >= 4)
test("missed 8+ game 1", lambda r: k(r) == 1 and r["e"]["miss"] >= 8)
test("IR return game 1", lambda r: k(r) == 1 and r["e"]["first_status"] == "RES")
test("questionable on return game 1", lambda r: k(r) == 1 and r["rep"] == "Questionable")
test("QB not hand game 1", lambda r: k(r) == 1 and r["e"]["pos"] == "QB" and r["e"]["body"] != "hand")
