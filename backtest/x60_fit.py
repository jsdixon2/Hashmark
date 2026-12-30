"""x60 (owner 2026-12-30: are devy scores accurate? why no RBs in the draft plan?). Grades the shipped devy score and the
rookie-board order (score x position weight) against what happened, vs orders built from fitted models.
Rows: e23_rows (draft classes 2016-23) + CFBD rating/usage ids from x60_dump (X60 env, default /tmp/x60.json).
Outcomes per player: hit (top-24 RB/WR, top-12 QB/TE within 3 NFL seasons), rookie value rv = 6800*.93^(slot-1)+150 with slot =
Superflex rookie-draft slot from his NFL pick (x54 fit), 0 if undrafted, and best2 (best two PPR seasons).
Every model row is leave-one-draft-class-out; 'strict' = fit 2016-20, test 2021-23."""
import json, math, os, sys, collections
import numpy as np
from sklearn.linear_model import LogisticRegression, PoissonRegressor
from sklearn.metrics import roc_auc_score
from scipy.stats import spearmanr
R=json.load(open("/tmp/b11/e23_rows.json")); X=json.load(open(os.environ.get("X60","/tmp/x60.json")))
SN=json.load(open("/tmp/b11/e23_rows_snap.json")); by={r["id"]:r for r in R}
SL=json.load(open("../backtest/x54_results.json"))["fit_all"]; POS=["QB","RB","TE","WR"]
PV=dict(QB=1.05,RB=1,WR=1,TE=.8); PV1=dict(QB=.7,RB=1,WR=1,TE=.8)
IDEAL=dict(QB=220,RB=210,WR=200,TE=245)
def rv(r):
    if not r.get("pick"): return 0.
    m=SL[r["pos"]]; s=math.exp(m["a"]+m["b"]*math.log(r["pick"])); return 6800*.93**(s-1)+150
def bo(r):
    c=(r["bo"] or {}).get("cls"); return 1. if c and c<=1 else .8 if c==2 else .55 if c==3 else .3 if r["bo"] else 0
KEYS={"QB":["ypa","tdint","cmp","rush","att"],"RB":["scrim","ts","ypc","x15","rtd"],"WR":["dom","yptpa","ts","x20"],"TE":["dom","yptpa","ts","x20"]}
def F(r,kind,cur):
    x=[1.*(r["pos"]==p) for p in POS]
    W={"WR":.8,"TE":.8,"RB":.85,"QB":.85}[r["pos"]]; b=bo(r); cm=1 if r["p5"] else .9 if r["fbs"] else .8
    wm=1-min(.08,abs(r["wt"]-IDEAL[r["pos"]])/400) if r["pos"]!="QB" and r["wt"] else 1
    prod=(r["score"]/100/cm/wm-(1-W)*b)/W
    rec=X["rec"].get(r["id"]); u=None
    for y in (cur,cur-1):
        v=X["use"].get(f'{r["id"]}|{y}')
        if v and v[0] is not None: u=v;break
    yrs=min(5,r["cls"]) if "cur" not in r else max(3,r["cls_now"])
    base=[prod,b,yrs,1.*r["p5"],1.*(r["fbs"] and not r["p5"]),abs((r["wt"] or IDEAL[r["pos"]])-IDEAL[r["pos"]])/25,rec or 0,0. if rec else 1.]
    uu=[(u[0] or 0),(u[1] or 0),(u[2] or 0),0.] if u else [0,0,0,1.]
    if kind=="pwu": x+=base+uu
    if kind=="noscore": x+=base[1:]+uu
    if kind=="posrec": x+=base+uu+[(rec or .78)*(r["pos"]==p) for p in POS]+[uu[2]/50*(r["pos"]==p) for p in POS]
    return x
def fp(tr,te,kind,y,model):
    A=np.array([F(r,kind,r["D"]-1) for r in tr]); B=np.array([F(r,kind,r.get("cur",r["D"]-1)) for r in te])
    mu,sd=A.mean(0),A.std(0); sd[sd==0]=1; mu[:4]=0; sd[:4]=1
    A=(A-mu)/sd;B=(B-mu)/sd; Y=np.array([y(r) for r in tr])
    if model=="log": return LogisticRegression(C=1,max_iter=5000,fit_intercept=False).fit(A,Y).predict_proba(B)[:,1]
    m=PoissonRegressor(alpha=.05,max_iter=3000).fit(A,Y/1000); return m.predict(B)
hit=lambda r:int(r["o3"]["hit"])
def ev(rows,p):
    o={}; y=np.array([hit(r) for r in rows]); V=np.array([rv(r) for r in rows]); b2=np.array([r["o3"]["best2"] for r in rows]); p=np.asarray(p)
    o["posAUC"]={q:round(roc_auc_score(y[[i for i,r in enumerate(rows) if r["pos"]==q]],p[[i for i,r in enumerate(rows) if r["pos"]==q]]),3) for q in POS}
    o["AUC"]=round(roc_auc_score(y,p),3)
    for k in (12,24):
        h=v=dr=n=0; mix=collections.Counter(); best=0
        for D in sorted({r["D"] for r in rows}):
            ix=[i for i,r in enumerate(rows) if r["D"]==D]; s=sorted(ix,key=lambda i:-p[i])[:k]
            h+=y[s].sum(); v+=V[s].sum(); dr+=sum(bool(rows[i].get("drafted")) for i in s); n+=k; mix.update(rows[i]["pos"] for i in s); best+=sorted(V[ix])[::-1][:k].__iter__().__length_hint__() and sum(sorted(V[ix])[::-1][:k])
        nc=len({r["D"] for r in rows}); o[f"top{k}"]=dict(hits=f"{h}/{n}",drafted=f"{dr}/{n}",value=round(v/best,3),mix={q:round(mix[q]/nc,1) for q in POS})
    return o
def show(n,o): print(f"{n:26s} AUC {o['AUC']} pos {o['posAUC']}\n   top12 {o['top12']}\n   top24 {o['top24']}")
def run(tag,trs,rowsets):
    print("=====",tag)
    allr=[r for _,te in rowsets for r in te]
    show("SHIPPED score x PV",ev(allr,[r["score"]*PV[r["pos"]] for r in allr]))
    for nm,kind,y,mod in (("odds (pwu)","pwu",hit,"log"),("odds x value/hit","pwu",hit,"logv"),("rookie value model","pwu",rv,"poi"),("value model, pos recruit","posrec",rv,"poi"),("no box-score","noscore",rv,"poi")):
        P=[]
        for tr,te in rowsets:
            q=fp(tr,te,kind,y,"poi" if mod=="poi" else "log")
            P+=list(q)
        if mod=="logv":
            w=dict(QB=1.6,RB=1.,WR=1.,TE=.6); P=[a*w[r["pos"]] for a,r in zip(P,allr)]
        show(nm,ev(allr,P))
    nc=len({r["D"] for r in allr}); 
    for k in (12,24):
        m=collections.Counter()
        for D in {r["D"] for r in allr}: m.update(r["pos"] for r in sorted([r for r in allr if r["D"]==D],key=lambda r:-rv(r))[:k])
        print(" real rookie top",k,"mix",{q:round(m[q]/nc,1) for q in POS})
Ds=range(2016,2024)
run("final season, leave-one-class-out",0,[([r for r in R if r["D"]!=D],[r for r in R if r["D"]==D]) for D in Ds])
run("strict 2021-23",0,[([r for r in R if r["D"]<=2020],[r for r in R if r["D"]>=2021])])
for ah in (1,2):
    S=[r for r in SN if r["ahead"]==ah]
    run(f"{ah} season(s) earlier, LOCO",0,[([r for r in R if r["D"]!=D],[r for r in S if r["D"]==D]) for D in Ds if sum(r["D"]==D for r in S)>50])
