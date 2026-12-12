"""x41 (owner 2026-12-12): players back from injury. For each x39 episode with return games: snaps vs before (the
"pitch count"), PPR vs pre-injury PPG, and real minus Sleeper's projection / Hashmark's projection (proj_panel replay,
2021-26) in return games 1, 2 and 3-4, by absence length, body part, kind (IR vs Out tag), position, age and the
practice status on the return week's report. Groups are checked in two halves (2018-21 / 2022-26) with CIs; a
correction counts only if it is the same sign and real in both halves AND improves Hashmark's MAE held out."""
import pickle, sys, collections, statistics as st, random, math
sys.path.insert(0, "scripts"); import proj_panel as PP
E = [e for e in pickle.load(open("/tmp/x39_eps.pkl", "rb")) if e["kind"] not in ("res_R59", "res_R40", "res_A01", "res_I01", "res_R33", "illness") and e["body"] != "illness"]
HM = {}
for r in PP.build(seasons=range(2021, 2027)): HM[(r["s"], r["w"], r["pid"])] = (r["hm"], r["base"])
random.seed(5)
def ci(xs):
    if len(xs) < 5: return (float("nan"),) * 3
    m = st.mean(xs); bs = sorted(st.mean(random.choices(xs, k=len(xs))) for _ in range(1000)); return m, bs[25], bs[974]
rows = []
for e in E:
    for i, g in enumerate(e["ret"]):
        hm = HM.get((e["y"], g["w"], e["sid"]))
        rows.append(dict(e=e, k=i + 1, ppr=g["ppr"], snap=g["snap"], sl=g["sl"], hm=hm[0] if hm else None, prac=g["prac"] or "", rep=g["rep"] or ""))
def length(e): return "1 game" if e["miss"] == 1 else "2-3" if e["miss"] <= 3 else "4-7" if e["miss"] <= 7 else "8+"
def show(title, key, filt=lambda r: True, ks=(1, 2, (3, 4))):
    print("==", title)
    groups = collections.defaultdict(list)
    for r in rows:
        if not filt(r): continue
        kk = r["k"] if r["k"] <= 2 else (3, 4)
        groups[(key(r), kk)].append(r)
    for (g, kk), X in sorted(groups.items(), key=lambda t: (str(t[0][0]), str(t[0][1]))):
        if len(X) < 20: continue
        sn = [r["snap"] / r["e"]["pre_snap"] for r in X if r["snap"] is not None and r["e"]["pre_snap"]]
        pp = [r["ppr"] - r["e"]["pre_ppg"] for r in X if r["e"]["pre_ppg"] is not None]
        A = [r["ppr"] - r["sl"] for r in X if r["sl"] is not None and r["sl"] >= 3 and r["e"]["y"] <= 2021]
        B = [r["ppr"] - r["sl"] for r in X if r["sl"] is not None and r["sl"] >= 3 and r["e"]["y"] >= 2022]
        H = [r["ppr"] - r["hm"] for r in X if r["hm"] is not None and r["sl"] is not None and r["sl"] >= 3]
        f = lambda t: "%+.2f [%+.2f,%+.2f]" % t
        print(f"{str(g):12s} game {str(kk):6s} n{len(X):4d} snaps x{st.median(sn) if sn else float('nan'):.2f} | vs pre PPG {st.mean(pp) if pp else float('nan'):+.2f} | vs Sleeper 18-21 {f(ci(A))} n{len(A)} 22-26 {f(ci(B))} n{len(B)} | vs Hashmark {f(ci(H))} n{len(H)}")
show("all returns", lambda r: "all")
show("by absence length", lambda r: length(r["e"]))
show("by kind", lambda r: "IR" if r["e"]["first_status"] == "RES" else "Out tag")
show("by body part", lambda r: r["e"]["body"], ks=(1,))
show("by position", lambda r: r["e"]["pos"])
show("by practice on return week", lambda r: ("full" if "Full" in r["prac"] else "limited" if "Limited" in r["prac"] else "DNP" if "Not" in r["prac"] else "none") + ("/Q" if r["rep"] == "Questionable" else ""), filt=lambda r: r["k"] == 1)
show("IR returns by length", lambda r: length(r["e"]), filt=lambda r: r["e"]["first_status"] == "RES")
pickle.dump(rows, open("/tmp/x41_rows.pkl", "wb"))
