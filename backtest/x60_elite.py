"""x60 step 4: (a) does an elite-recruit term, position-specific recruiting or age-adjusted production add to pwu? LOCO on 2016-23 and strict 2021-23, final
season + 1-2 earlier. (b) reach rule with a limit on the board value given up (key ratio)."""
import io, contextlib, json, numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import log_loss, roc_auc_score
with contextlib.redirect_stdout(io.StringIO()): import x60_fit as T
W=dict(QB=1.3,RB=1.4,WR=1,TE=.8); base=T.F
def F(r,kind,cur):
    x=base(r,"pwu",cur); rec=T.X["rec"].get(r["id"]) or 0; prod=x[4]; q=[1.*(r["pos"]==p) for p in T.POS]
    if "e" in kind: x=x+[max(0,rec-.95)*20]
    if "p" in kind: x=x+[max(0,prod-.8)*5]
    if "x" in kind: x=x+[max(0,rec-.9)*10*max(0,prod-.7)*3.3]
    if "s" in kind: x=x+[(rec-.85)*10*(rec>0)*a for a in q[1:]]
    if "t" in kind: x=x+[prod*a for a in q[1:]]
    return x
T.F=F; S={0:T.R,1:[r for r in T.SN if r["ahead"]==1],2:[r for r in T.SN if r["ahead"]==2]}
keep={}
for kind in ("0","0e","0p","0x","0ex","0s","0t"):
    out=[]
    for ah in (0,1,2):
        A=[];P=[]
        for D in range(2016,2024):
            te=[r for r in S[ah] if r["D"]==D]
            if not te: continue
            A+=te; P+=list(T.fp([r for r in T.R if r["D"]!=D],te,kind,T.hit,"log"))
        y=[T.hit(r) for r in A]; e=T.ev(A,[a*W[r["pos"]] for a,r in zip(P,A)]); 
        if ah==0: keep[kind]=(A,P)
        top=[i for i in range(len(P)) if P[i]>=.35]
        out.append(f"[{ah}] ll {log_loss(y,P):.4f} auc {roc_auc_score(y,P):.4f} top12 {e['top12']['hits']} {e['top12']['value']:.3f} top24 {e['top24']['hits']} {e['top24']['value']:.3f} cal35+ n{len(top)} said {np.mean([P[i] for i in top]):.2f} hit {np.mean([y[i] for i in top]):.2f}")
    print(kind,"\n   "+"\n   ".join(out))
A,P=keep["0"]
rr=lambda i:T.X["rec"].get(A[i]["id"]) or 0
for lo,hi in ((0,.001),(.001,.85),(.85,.9),(.9,.95),(.95,.98),(.98,1.1)):
    ix=[i for i in range(len(A)) if lo<=rr(i)<hi]; print("rating",lo,hi,"n",len(ix),"said",round(sum(P[i] for i in ix),1),"hits",sum(T.hit(A[i]) for i in ix))
    ix=[i for i in ix if P[i]>=.1]; print("     odds 10%+ n",len(ix),"said",round(sum(P[i] for i in ix),1),"hits",sum(T.hit(A[i]) for i in ix))
for nm in ("SF","1QB"):
    if nm=="1QB": W=dict(QB=.7,RB=1.2,WR=1,TE=.8); T.SL=json.load(open("x60_slot_1qb.json"))["fit_all"]
    print(nm)
    print("== reach with a value floor")
    bd=[]
    for D in range(2016,2024):
        ix=sorted([i for i in range(len(A)) if A[i]["D"]==D],key=lambda i:-P[i]*W[A[i]["pos"]]); bd.append([(A[i],P[i]*W[A[i]["pos"]]) for i in ix])
    for lo,hi in ((0,12),(12,36)):
        for f in (.95,.9,.85,.8,.7,.6,.5):
            per=[];ch=0;hh=0
            for B in bd:
                for s in range(lo,hi):
                    for q in T.POS:
                        j=next((k for k in range(s,s+13) if B[k][0]["pos"]==q and B[k][1]>=f*B[s][1]),s); ch+=j!=s; per.append(T.rv(B[j][0])-T.rv(B[s][0])); hh+=T.hit(B[j][0])-T.hit(B[s][0])
            by=np.array(per).reshape(8,-1).mean(1); bs=[by[np.random.default_rng(i).integers(0,8,8)].mean() for i in range(2000)]
            print(f"  slots {lo+1}-{hi} floor {f}: changed {ch/len(per):.2f} value {np.mean(per):+.0f} (CI {np.percentile(bs,2.5):+.0f}..{np.percentile(bs,97.5):+.0f}) per change {sum(per)/max(1,ch):+.0f} hits {hh/max(1,ch):+.3f}")
