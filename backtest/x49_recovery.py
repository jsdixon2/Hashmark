"""x49b: how long players miss, by body part and how the absence started (Out/Doubtful tag vs placed on IR/reserve),
2009-26 regulars (x49 episodes, weeks left >= 6 so a short season end doesn't cut the count). Prints median games missed,
share back for the next game, within 3 games, and season over; halves 2009-17 / 2018-26 to check the numbers hold."""
import pickle, statistics as st, collections, json
E = [e for e in pickle.load(open("/tmp/x49_eps.pkl", "rb")) if e["kind"] not in ("res_R59", "res_R40", "res_A01", "res_I02", "res_R33", "illness") and e["body"] not in ("illness", None) and e["wk_left"] >= 6]
out = {}
for start in ("Out tag", "IR / reserve"):
    print("=====", start)
    X0 = [e for e in E if (e["first_status"] == "RES") == (start != "Out tag")]
    for b in sorted({e["body"] for e in X0}):
        X = [e for e in X0 if e["body"] == b]
        if len(X) < 15: continue
        def s(Z): return dict(n=len(Z), med=st.median(e["miss"] if e["returned"] else 99 for e in Z), next=sum(e["returned"] and e["miss"] == 1 for e in Z) / len(Z),
                              in3=sum(e["returned"] and e["miss"] <= 3 for e in Z) / len(Z), over=sum(not e["returned"] for e in Z) / len(Z))
        a, h1, h2 = s(X), s([e for e in X if e["y"] <= 2017]) if len([e for e in X if e["y"] <= 2017]) >= 8 else None, s([e for e in X if e["y"] >= 2018]) if len([e for e in X if e["y"] >= 2018]) >= 8 else None
        med = "season" if a["med"] == 99 else a["med"]
        print(f"  {b:11s} n {a['n']:4d} median missed {med} | back next game {a['next']:.0%} | within 3 {a['in3']:.0%} | season over {a['over']:.0%}" +
              (f" || halves: within 3 {h1['in3']:.0%} / {h2['in3']:.0%}, over {h1['over']:.0%} / {h2['over']:.0%}" if h1 and h2 else ""))
        out[f"{start}|{b}"] = a
json.dump(out, open("/tmp/x49_recovery.json", "w"))
