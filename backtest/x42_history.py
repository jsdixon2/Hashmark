"""x42 (owner 2026-12-12): injury history and later seasons. Per player-season 2016-25 -> next season: availability (share of
team games played), PPG when playing, and new injury episodes. Groups (from x39 episodes, regulars only):
season-ending (IR/RES, never returned), major lower-body season-ending (knee/achilles/foot: ACL/Achilles/Lisfranc stand-in;
reports name only the body part), 2+ season-ending in his history, soft tissue (hamstring/calf/groin/quad) episode, repeat of
the same body part, and controls matched on position, age band and PPG band. Halves: base season 2016-20 vs 2021-25."""
import pickle, statistics as st, collections, random
E = [e for e in pickle.load(open("/tmp/x39_eps.pkl", "rb")) if e["kind"] not in ("res_R59", "res_R40", "res_A01", "res_I01", "res_R33", "illness") and e["body"] != "illness"]
P = pickle.load(open("/tmp/x39_pw.pkl", "rb")); PWT, info = P["PWT"], P["info"]
def season(y, g):
    L = PWT.get((y, g))
    if not L: return None
    pl = [x for x in L if x[1]]
    return dict(tg=len(L), gp=len(pl), ppg=st.mean(x[2] for x in pl) if pl else None, snap=st.mean(x[3] for x in pl if x[3] is not None) if any(x[3] is not None for x in pl) else None)
def age(g, y):
    b = (info.get(g) or {}).get("birth") or ""
    try: return y - int(b[:4]) - (1 if int(b[5:7]) >= 9 else 0)
    except Exception: return None
byp = collections.defaultdict(list)
for e in E: byp[e["g"]].append(e)
rows = []
for (y, g), L in PWT.items():
    if y > 2025: continue
    s0 = season(y, g); s1 = season(y + 1, g)
    if not s0 or s0["gp"] < 4 or (s0["ppg"] or 0) < 6: continue
    pos = (info.get(g) or {}).get("pos"); a = age(g, y)
    hist = [e for e in byp[g] if e["y"] < y or (e["y"] == y)]
    ey = [e for e in byp[g] if e["y"] == y]
    se = [e for e in ey if e["first_status"] == "RES" and not e["returned"]]
    se_all = [e for e in hist if e["first_status"] == "RES" and not e["returned"]]
    soft = [e for e in ey if e["body"] in ("hamstring", "calf", "groin", "quad")]
    bodies = collections.Counter(e["body"] for e in hist if e["body"])
    rows.append(dict(y=y, g=g, pos=pos, age=a, ppg0=s0["ppg"], gp0=s0["gp"], tg0=s0["tg"], s1=s1, se=bool(se),
                     se_major=any(e["body"] in ("knee", "achilles", "foot") for e in se), se_n=len(se_all), soft=bool(soft),
                     repeat=any(v >= 2 for v in bodies.values()), soft_rep=sum(bodies[b] for b in ("hamstring", "calf", "groin", "quad")) >= 2,
                     n_eps=len(ey), n_hist=len(hist),
                     next_eps=[e for e in byp[g] if e["y"] == y + 1], soft_next=any(e["body"] in ("hamstring", "calf", "groin", "quad") for e in byp[g] if e["y"] == y + 1)))
print("player-seasons", len(rows))
def band(r): return (r["pos"], min(4, int(r["ppg0"] // 4)), "young" if (r["age"] or 26) <= 25 else "mid" if (r["age"] or 26) <= 28 else "old")
def outcome(r):
    s1 = r["s1"]
    if not s1 or s1["tg"] == 0: return None
    return dict(avail=s1["gp"] / s1["tg"], ppg=s1["ppg"], ratio=(s1["ppg"] / r["ppg0"]) if s1["ppg"] else None, anyep=1 if r["next_eps"] else 0, soft=1 if r["soft_next"] else 0)
random.seed(11)
def compare(name, f, half=None):
    X = [r for r in rows if f(r) and outcome(r) and (half is None or half(r))]
    C = collections.defaultdict(list)
    for r in rows:
        if not f(r) and outcome(r) and (half is None or half(r)): C[band(r)].append(r)
    if len(X) < 12: print(f"{name:40s} n {len(X)} too few"); return
    d = collections.defaultdict(list)
    for r in X:
        cs = C.get(band(r))
        if not cs or len(cs) < 5: continue
        o = outcome(r); oc = [outcome(c) for c in cs]
        d["avail"].append(o["avail"] - st.mean(x["avail"] for x in oc))
        if o["ratio"] is not None:
            rr = [x["ratio"] for x in oc if x["ratio"] is not None]
            if rr: d["ratio"].append(o["ratio"] - st.mean(rr))
        d["anyep"].append(o["anyep"] - st.mean(x["anyep"] for x in oc)); d["soft"].append(o["soft"] - st.mean(x["soft"] for x in oc))
        d["retired"].append((1 if not r["s1"] or r["s1"]["gp"] == 0 else 0))
    def c(xs):
        if len(xs) < 8: return "  n/a"
        bs = sorted(st.mean(random.choices(xs, k=len(xs))) for _ in range(1000)); return f"{st.mean(xs):+.3f} [{bs[25]:+.3f},{bs[974]:+.3f}]"
    print(f"{name:40s} n {len(X):4d} | games played share {c(d['avail'])} | PPG vs this year {c(d['ratio'])} | new injury {c(d['anyep'])} | soft-tissue {c(d['soft'])}")
H1 = lambda r: r["y"] <= 2020; H2 = lambda r: r["y"] >= 2021
for nm, f in (("season-ending injury (any)", lambda r: r["se"]), ("season-ending knee/achilles/foot", lambda r: r["se_major"]),
              ("2+ season-ending in history", lambda r: r["se_n"] >= 2), ("soft-tissue episode this season", lambda r: r["soft"]),
              ("2+ soft-tissue episodes (history)", lambda r: r["soft_rep"]), ("same body part twice+ (history)", lambda r: r["repeat"]),
              ("2+ episodes this season", lambda r: r["n_eps"] >= 2), ("3+ episodes in history", lambda r: r["n_hist"] >= 3), ("any episode this season", lambda r: r["n_eps"] >= 1)):
    for hn, h in (("all", None), ("16-20", H1), ("21-25", H2)): compare(f"{nm} [{hn}]", f, h)
pickle.dump(rows, open("/tmp/x42_rows.pkl", "wb"))
