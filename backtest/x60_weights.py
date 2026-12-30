"""x60 step 2: position weights for the board (order = starter odds x weight), chosen on the training classes only, graded on the
held-out class; Superflex and 1QB; plus minimum-volume variants of the production score. Same data as x60_fit.py."""
import json, itertools, math, sys, io, contextlib, collections
import numpy as np
with contextlib.redirect_stdout(io.StringIO()):
    import x60_fit as T
SF=T.SL; Q1=json.load(open("x60_slot_1qb.json"))["fit_all"]; Ds=list(range(2016,2024))
G=list(itertools.product((.4,.7,1,1.3,1.6,2,2.5),(.7,.85,1,1.2,1.4),(.3,.45,.6,.8,1)))
def val(rows,p,k=(12,24)):
    out=[]
    for kk in k:
        a=b=0
        for D in {r["D"] for r in rows}:
            ix=[i for i,r in enumerate(rows) if r["D"]==D]; V={i:T.rv(rows[i]) for i in ix}
            a+=sum(V[i] for i in sorted(ix,key=lambda i:-p[i])[:kk]); b+=sum(sorted(V.values())[::-1][:kk])
        out.append(a/b)
    return sum(out)/len(out)
W=lambda g:dict(QB=g[0],RB=g[1],WR=1,TE=g[2])
def ap(rows,p,w): return [a*w[r["pos"]] for a,r in zip(p,rows)]
for nm,sl in (("SF",SF),("1QB",Q1)):
    T.SL=sl
    for ah in (0,1,2):
        S=T.R if ah==0 else [r for r in T.SN if r["ahead"]==ah]
        O={}
        for D in Ds:
            te=[r for r in S if r["D"]==D]
            if te: O[D]=(te,T.fp([r for r in T.R if r["D"]!=D],te,"pwu",T.hit,"log"))
        allr=[];P=[];chosen=[]
        if ah==0:
            base=O
        for D in O:
            tr=[(r,p) for d in base if d!=D for r,p in zip(*base[d])]; rr=[a for a,_ in tr]; pp=[b for _,b in tr]
            g=max(G,key=lambda g:val(rr,ap(rr,pp,W(g)))); chosen.append(g); te,p=O[D]; allr+=te; P+=ap(te,p,W(g))
        pv=T.PV if nm=="SF" else T.PV1
        print("==",nm,ah,"weights picked per held-out class",collections.Counter(chosen).most_common(4))
        T.show("shipped",T.ev(allr,[r["score"]*pv[r["pos"]] for r in allr])); T.show("odds x fitted weight",T.ev(allr,P))
        if ah==0:
            rr=[r for d in base for r in base[d][0]]; pp=[x for d in base for x in base[d][1]]
            sc=sorted(((val(rr,ap(rr,pp,W(g))),g) for g in G),reverse=True); print("  all classes best:",sc[:6])
            wins=sum(val(O[D][0],ap(*O[D],W(sc[0][1])))>val(O[D][0],[r["score"]*pv[r["pos"]] for r in O[D][0]]) for D in O); print("  classes where it beats shipped:",wins,"of",len(O))
T.SL=SF
print("== minimum volume (QB attempts / RB carries)")
for f,l in (("e23_rows","100/50"),("v150","150/75"),("v200","200/100"),("v250","250/100")):
    rows=json.load(open(f"/tmp/b11/{f}.json"))
    P=[];A=[]
    for D in Ds:
        te=[r for r in rows if r["D"]==D]; P+=list(T.fp([r for r in rows if r["D"]!=D],te,"pwu",T.hit,"log")); A+=te
    from sklearn.metrics import log_loss
    e=T.ev(A,P); s=T.ev(A,[r["score"] for r in A]); y=[T.hit(r) for r in A]
    q=[i for i,r in enumerate(A) if r["pos"]=="QB"]; b=[i for i,r in enumerate(A) if r["pos"]=="RB"]
    ll=lambda ix: round(log_loss([y[i] for i in ix],[P[i] for i in ix]),4)
    print(l,"score posAUC",s["posAUC"],"odds",e["posAUC"],"ll all",round(log_loss(y,P),4),"QB",ll(q),"RB",ll(b))
