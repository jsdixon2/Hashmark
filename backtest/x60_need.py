"""x60 step 3: what does reaching for a needed position cost? Board = starter odds x weight (SF 1.3/1.4/1/.8, 1QB .7/1.2/1/.8), each class
scored by a model that never saw it. At every slot 1-36 (players above it on the board are gone): best available vs the best player of
the needed position when he is at most g board places lower. Mean real rookie value (rv) and hit rate, averaged over the 4 needs."""
import io, contextlib, json, numpy as np
with contextlib.redirect_stdout(io.StringIO()): import x60_fit as T
for nm,w,sl in (("SF",dict(QB=1.3,RB=1.4,WR=1,TE=.8),T.SL),("1QB",dict(QB=.7,RB=1.2,WR=1,TE=.8),json.load(open("x60_slot_1qb.json"))["fit_all"])):
    T.SL=sl; boards=[]; allr=[];P=[]
    for D in range(2016,2024):
        te=[r for r in T.R if r["D"]==D]; p=T.fp([r for r in T.R if r["D"]!=D],te,"pwu",T.hit,"log")
        q=[a*w[r["pos"]] for a,r in zip(p,te)]; allr+=te;P+=q; boards.append([te[i] for i in sorted(range(len(te)),key=lambda i:-q[i])])
    T.show(nm+" fixed weights",T.ev(allr,P))
    for lo,hi in ((0,12),(12,36)):
        for g in (0,1,2,3,4,6,8,12):
            per=[];h=[];ch=0
            for B in boards:
                V=[T.rv(r) for r in B]; H=[T.hit(r) for r in B]
                for s in range(lo,hi):
                    for q in T.POS:
                        j=next((k for k in range(s,s+g+1) if B[k]["pos"]==q),s); ch+=j!=s; per.append((V[j]-V[s])); h.append(H[j]-H[s])
            n=len(per); by=np.array(per).reshape(8,-1).mean(1); bs=[by[np.random.default_rng(i).integers(0,8,8)].mean() for i in range(2000)]
            print(f"  {nm} slots {lo+1}-{hi} reach<={g}: changed {ch/n:.2f}  value {np.mean(per):+.0f} per pick (CI {np.percentile(bs,2.5):+.0f}..{np.percentile(bs,97.5):+.0f}), per change {sum(per)/max(1,ch):+.0f}, hits per change {sum(h)/max(1,ch):+.3f}")
        print("   mean value at these slots",round(np.mean([T.rv(B[s]) for B in boards for s in range(lo,hi)])))
