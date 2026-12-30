/* ===== v237 (owner 2026-12-30: "Huddle awards seem like they stopped once playoffs started ... playoff-inspired awards /
   season awards for those who were knocked out ... keep the playoff bracket in mind"). awWeek stops at the last regular
   week, so awards and "Last week" froze there. For a league with a bracket (BR234) and a finished playoff week:
   A.team = awards from that week's real bracket games (title games told apart from placement games by who has already
   lost), A.player = players in those games, A.szn = one regular-season award for every team out of the title race (all
   teams once the champion is decided). Two-week rounds: winner awards only after the last week, else "Halftime Lead";
   scores are the combined total. Toilet bowl: the LOWER score moves on toward last place. Guillotine leagues get season
   awards once fewer than half the teams are left. "Last week" follows the bracket the same way. Display only. ===== */
function po237Paths(B){const inT=new Set(),lost={},title=new Set();for(const x of B.W){for(const t of [x.t1,x.t2])if(t!=null)inT.add(t);}
  for(const r of [...new Set(B.W.map(x=>x.r))].sort((a,b)=>a-b)){const xs=B.W.filter(x=>x.r===r&&(x.p==null||x.p===1)&&!(x.t1 in lost)&&!(x.t2 in lost));
    for(const x of xs)title.add(x);for(const x of xs)if(x.done&&x.l!=null)lost[x.l]=x;}
  return {inT,lost,title};}
/* 8-team brackets: a round-2 game between two first-round losers has no place number yet; it is not a semifinal */
br234Lab=(function(prev){return function(B,x){try{if(x.side==="W"&&x.p==null&&x.t1!=null&&x.t2!=null&&!po237Paths(B).title.has(x))return "Placement game";}catch(e){}return prev(B,x);};})(br234Lab);
function po237Week(B,x){for(let w=Math.min(x.weeks.length,B.cur);w>=B.ps;w--){const wk=x.weeks[w-1]||[],p=id=>(wk.find(m=>+m.rid===+id)||{}).pts||0;
  if([...B.W,...B.L].some(g=>g.weeks.includes(w)&&g.t1!=null&&g.t2!=null&&p(g.t1)>0&&p(g.t2)>0&&(w<B.cur||g.done||x.weeks.length>=B.cur)))return w;}return 0;}
/* every bracket game with a result (or a halfway score) in week w, scores summed over the round's weeks up to w */
function po237Games(B,x,w){const at=(k,id)=>((x.weeks[k-1]||[]).find(m=>+m.rid===+id)||{}).pts||0,P=po237Paths(B);
  return [...B.W,...B.L].filter(g=>g.weeks.includes(w)&&g.t1!=null&&g.t2!=null).map(g=>{const ks=g.weeks.filter(k=>k<=w),a=ks.reduce((s,k)=>s+at(k,g.t1),0),b=ks.reduce((s,k)=>s+at(k,g.t2),0),full=g.weeks[g.weeks.length-1]===w;
    let hi=a>=b?g.t1:g.t2;if(full&&g.w!=null)hi=(g.side==="L"&&B.pt===0)?g.l:g.w;const hs=hi===g.t1?a:b,ls=hi===g.t1?b:a;
    return {g,full,title:P.title.has(g),hi,lo:hi===g.t1?g.t2:g.t1,hs,ls,m:hs-ls,n:g.weeks.indexOf(w)+1};}).filter(z=>z.hs>0);}
function po237Next(B,g){const left=B.R-g.r;return left===1?"the championship":left===2?"the semifinals":"round "+(g.r+1);}
function po237Stage(B,gs,w){const t=gs.filter(z=>z.title);if(!t.length)return "Playoffs";const g=t[0].g,l=br234Lab(B,g);return (l==="Championship"||/^Round/.test(l)?l:l+"s")+(g.weeks.length>1?` · week ${t[0].n} of ${g.weeks.length}`:"");}
const po237Seed=(L,rid)=>{const i=L.teams.findIndex(t=>+t.id===+rid);return i<0?null:standing(L,i).r;};
/* regular season (or, in a guillotine league, every week a team was alive): numbers per team from the real lineups */
function sz237Stats(x,gl){const last=gl?x.weeks.length:Math.min(x.weeks.length,(x.pws||15)-1),slots=slotsOf(x.rpos||[]),T={};for(const r of x.rosters)T[r.rid]={rid:r.rid,v:[],pf:0,pa:0,w:0,ex:0,close:0,cw:0,st:0,best:0,opt:0,act:0,bench:0,pk:0,tr:0,pl:{}};
  const got={};for(const t of x.tx||[]){if(t.type==="trade")for(const r of new Set((t.rids||[]).map(Number)))if(T[r])T[r].tr++;if(t.type==="waiver"||t.type==="free_agent")for(const [p,r] of Object.entries(t.adds||{})){const k=p+"|"+r;got[k]=Math.min(got[k]??99,t.wk);}}
  for(let w=1;w<=last;w++){const wk=(x.weeks[w-1]||[]).filter(m=>m.pts>0&&T[m.rid]);if(wk.length<2)continue;for(const m of wk){const t=T[m.rid];t.v.push({w,p:m.pts});t.pf+=m.pts;t.ex+=wk.filter(o=>o.pts<m.pts).length/(wk.length-1);
      const o=m.mid!=null?wk.find(o=>o.mid===m.mid&&o.rid!==m.rid):null;if(o){t.pa+=o.pts;t.g=(t.g||0)+1;const win=m.pts>o.pts;if(win)t.w++;if(Math.abs(m.pts-o.pts)<7){t.close++;if(win)t.cw++;}t.run=win?(t.run||0)+1:0;t.st=Math.max(t.st,t.run);}
      const ids=Object.keys(m.pp||{}).filter(id=>!hxStash(x,m.rid,id,m.st));if(ids.length){const op=Math.max(optimal(ids,m.pp,slots)||m.pts,m.pts);t.opt+=op;t.act+=m.pts;t.bench+=op-m.pts;}
      for(const p of m.st||[]){const v=+((m.pp||{})[p])||0;t.pl[p]=(t.pl[p]||0)+v;if((got[p+"|"+m.rid]??99)<=w)t.pk+=v;}}}
  return Object.values(T).filter(t=>t.v.length>=3||gl&&t.v.length);}
function sz237(x,rids){const T=sz237Stats(x),n=T.length;if(n<4)return [];const wks=Math.max(...T.map(t=>t.v.length)),avg=t=>t.pf/t.v.length,sd=t=>{const a=avg(t);return Math.sqrt(t.v.reduce((s,q)=>s+(q.p-a)**2,0)/t.v.length);},l4=t=>avgx(t.v.slice(-4).map(q=>q.p))-avg(t),bw=t=>t.v.slice().sort((a,b)=>b.p-a.p)[0],star=t=>Object.entries(t.pl).sort((a,b)=>b[1]-a[1])[0]||["",0];
  const wn=t=>`${t.w} win${t.w===1?"":"s"}`,h2="head to head",nth=(r,s)=>r===1?s:ordn(r)+"-"+s,lg=" in the league";
  const D=[["Points Machine",avg,t=>f1(avg(t)),(t,r)=>nth(r,"most points a game")+lg],
   ["Week of the Year",t=>bw(t).p,t=>f1(bw(t).p),(t,r)=>`${nth(r,"highest score")} of the season, Week ${bw(t).w}`],
   ["Robbed by the Schedule",t=>t.ex-t.w,wn,t=>`${h2}, but their scores earned about ${f1(t.ex)}`,t=>t.g&&t.ex-t.w>=.8],
   ["Horseshoe Award",t=>t.w-t.ex,wn,t=>`${h2}, but their scores only earned about ${f1(t.ex)}`,t=>t.g&&t.w-t.ex>=.8],
   ["Lineup Whisperer",t=>t.act/(t.opt||1),t=>Math.round(100*t.act/t.opt)+"%",(t,r)=>`of their best possible points started, ${nth(r,"best")}${lg}`,t=>t.opt>0],
   ["Dumpster Diver of the Year",t=>t.pk,t=>f1(t.pk),(t,r)=>`points started from pickups, ${nth(r,"most")}${lg}`,t=>t.pk>=40],
   ["Wheeler Dealer",t=>t.tr,t=>String(t.tr),(t,r)=>`trades, ${nth(r,"most")}${lg}`,t=>t.tr>=2],
   ["Hot Streak",t=>t.st,t=>`${t.st} straight`,(t,r)=>`${nth(r,"longest win streak")}${lg}`,t=>t.st>=3],
   ["Cardiac Kids",t=>t.close,t=>`${t.cw}–${t.close-t.cw}`,(t,r)=>`in games decided by under 7, ${nth(r,"most close games")}`,t=>t.close>=3],
   ["Punching Bag",t=>t.g?t.pa/t.g:0,t=>f1(t.pa/t.g),(t,r)=>`points a game against them, ${nth(r,"most")}${lg}`,t=>t.g],
   ["Old Faithful",t=>-sd(t)/avg(t),t=>"±"+f1(sd(t)),(t,r)=>`points week to week, ${nth(r,"steadiest")}${lg}`],
   ["Roller Coaster",t=>sd(t)/avg(t),t=>"±"+f1(sd(t)),(t,r)=>`points week to week, ${nth(r,"wildest swings")}${lg}`],
   ["Peaked in December",l4,t=>"+"+f1(l4(t)),t=>`points a game over their season average in the last 4 weeks`,t=>l4(t)>=4&&t.v.length>=8],
   ["One-Man Show",t=>star(t)[1],t=>f1(star(t)[1]),(t,r)=>`points from ${`${hxPos(star(t)[0])||""} ${hxName(star(t)[0])}`.trim()}, ${nth(r,"most by one starter")}`,t=>star(t)[1]>0],
   ["Best Bench in Town",t=>t.bench/t.v.length,t=>f1(t.bench/t.v.length),(t,r)=>`points a week left on the bench, ${nth(r,"most")}${lg}`,t=>t.opt>0]];
  const cap=Math.max(3,Math.floor(n/2)),rk=D.map(d=>{const ok=T.filter(t=>!d[4]||d[4](t));return new Map(ok.map(t=>[+t.rid,1+ok.filter(o=>d[1](o)>d[1](t)+1e-9).length]));});
  const who=T.filter(t=>rids.has(+t.rid)),cost=(t,i)=>{if(i<0)return (cap+1)**2;const r=rk[i].get(+t.rid);return r==null||r>cap?1e6:r*r+i*.01;};
  /* one different award each, best ranks overall: greedy start, then swap while it improves */
  const as=new Map(who.map(t=>[t,-1])),used=new Set();for(const c of who.flatMap(t=>D.map((_,i)=>({t,i,c:cost(t,i)}))).filter(c=>c.c<1e6).sort((a,b)=>a.c-b.c))if(as.get(c.t)<0&&!used.has(c.i)){as.set(c.t,c.i);used.add(c.i);}
  for(let k=0,go=true;go&&k<60;k++){go=false;for(const a of who){const ia=as.get(a);D.forEach((_,i)=>{const cur=as.get(a);if(i===cur)return;const o=who.find(t=>as.get(t)===i);if(cost(a,i)+(o?cost(o,cur):0)<cost(a,cur)+(o?cost(o,i):0)-1e-9){as.set(a,i);if(o)as.set(o,cur);go=true;}});}}
  return who.map(t=>{const i=as.get(t);if(i<0){const b=bw(t);return {k:"Fifteen Minutes of Fame",who:awTeamName(x,t.rid),val:f1(b.p),sub:`their top score, Week ${b.w}`,rid:t.rid,o:99};}const d=D[i],r=rk[i].get(+t.rid);return {k:d[0],who:awTeamName(x,t.rid),val:d[2](t),sub:d[3](t,r),rid:t.rid,o:r*20+i};}).sort((a,b)=>a.o-b.o);}
function po237Data(x,L){const B=L&&L.br234;if(!B)return null;const w=po237Week(B,x);if(!w)return null;const gs=po237Games(B,x,w);if(!gs.length)return null;
  const tn=r=>awTeamName(x,r),P=po237Paths(B),team=[],player=[],add=(arr,k,rid,val,sub,who)=>arr.push({k,who:who||tn(rid),val,sub,rid}),full=gs.filter(z=>z.full),W=full.filter(z=>z.g.side==="W"),tt=W.filter(z=>z.title),fin=tt.find(z=>z.g.p===1);
  const outBy=r=>P.lost[r]&&P.lost[r].weeks.slice(-1)[0]<=w,alive=r=>P.inT.has(r)&&!outBy(r);
  if(fin){add(team,"League Champion",fin.hi,f1(fin.hs),`beat ${tn(fin.lo)} by ${f1(fin.m)} for the title`);add(team,"One Game Short",fin.lo,f1(fin.ls),"runner-up");}
  for(const z of tt)if(z!==fin)add(team,po237Next(B,z.g)==="the championship"?"Ticket Punched":"Survive and Advance",z.hi,"+"+f1(z.m),`beat ${tn(z.lo)}, on to ${po237Next(B,z.g)}`);
  for(const z of gs.filter(z=>!z.full&&z.g.side==="W"&&(z.title||z.g.p===3)))add(team,"Halftime Lead",z.hi,"+"+f1(z.m),`over ${tn(z.lo)} in the ${br234Lab(B,z.g).toLowerCase()}, week ${z.n} of ${z.g.weeks.length}`);
  const sd=r=>po237Seed(L,r),cin=tt.map(z=>({z,a:sd(z.hi),b:sd(z.lo)})).filter(q=>q.a&&q.b&&q.a-q.b>=2).sort((p,q)=>(q.a-q.b)-(p.a-p.b))[0];
  if(cin)add(team,"Cinderella",cin.z.hi,ordn(cin.a),`in the regular season, knocked out the ${ordn(cin.b)}-place team`);
  const hero=tt.map(z=>({z,a:sd(z.lo)})).filter(q=>q.a===1&&!(cin&&cin.z===q.z))[0];if(hero)add(team,"Paper Champion",hero.z.lo,"1st",`in the regular season, beaten in the ${br234Lab(B,hero.z.g).toLowerCase()}`);
  const p3=W.find(z=>z.g.p===3);if(p3)add(team,"Bronze Medal",p3.hi,f1(p3.hs),`beat ${tn(p3.lo)} for 3rd place`);
  for(const z of W.filter(z=>z.g.p>3))add(team,"Best of the Rest",z.hi,f1(z.hs),`beat ${tn(z.lo)} for ${ordn(z.g.p)} place`);
  const cl=W.slice().sort((a,b)=>a.m-b.m)[0];if(cl&&cl.m<8)add(team,"Heartbreaker",cl.lo,"−"+f1(cl.m),`lost to ${tn(cl.hi)} in the ${br234Lab(B,cl.g).toLowerCase()}`);
  const big=W.slice().sort((a,b)=>b.m-a.m)[0];if(big&&big!==cl&&big.m>=30)add(team,"Statement Win",big.hi,"+"+f1(big.m),`over ${tn(big.lo)}`);
  const wk=x.weeks[w-1]||[],slots=slotsOf(x.rpos||[]),mu=r=>wk.find(m=>+m.rid===+r)||{};
  const wi=W.filter(z=>z.g.weeks.length===1).map(z=>{const m=mu(z.lo),ids=Object.keys(m.pp||{}).filter(id=>!hxStash(x,m.rid,id,m.st));return {z,o:ids.length?optimal(ids,m.pp,slots):0};}).filter(q=>q.o>q.z.hs).sort((a,b)=>(b.o-b.z.hs)-(a.o-a.z.hs))[0];
  if(wi)add(team,"What Could Have Been",wi.z.lo,f1(wi.o),`with their best lineup, enough to beat ${tn(wi.z.hi)}'s ${f1(wi.z.hs)}`);
  const ts=wk.filter(m=>m.pts>0),top=ts.slice().sort((a,b)=>b.pts-a.pts)[0];if(top&&!alive(top.rid)&&!(tt.some(z=>z.lo===top.rid)))add(team,"Too Little, Too Late",top.rid,f1(top.pts),"the week's highest score, already out of the title race");
  for(const z of full.filter(z=>z.g.side==="L")){if(B.pt===0){if(z.g.p===1){add(team,"Escaped Last Place",z.hi,f1(z.hs),"won the toilet bowl final");add(team,"The Porcelain Throne",z.lo,f1(z.ls),"lost the final and finishes last");}else if(!z.g.p)add(team,"Flushed Free",z.hi,"+"+f1(z.m),`beat ${tn(z.lo)} and left the toilet bowl`);}
    else if(z.g.p===1)add(team,"Consolation Crown",z.hi,f1(z.hs),`beat ${tn(z.lo)} for ${ordn(B.pteams+1)} place`);}
  if(B.pt===0)for(const z of gs.filter(z=>!z.full&&z.g.side==="L"&&z.g.p===1))add(team,"Circling the Drain",z.lo,"−"+f1(z.m),`behind ${tn(z.hi)} in the toilet bowl final, week ${z.n} of ${z.g.weeks.length}`);
  /* players: teams that played in the winners bracket this week */
  const av={};x.weeks.slice(0,w-1).forEach(k=>k.forEach(m=>{for(const p of m.st||[]){const v=+((m.pp||{})[p]);if(v>0)(av[p]=av[p]||[]).push(v);}}));const pav=p=>av[p]&&av[p].length>=3?avgx(av[p]):null;
  const pick=new Set();(x.tx||[]).forEach(t=>{if((t.type==="waiver"||t.type==="free_agent")&&t.wk<=w)Object.entries(t.adds||{}).forEach(([p,r])=>pick.add(p+"|"+r));});
  const inW=gs.filter(z=>z.g.side==="W"),tr=new Set(inW.filter(z=>z.title).flatMap(z=>[z.hi,z.lo]).map(Number)),wr=new Set(inW.flatMap(z=>[z.hi,z.lo]).map(Number)),S2=[],B2=[];
  for(const m of ts)if(wr.has(+m.rid)){const st=new Set(m.st||[]);for(const [p,v] of Object.entries(m.pp||{})){if(!st.has(p)&&hxStash(x,m.rid,p,m.st))continue;(st.has(p)?S2:B2).push({p,v:+v||0,r:m.rid,av:pav(p),pk:pick.has(p+"|"+m.rid)});}}
  const nm=o=>`${hxPos(o.p)||""} ${hxName(o.p)}`.trim(),by=(a,f)=>a.slice().sort((p,q)=>f(q)-f(p))[0];
  if(fin){const s={};for(const k of fin.g.weeks){const m=(x.weeks[k-1]||[]).find(m=>+m.rid===+fin.hi);for(const p of (m&&m.st)||[])s[p]=(s[p]||0)+(+((m.pp||{})[p])||0);}const b=Object.entries(s).sort((a,c)=>c[1]-a[1])[0];if(b)add(player,"Championship MVP",fin.hi,f1(b[1]),`led ${tn(fin.hi)} to the title`,nm({p:b[0]}));}
  else{const b=by(S2.filter(o=>tr.has(+o.r)),o=>o.v);if(b)add(player,"Playoff MVP",b.r,f1(b.v),`top starter in the title games, ${tn(b.r)}`,nm(b));}
  const ns=S2.filter(o=>o.av!=null&&o.av>=10&&o.v>0&&!(PL[o.p]&&PL[o.p].inj)).sort((a,b)=>(a.v-a.av)-(b.v-b.av))[0];if(ns&&ns.v-ns.av<-6)add(player,"No-Show",ns.r,f1(ns.v-ns.av),`vs his ${f1(ns.av)} average, ${tn(ns.r)}`,nm(ns));
  const sh=by(S2.filter(o=>o.pk),o=>o.v);if(sh&&sh.v>=12)add(player,"Off the Scrap Heap",sh.r,f1(sh.v),`picked up by ${tn(sh.r)}`,nm(sh));
  const bt=by(B2,o=>o.v);if(bt&&bt.v>=12)add(player,"Wasted Talent",bt.r,f1(bt.v),`on ${tn(bt.r)}'s bench`,nm(bt));
  const out=new Set(x.rosters.map(r=>+r.rid).filter(r=>fin||!alive(r))),szn=sz237(x,out);
  const myRid=(x.rosters.find(q=>q.uid===HX.data.uid||(q.co||[]).includes(HX.data.uid))||{}).rid,mz=full.find(z=>+z.hi===+myRid||+z.lo===+myRid);
  const me=mz?{rid:myRid,n:tn(myRid),pts:+mz.hi===+myRid?mz.hs:mz.ls,won:+mz.hi===+myRid,op:{rid:+mz.hi===+myRid?mz.lo:mz.hi,pts:+mz.hi===+myRid?mz.ls:mz.hs},m0:mu(myRid)}:null;
  return {po:true,over:!!fin,w,stage:po237Stage(B,gs,w),season:x.season,lg:x.name,team,player,szn,me,myRid};}
/* guillotine leagues: season awards once fewer than half the teams are left */
/* Sleeper shows leftover lineups for chopped teams once the league is decided (checked: 2 teams in Week 11, 10 again in Week 12):
   the season ends where the number of scoring teams goes back up */
function gl237Data(x0,L){const cnt=x0.weeks.map(w=>w.filter(m=>m.pts>0).length);let cut=cnt.length;for(let i=1;i<cnt.length;i++)if(cnt[i]>cnt[i-1]){cut=i;break;}const x=Object.assign({},x0,{weeks:x0.weeks.slice(0,cut)});
  const T=sz237Stats(x,true);if(T.length<4)return null;const last=t=>t.v[t.v.length-1].w,mx=Math.max(...T.map(last)),al=T.filter(t=>last(t)===mx);if(al.length>T.length/2)return null;
  const szn=[],add=(k,t,val,sub)=>szn.push({k,who:awTeamName(x,t.rid),val,sub,rid:t.rid}),by=f=>T.slice().sort((a,b)=>f(b)-f(a))[0],bw=t=>t.v.slice().sort((a,b)=>b.p-a.p)[0];
  if(al.length===1||x.complete){const own=((L&&L.teams)||[]).filter(t=>(t.players||[]).length),c=(own.length===1&&al.find(t=>+t.rid===+own[0].id))||al.sort((a,b)=>b.v[b.v.length-1].p-a.v[a.v.length-1].p)[0];add("Last One Standing",c,`${c.v.length} weeks`,"never got chopped");}
  const f=T.slice().sort((a,b)=>last(a)-last(b)||a.v[a.v.length-1].p-b.v[b.v.length-1].p)[0];add("First on the Chopping Block",f,f1(f.v[f.v.length-1].p),`chopped in Week ${last(f)}`);
  const b=by(t=>bw(t).p);add("Week of the Year",b,f1(bw(b).p),`highest score of the season, Week ${bw(b).w}`);
  const a=T.filter(t=>t.v.length>=4).sort((p,q)=>q.pf/q.v.length-p.pf/p.v.length)[0];if(a)add("Points Machine",a,f1(a.pf/a.v.length),"most points a week (4+ weeks alive)");
  let ne=null;for(let w=1;w<=mx;w++){const s=(x.weeks[w-1]||[]).filter(m=>m.pts>0).sort((p,q)=>p.pts-q.pts);if(s.length<3)continue;const t=T.find(t=>+t.rid===+s[1].rid);if(t&&last(t)>w&&(!ne||s[1].pts-s[0].pts<ne.m))ne={t,w,m:s[1].pts-s[0].pts};}
  if(ne)add("Narrow Escape",ne.t,"+"+f1(ne.m),`survived the chop in Week ${ne.w}`);
  const myRid=(x.rosters.find(q=>q.uid===HX.data.uid||(q.co||[]).includes(HX.data.uid))||{}).rid,mt=T.find(t=>+t.rid===+myRid);if(mt&&!szn.some(s=>+s.rid===+myRid))add("Survivor",mt,`${mt.v.length} weeks`,last(mt)===mx?"still standing":`${ordn(1+T.filter(t=>last(t)>last(mt)||last(t)===last(mt)&&t.v[t.v.length-1].p>mt.v[mt.v.length-1].p).length)} of ${T.length}`);
  return {po:true,over:al.length===1||x.complete,w:mx,stage:"Guillotine",season:x.season,lg:x.name,team:[],player:[],szn,me:null,myRid};}
awData=(function(prev){return function(x){try{const L=S.leagues.find(l=>l.id===x.id);if(L){const key=[x.weeks.length,L.br234?L.br234.cur+":"+[...L.br234.W,...L.br234.L].map(g=>g.w??"-").join(""):"",S.week].join("|"),c=x._aw237;
    if(c&&c.key===key&&c.g===HX.data&&c.B===L.br234)return c.A||prev(x);const A=x.gl||L.gl?gl237Data(x,L):po237Data(x,L);x._aw237={key,g:HX.data,B:L.br234,A};if(A)return A;}}catch(e){console.error(e);}return prev(x);};})(awData);
const aw237Row=(a,you)=>`<div class="awr${you?" mine":""}"><div><div class="awk">${esc(a.k)}</div><div class="aww">${esc(a.who)}</div><div class="aws">${esc(a.sub||"")}</div></div><b class="num">${esc(a.val)}</b></div>`;
const aw237Mine=A=>A.team.concat(A.szn||[],A.player).filter(a=>+a.rid===+A.myRid);
const aw237Szn=A=>A.stage==="Guillotine"||A.over?"Season awards":"Season awards: out of the title race";
awCardFull=(function(prev){return function(){const x=awLS(),A=x&&awData(x);if(!A||!A.po)return prev();const row=a=>aw237Row(a,+a.rid===+A.myRid);
  return `<section class="pan awcard"><div class="row sp"><h2>${esc(A.stage==="Guillotine"?"Season awards":"Playoff awards")}</h2><span class="tag">Week ${A.w}</span></div>
   ${A.team.length?`<h3 class="awh">${esc(A.stage)}</h3>`+A.team.map(row).join(""):""}${A.player.length?`<h3 class="awh">Players</h3>${A.player.map(row).join("")}`:""}
   ${A.szn.length?`${A.team.length?`<h3 class="awh">${esc(aw237Szn(A))}</h3>`:""}<p class="meta aw237n">${A.stage==="Guillotine"?"From every week each team was alive.":"From the regular season, one for each team."}</p>${A.szn.map(row).join("")}`:""}
   <div class="row aw237b">${A.team.length?`<button class="btn sm" data-awshare="league">Share playoff awards</button>`:""}${A.szn.length?`<button class="btn sm ghost" data-awshare="season">Share season awards</button>`:""}${A.me?`<button class="btn sm ghost" data-awshare="me">Share my week</button>`:""}</div></section>`;};})(awCardFull);
awCard=(function(prev){return function(){const all=aw172All();if(!all.some(z=>z.A.po))return prev();const n=all.reduce((s,z)=>s+z.A.team.length+z.A.player.length+(z.A.szn||[]).length,0),w=Math.max(...all.map(z=>z.A.w));
  if(all.length===1){const A=all[0].A,m=aw237Mine(A),t=A.team.concat(A.szn),r=[...m.slice(0,1),...t.filter(a=>a!==m[0])].slice(0,3);
    return `<section class="pan awcard"><div class="row sp"><h2>${A.stage==="Guillotine"?"Season awards":"Playoff awards"}</h2><span class="tag">Week ${w}</span></div><div class="pvlg">${esc(A.stage)}</div>${r.map(a=>aw237Row(a,m.includes(a))).join("")}<div class="row" style="gap:8px;margin-top:12px"><button class="btn sm" data-awall>All ${n} awards</button></div></section>`;}
  const lines=all.map(({L,A})=>{const m=aw237Mine(A),a=m[0]||A.team[0]||(A.szn||[])[0];if(!a)return "";
    return `<div class="aw172l"><div class="pvlg">${esc(L.name)} · ${esc(A.po?A.stage:"week "+A.w)}${A.po&&A.w!==w&&A.stage!=="Guillotine"?` · week ${A.w}`:""}</div>${aw237Row(a,!!m[0])}${m.length>1?`<div class="aws aw172m">+${m.length-1} more award${m.length>2?"s":""} for you</div>`:""}</div>`;}).join("");
  return `<section class="pan awcard"><div class="row sp"><h2>Playoff awards</h2><span class="tag">Week ${w}</span></div>${lines}<div class="row" style="gap:8px;margin-top:12px"><button class="btn sm" data-aw172all>All ${n} awards</button></div></section>`;};})(awCard);
/* share image: playoff list and season list (the "my week" image is the old one, with the round's combined score) */
awImage=(function(prev){return async function(kind){const x=awLS(),A=x&&awData(x);if(!A||!A.po||kind==="me")return prev.apply(this,arguments);const rows=(kind==="season"?A.szn.slice(0,16):[...A.team,...A.player].slice(0,10));if(!rows.length)return null;try{an212("share",{kind:"award"});}catch(e){}
  const W=1080,H=Math.max(1350,390+117*rows.length),c=document.createElement("canvas");c.width=W;c.height=H;const g=c.getContext("2d");try{await document.fonts.ready;}catch(e){}const F1='"Space Grotesk",system-ui,sans-serif',F2='Inter,system-ui,sans-serif',fit=(s,w)=>{s=String(s);if(g.measureText(s).width<=w)return s;while(s.length>3&&g.measureText(s+"…").width>w)s=s.slice(0,-1);return s.trim()+"…";};
  g.fillStyle="#0B0C0E";g.fillRect(0,0,W,H);g.fillStyle="#2A2D33";for(let i=0;i<W;i+=54)g.fillRect(i,H-70,4,18);g.fillStyle="#FF6B1A";g.fillRect(270,H-70,4,18);
  const s=.7,x0=70,y0=64;g.fillStyle="#F2F1EC";g.beginPath();g.roundRect(x0+12*s,y0+44.5*s,76*s,11*s,5.5*s);g.fill();g.fillStyle="#FF6B1A";for(const [a,b] of [[20,12.5],[66,12.5],[20,60.5],[66,60.5]]){g.beginPath();g.roundRect(x0+a*s,y0+b*s,14*s,27*s,3*s);g.fill();}
  g.fillStyle="#F2F1EC";g.font=`700 40px ${F1}`;g.fillText("hashmark",150,112);g.fillStyle="#9BA1A9";g.font=`500 26px ${F2}`;g.textAlign="right";g.fillText(fit(kind==="season"?A.lg:`${A.lg} · Week ${A.w}`,560),W-70,108);g.textAlign="left";
  g.fillStyle="#F2F1EC";g.font=`700 64px ${F1}`;g.fillText(fit(kind==="season"?`${A.season} season awards`:"Playoff awards",W-140),70,230);if(kind!=="season"){g.fillStyle="#9BA1A9";g.font=`500 28px ${F2}`;g.fillText(A.stage,70,272);}
  let y=300;for(const a of rows){y+=34;g.fillStyle="#FF6B1A";g.font=`700 22px ${F2}`;g.fillText(a.k.toUpperCase(),70,y);g.textAlign="right";g.fillStyle="#F2F1EC";g.font=`700 38px ${F1}`;const vw=g.measureText(a.val).width;g.fillText(a.val,W-70,y+30);g.textAlign="left";
    y+=36;g.font=`600 31px ${F2}`;g.fillText(fit(a.who,W-170-vw),70,y);y+=30;g.fillStyle="#9BA1A9";g.font=`500 22px ${F2}`;g.fillText(fit(a.sub,W-170-vw),70,y);y+=17;g.fillStyle="#24272D";g.fillRect(70,y,W-140,2);}
  return await new Promise(r=>c.toBlob(r,"image/png"));};})(awImage);
/* "Last week" on the Huddle: the bracket game of the last finished playoff week */
function pv237(x,L){const B=L&&L.br234;if(!B||x.gl)return null;const w=po237Week(B,x);if(!w)return null;const me=(x.rosters.find(q=>q.uid===HX.data.uid||(q.co||[]).includes(HX.data.uid))||{}).rid;if(me==null)return null;
  const z=po237Games(B,x,w).find(z=>+z.hi===+me||+z.lo===+me),P=po237Paths(B),row=(text,kind)=>({wk:w,s:x.season,text,fx:kind?voiceFx(kind):"",kind:kind||"none"});
  if(!z){const f=br234Finish(L);if(f)return row(`Your season is over. You finished ${ordn(f)}.`);if(P.inT.has(me)&&!(me in P.lost))return row("You had a bye.");const l=P.lost[me];return row(l?`No game. Your title run ended in Week ${l.weeks.slice(-1)[0]}.`:"No game. You missed the playoffs.");}
  const up=+z.hi===+me,a=up?z.hs:z.ls,b=up?z.ls:z.hs,op=esc(awTeamName(x,up?z.lo:z.hi)),lab=esc(br234Lab(B,z.g));
  if(!z.full)return row(`${lab}: ${up?"ahead":"behind"} ${f1(a)}–${f1(b)} against ${op} after week ${z.n} of ${z.g.weeks.length}.`);
  const p=z.g.p,tb=z.g.side==="L"&&B.pt===0,end=z.g.side==="W"?(p===1?(up?" You won the league.":" You finished 2nd."):p?` You finished ${ordn(up?p:p+1)}.`:z.title?(up?` On to ${po237Next(B,z.g)}.`:" Your title run is over."):""):tb?(p===1?(up?" You avoided last place.":" You finished last."):!p?(up?" You're out of the toilet bowl.":" You stay in the toilet bowl."):""):p?` You finished ${ordn(B.pteams+(up?p:p+1))}.`:"";
  return row(`${lab}: ${up?"won":"lost"} ${f1(a)}–${f1(b)} ${up?"over":"to"} ${op}.${end}`,up?"win":"loss");}
pvLines=(function(prev){return function(){const G=HX.data;if(!G||!G.me)return prev();const old=prev(),out=[];for(const c of G.curChains||[]){const nm=G.chainName[c]||"League",i=old.findIndex(o=>o.lg===nm),o=i>=0?old.splice(i,1)[0]:null;let n=null;
    try{const x=G.LS.find(z=>z.chain===c&&z.season===+S.season),L=x&&S.leagues.find(l=>l.id===x.id);n=x&&pv237(x,L);}catch(e){console.error(e);}if(n){n.lg=nm;out.push(n);}else if(o)out.push(o);}return out;};})(pvLines);
pvCard=function(){const ls=pvLines();if(!ls.length)return "";const w=Math.max(...ls.map(l=>l.wk));return `<section class="pan pvcard"><div class="row sp"><h2>Last week</h2><span class="tag">Wk ${w}</span></div>${ls.map(l=>`<div class="pvl"><div class="pvlg">${esc(l.lg)}${l.wk!==w?` · week ${l.wk}`:""}</div><div>${l.text}${l.fx?` <span class="pvfx">${esc(l.fx)}</span>`:""}</div></div>`).join("")}</section>`;};
document.head.insertAdjacentHTML("beforeend",`<style>.aw237b{gap:8px;margin-top:12px;flex-wrap:wrap}.aw237n{margin:2px 0 4px}</style>`);
/* after Week 18 Sleeper's state may restart its week count ("post" weeks, then "off" with week 0) while the leagues are still
   this season's: keep the app on Week 18 until the next season takes over, or brackets, awards and history would reset */
function wk237(n){if(!n||n._wk237)return n;const t=n.season_type,ls=n.league_season||n.season,st=Date.parse(n.season_start_date||"");if(t==="post"||(t==="off"&&String(ls)===String(n.season)&&st&&Date.now()>st+100*864e5))return Object.assign({},n,{display_week:18,_wk237:1});return n;}
wk200=(function(prev){return async function(){await prev();S.nfl=wk237(S.nfl);};})(wk200);
/* /v237 */
