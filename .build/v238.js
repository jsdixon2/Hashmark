/* ===== v238 (owner 2026-12-30: "work on the wire and locker"). The Wire in the playoffs: it still printed the last regular
   week's games, streaks and the playoff race (awWeek), and fake head-to-head stories in guillotine leagues. With a bracket and a
   finished playoff week: a story per title game (and yours), one roundup for the other games, a preview per title game this
   week (and yours) with each team's road there, a bracket / final standings story; trades, waivers, injuries and who's hot
   run through the playoff week. Guillotine: one story with the chop order.
   Locker: guillotine seasons stop when the league is decided (Sleeper keeps leftover lineups of chopped teams), this season's
   bracket is the settled one (BR234), and a season in its playoffs says where you stand instead of "In progress". ===== */
/* guillotine: number of weeks that count (from the first scored week to the week before the count of teams goes back up) */
function gl238Weeks(weeks){const c=(weeks||[]).map(w=>(w||[]).filter(m=>m.pts>0||(m.st||[]).length).length),a=c.findIndex(n=>n>0);if(a<0)return 0;let lo=c[a];for(let i=a+1;i<c.length;i++){if(c[i]>lo&&(c[i]-lo>=2||lo<=2))return i;if(c[i]>0)lo=Math.min(lo,c[i]);}return c.length;}
glSeason=(function(prev){return function(x,...a){const n=gl238Weeks(x.weeks);return prev.call(this,n&&n<x.weeks.length?Object.assign({},x,{weeks:x.weeks.slice(0,n)}):x,...a);};})(glSeason);
gl237Data=(function(prev){return function(x,L){const n=gl238Weeks(x.weeks);return prev(n&&n<x.weeks.length?Object.assign({},x,{weeks:x.weeks.slice(0,n)}):x,L);};})(gl237Data);
/* toilet bowl games below the final: name the real place at stake (10 teams: "7th place game", was "Toilet bowl · 3rd place") */
loadLeague=(function(prev){return async function(...a){const L=await prev(...a);try{if(L&&L.br234)L.br234.N=L.size||L.teams.length;}catch(e){}return L;};})(loadLeague);
br234Lab=(function(prev){return function(B,x){return x.side==="L"&&B.pt===0&&x.p>1&&B.N?ordn(B.N-x.p)+" place game":prev(B,x);};})(br234Lab);
/* a season counts in "N playoff trips · N seasons" once its regular season is over (this year's trip was counted, the season was not:
   "4 playoff trips · 3 seasons") */
function rs238(s){return !s.live||!!s.po||!!s.st238;}
/* final place of any team (br234Finish does it for yours) */
function fin238(B,N,rid){const xs=[...B.W,...B.L].filter(g=>g.p&&g.done&&(g.t1===rid||g.t2===rid));if(!xs.length)return null;const g=xs.sort((a,b)=>b.r-a.r)[0],won=g.w===rid;if(g.side==="W")return won?g.p:g.p+1;if(B.pt===0)return N-(g.p-1)-(won?0:1);return B.pteams+(won?g.p:g.p+1);}
function st238(B,N,rid){const f=fin238(B,N,rid);if(f)return {final:f,txt:"Finished "+ordn(f)};const g=[...B.W,...B.L].filter(g=>!g.done&&(g.t1===rid||g.t2===rid)).sort((a,b)=>a.r-b.r)[0];if(g){const l=br234Lab(B,g).replace("Toilet bowl · ","toilet bowl ").replace("Consolation · ","consolation ");return {txt:"In the "+l.charAt(0).toLowerCase()+l.slice(1)};}
  const P=po237Paths(B);if(P.inT.has(rid)&&!(rid in P.lost))return {txt:"Still in the title race"};return {txt:P.inT.has(rid)?"Knocked out":"Missed the playoffs"};}
analyze=(function(prev){return function(uid,LSs){const cur=[];for(const x of LSs||[]){const B=x.season===+S.season&&!x.gl&&BR234[x.id];if(!B)continue;cur.push([x,B]);
    x.bracket=B.W.map(g=>({r:g.r,w:g.done?g.w:null,l:g.done?g.l:null,t1:g.t1,t2:g.t2,p:g.p}));if(B.W.some(g=>g.p===1&&g.done))x.complete=true;}
  const G=prev.apply(this,arguments);try{for(const [x,B] of cur)for(const r of x.rosters){const u=(x.rid2u||{})[r.rid],s=u&&G.M[u]&&G.M[u].seasons.find(s=>s.s===x.season&&s.chain===x.chain);if(!s)continue;const t=st238(B,x.size,r.rid);if(t.final)s.final=t.final;if(s.live)s.st238=t.txt;}}catch(e){console.error(e);}return G;};})(analyze);
/* The Wire */
let WX238=null;
awWeek=(function(prev){return function(x){return WX238&&WX238.id===x.id?WX238.w:prev(x);};})(awWeek);
wxCtx=(function(prev){return function(){const C=prev();if(C&&WX238)C.pws238=99;return C;};})(wxCtx);
const WG238=["Championship","Semifinal","Quarterfinal","Playoffs","Bracket","Toilet bowl","Playoff preview","Guillotine"];for(const t of WG238)W150G[t]="Playoffs";W150O.unshift("Playoffs");
const v238=(n,a,b)=>n==="You"?b:a;/* verb for a team name / for "You" */
const lc238=s=>{s=String(s);return s.charAt(0).toLowerCase()+s.slice(1);};
function wx238Game(C,B,z,mine){const {tn,x,L}=C,a=z.hi,b=z.lo,g=z.g,A=tn(a),D=tn(b),lab=br234Lab(B,g),ks=g.weeks.filter(k=>k<=g.weeks[z.n-1]),at=(k,r)=>(x.weeks[k-1]||[]).find(m=>+m.rid===+r)||{},fin=g.p===1&&g.side==="W",sA=po237Seed(L,a),sB=po237Seed(L,b),tb=g.side==="L"&&B.pt===0;
  const pts=r=>{const o={};for(const k of ks){const m=at(k,r);for(const p of m.st||[])if(p&&p!=="0")o[p]=(o[p]||0)+(+((m.pp||{})[p])||0);}return Object.entries(o).map(([p,v])=>({p,v})).sort((q,r)=>r.v-q.v);};
  const slots=slotsOf(x.rpos||[]),left=r=>ks.reduce((s,k)=>{const m=at(k,r),ids=Object.keys(m.pp||{}).filter(id=>!hxStash(x,m.rid,id,m.st));return s+(ids.length?Math.max(0,optimal(ids,m.pp,slots)-m.pts):0);},0);
  const ta=pts(a),tb2=pts(b),bl=left(b),al=left(a),sc=`${f1(z.hs)}–${f1(z.ls)}`,nx=z.title&&!fin?po237Next(B,g):null;
  const how=z.m<8?"survive":z.m>=35?"rout":"beat",hv={survive:v238(A,"survives","survive"),rout:v238(A,"routs","rout"),beat:v238(A,"beats","beat")}[how];
  const head=!z.full?`${A} ${v238(A,"leads","lead")} ${D} by ${f1(z.m)} at halftime of the ${lc238(lab)}`:fin?`${A} ${v238(A,"wins","win")} the championship`:tb&&g.p===1?`${D} ${v238(D,"loses","lose")} the toilet bowl and ${v238(D,"finishes","finish")} last`:nx?`${A} ${hv} ${D} to reach ${nx}`:`${A} ${hv} ${D}${g.p?` for ${ordn(st238(B,x.size,a).final||g.p)} place`:""}`;
  const lead=!z.full?`Week ${z.n} of ${g.weeks.length} is in the books: ${A} ${v238(A,"has","have")} ${f1(z.hs)} points to ${D==="You"?"your":D+"'s"} ${f1(z.ls)}. The combined score decides it.`
    :`${A} beat ${D} ${sc} in the ${lc238(lab)}${g.weeks.length>1?` over Weeks ${g.weeks.join(" and ")}`:""}.${fin?` ${D} ${v238(D,"finishes","finish")} as the runner-up.`:nx?` ${D==="You"?"Your":D+"'s"} title run is over.`:""}`;
  const det=[];if(z.title&&sA&&sB&&sA-sB>=2)det.push(`${A} finished ${ordn(sA)} in the regular season, ${D} ${ordn(sB)}.`);
  if(ta.length)det.push(`${A} ${v238(A,"was","were")} carried by ${w150List(ta.slice(0,3).map(q=>`${C.pn(q.p)} (${f1(q.v)})`))}.`);
  if(tb2.length)det.push(`${C.pn(tb2[0].p)} led ${D==="You"?"your side":D} with ${f1(tb2[0].v)}.`);
  if(z.full&&g.weeks.length===1&&bl>z.m+.05)det.push(`${D==="You"?"Your":D+"'s"} best possible lineup would have won it: ${f1(bl)} points stayed on the bench.`);
  const met=C.games(a).filter(q=>+q.op===+b);if(met.length){const w=met.filter(q=>q.won).length,l=met.filter(q=>!q.won&&!q.tie).length;det.push(met.length===1?`They met once in the regular season, and ${w?A:l?D:"nobody"} won ${f1(Math.max(met[0].v,met[0].o))}–${f1(Math.min(met[0].v,met[0].o))}.`:w===l?`They split their ${met.length} regular-season meetings.`:`${w>l?A:D} also won ${Math.max(w,l)===met.length?(met.length===2?"both":`all ${met.length}`):`${Math.max(w,l)} of ${met.length}`} regular-season meetings.`);}
  const facts=[[z.full?"Final":"So far",sc],["Margin",f1(z.m)],g.weeks.length>1&&ks.length>1?["By week",ks.map(k=>`Wk ${k}: ${f1(at(k,a).pts||0)}–${f1(at(k,b).pts||0)}`).join(" · ")]:null,sA&&sB?["Regular season",`${A} ${ordn(sA)} · ${D} ${ordn(sB)}`]:null,["Bench points left",`${A} ${f1(al)} · ${D} ${f1(bl)}`]].filter(Boolean);
  const tag=tb?"Toilet bowl":lab==="Championship"?"Championship":lab==="Semifinal"?"Semifinal":lab==="Quarterfinal"?"Quarterfinal":"Playoffs";
  return {tag,cls:fin?"acc":tb?"bad":"good",head,lead,facts,det,when:ks.length>1?`Weeks ${ks[0]}–${ks[ks.length-1]}`:`Week ${ks[0]}`,pr:(fin?100:z.title?88:tb&&g.p===1?76:70)+(mine?5:0)+(how==="beat"?0:1)};}
function wx238Preview(C,B,g){const {tn,L,x}=C,i=r=>L.teams.findIndex(t=>+t.id===+r),ia=i(g.t1),ib=i(g.t2);if(ia<0||ib<0)return null;const a=g.t1,b=g.t2,A=tn(a),D=tn(b),lab=br234Lab(B,g),wk=B.cur,me=(L.teams.find(t=>t.mine)||{}).id,mine=a===me||b===me,fin=g.p===1&&g.side==="W",late=[4,5,6,0,1].includes(new Date().getDay());
  let M=null,st="pre",own=false;try{M=mx178(L,ia);st=M?mx178State(M):"pre";}catch(e){}
  const pre=st==="pre",SA=pre?w151Side(L,ia,null):null,SB=pre?w151Side(L,ib,null):null,c=br234Carry(L,a,b),lead=c?c.lead:0;let wp=null;
  if(pre){const pa=nc216(SA),pb=nc216(SB),sd=Math.sqrt((pa*WP.k+WP.c)**2+(pb*WP.k+WP.c)**2)||1;wp=c?1/(1+Math.exp(-1.7*WP.b*(pa-pb+lead)/sd)):winProb(pa,pb);
    /* your own game: the same projections and win chance as the Matchup page (set lineups) */
    if(mine&&M&&M.A&&M.B&&M.wpA!=null){const fl=M.A.t.id!==a;wp=fl?1-M.wpA:M.wpA;own=[fl?M.B.proj:M.A.proj,fl?M.A.proj:M.B.proj];}}
  const road=r=>[...B.W,...B.L].filter(q=>q.done&&q.side===g.side&&(q.t1===r||q.t2===r)).sort((p,q)=>p.r-q.r).map(q=>{const won=(q.s1>q.s2)===(q.t1===r),o=tn(q.t1===r?q.t2:q.t1),s=q.t1===r?[q.s1,q.s2]:[q.s2,q.s1];return `${won?"beat":"lost to"} ${o} ${f1(s[0])}–${f1(s[1])}`;});
  const bye=r=>g.side==="W"&&B.W.some(q=>q.r===2&&(q.t1===r||q.t2===r))&&!B.W.some(q=>q.r===1&&(q.t1===r||q.t2===r)),rt=r=>{const n=tn(r),xs=road(r);return bye(r)&&!xs.length?`${n} had a bye into this round.`:xs.length?`${n} ${bye(r)?"had a bye, then ":""}${w150List(xs)}.`:"";};
  const fA=wp==null||wp>=.5,F=fA?A:D,O=fA?D:A,fp=wp==null?null:Math.max(wp,1-wp),sa=po237Seed(L,a),sb=po237Seed(L,b),met=C.games(a).filter(q=>+q.op===+b),w=met.filter(q=>q.won).length;
  const tb=g.side==="L"&&B.pt===0,stake=fin?"the title":g.p===3&&g.side==="W"?"3rd place":tb&&g.p===1?"a spot anywhere but last":g.p?`${ordn(g.side==="W"?g.p:B.pt===0?x.size-g.p:B.pteams+g.p)} place`:g.side==="W"?`a spot in ${po237Next(B,g)}`:tb?"a way out of the toilet bowl":"a better finish";
  const now=pre?fp<.53?`Hashmark calls it a coin flip${c?`, even with the ${f1(Math.abs(lead))}-point lead ${lead>=0?A:D} built last week`:""}.`:`Hashmark has ${F==="You"?"you":F} as ${fp>=.7?"the clear favourite":fp>=.58?"the favourite":"a slight favourite"} at ${pc(fp)}${c?`, counting the ${f1(Math.abs(lead))}-point lead ${lead>=0?A:D} built last week`:""}.`:st==="final"?"Every starter has finished.":"The game is on right now: the live score is on the Matchup page.";
  const det=[rt(a),rt(b)];if(met.length)det.push(met.length===1?`${w?A:D} won their only regular-season meeting, ${f1(Math.max(met[0].v,met[0].o))}–${f1(Math.min(met[0].v,met[0].o))}.`:w*2===met.length?`They split their ${met.length} regular-season meetings.`:`${w*2>met.length?A:D} won ${Math.max(w,met.length-w)===met.length?(met.length===2?"both":`all ${met.length}`):`${Math.max(w,met.length-w)} of ${met.length}`} regular-season meetings.`);
  if(pre)for(const [n,s] of [[A,SA],[D,SB]]){const p=s.stars[0];if(p)det.push(`${p.pos} ${p.name} is ${n==="You"?"your":n+"'s"} top weapon.`);}
  const rA=C.rec(a),rB=C.rec(b),rc=k=>{const t=L.teams[k];return t.w+t.l?`${t.w}–${t.l}${t.t?"–"+t.t:""}`:wRec(k===ia?rA:rB);},facts=[["Regular season",`${A} ${rc(ia)}${sa?` (${ordn(sa)})`:""} · ${D} ${rc(ib)}${sb?` (${ordn(sb)})`:""}`],["Points a game",`${A} ${f1(rA.pf/Math.max(1,rA.g.length))} · ${D} ${f1(rB.pf/Math.max(1,rB.g.length))}`],c?["After week 1",`${f1(c.pa)}–${f1(c.pb)}`]:null,pre?["Projected this week",own?`${f1(own[0])}–${f1(own[1])}`:`${f1(SA.proj)}–${f1(SB.proj)} with best lineups`]:null,pre?["Win chance",`${A} ${pc(wp)} · ${D} ${pc(1-wp)}`]:null].filter(Boolean);
  return {tag:"Playoff preview",cls:"acc",head:`${tb&&g.p===1?"Toilet bowl final":lab}: ${A} vs ${D}`,lead:`${A} and ${D} play for ${stake} in Week ${wk}. ${now}`,facts,det:det.filter(Boolean),when:`Week ${wk}`,pr:(fin?86:g.side==="W"&&!g.p?84:g.p===3&&g.side==="W"?66:tb?60:56)+(mine?6:0)+(late?8:0)};}
function wx238Stories(C,B,w){const {tn,L,x}=C,out=[],me=(L.teams.find(t=>t.mine)||{}).id,gs=po237Games(B,x,w),isMe=z=>z.hi===me||z.lo===me,big=gs.filter(z=>z.title||isMe(z)||(z.g.p===3&&z.g.side==="W")||(z.g.side==="L"&&B.pt===0&&z.g.p===1&&z.full)),rest=gs.filter(z=>!big.includes(z));
  for(const z of big)out.push(wx238Game(C,B,z,isMe(z)));
  const place=z=>{const l=br234Lab(B,z.g);return l;};
  if(rest.length){const top=rest.slice().sort((a,b)=>b.hs-a.hs)[0];out.push({tag:"Playoffs",cls:"",head:`Elsewhere in the bracket: ${tn(top.hi)} ${v238(tn(top.hi),"puts","put")} up ${f1(top.hs)}`,lead:`${rest.length} other game${rest.length>1?"s":""} ${rest.length>1?"were":"was"} played in Week ${w}. ${w150List(rest.map(z=>`${tn(z.hi)} ${z.full?"beat":v238(tn(z.hi),"leads","lead")} ${tn(z.lo)}`))}.`,facts:rest.map(z=>[`${place(z)}: ${tn(z.hi)} over ${tn(z.lo)}`,`${f1(z.hs)}–${f1(z.ls)}`]),det:[],when:`Week ${w}`,pr:54});}
  const fin=B.W.find(g=>g.p===1);
  if(!fin||!fin.done)for(const g of [...B.W,...B.L])if(!g.done&&g.weeks.includes(B.cur)&&g.t1!=null&&g.t2!=null&&(g.side==="W"&&(!g.p||g.p<=3)||g.t1===me||g.t2===me||g.p===1&&g.side==="L"&&B.pt===0)){const s=wx238Preview(C,B,g);if(s)out.push(s);}
  /* who is where */
  const N=x.size,rows=x.rosters.map(r=>({r:r.rid,s:st238(B,N,r.rid),sd:po237Seed(L,r.rid)})),done=rows.filter(q=>q.s.final).sort((a,b)=>a.s.final-b.s.final),open=rows.filter(q=>!q.s.final),over=fin&&fin.done;
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1),P=po237Paths(B),al=[...P.inT].filter(r=>!(r in P.lost)),tr=q=>al.includes(q.r)?0:1;open.sort((a,b)=>tr(a)-tr(b)||a.sd-b.sd);
  if(done.length||open.length)out.push({tag:"Bracket",cls:"",head:over?`Final standings: ${tn(fin.w)} on top`:al.length===2?`Two teams left: ${w150List(al.map(tn))}`:`${al.length} teams still in the title race`,lead:over?`${tn(fin.w)} won it all. ${tn(fin.l)} finished 2nd${B.W.some(g=>g.p===3&&g.done)?` and ${tn(B.W.find(g=>g.p===3).w)} 3rd`:""}.`:`${w150List(al.map(tn))} can still win the league.${done.length?` ${done.length} final place${done.length>1?"s are":" is"} already settled.`:""}`,
    facts:[...open.map(q=>[tn(q.r),q.s.txt]),...done.map(q=>[tn(q.r),ordn(q.s.final)])],det:[],when:over?"Final":`Week ${B.cur}`,pr:over?90:58});
  /* injuries: starters of teams that play this week */
  if(!over){const play=new Set([...B.W,...B.L].filter(g=>g.weeks.includes(B.cur)&&!g.done).flatMap(g=>[g.t1,g.t2]).filter(v=>v!=null).map(Number)),hurt=[];for(const m of x.weeks[w-1]||[])if(play.has(+m.rid))for(const p of m.st||[]){const q=PL[p];if(q&&q.inj&&/out|doubt|\bir\b|pup|susp/i.test(q.inj))hurt.push({rid:m.rid,p,inj:q.inj});}
    if(hurt.length){const n=new Set(hurt.map(h=>h.rid)).size;out.push({tag:"Injury report",cls:"bad",head:`${hurt.length} starter${hurt.length>1?"s":""} on the injury report`,lead:`${n} team${n>1?"s":""} with a game this week need${n>1?"":"s"} a fix before kickoff.`,facts:hurt.map(h=>[tn(h.rid),`${C.pn(h.p)} · ${h.inj}`]),det:[],when:"Today",pr:57});}}
  return out;}
function wx238Gl(C,L){const x0=C.x,n=gl238Weeks(x0.weeks);if(n<2)return [];const x=Object.assign({},x0,{weeks:x0.weeks.slice(0,n)}),D=[],alive=w=>(x.weeks[w-1]||[]).filter(m=>m.pts>0||(m.st||[]).length);
  for(let w=1;w<n;w++){const next=new Set(alive(w+1).map(m=>+m.rid));if(!next.size)continue;for(const m of alive(w).filter(m=>!next.has(+m.rid)).sort((a,b)=>a.pts-b.pts))D.push([w,m]);}
  const last=alive(n).sort((a,b)=>b.pts-a.pts),own=L.teams.filter(t=>(t.players||[]).length),over=last.length===1||(last.length===2&&own.length===1),win=over?(own.length===1&&last.find(m=>+m.rid===+own[0].id)||last[0]):null;
  if(over&&last.length===2)D.push([n,last.find(m=>m!==win)]);if(!D.length)return [];const tn=C.tn,r=D[D.length-1];
  return [{tag:"Guillotine",cls:"acc",head:over?`${tn(win.rid)} ${v238(tn(win.rid),"is","are")} the last one standing`:`${tn(r[1].rid)} ${v238(tn(r[1].rid),"is","are")} chopped, ${last.length} teams left`,lead:over?`${tn(win.rid)} outlasted ${x.size-1} teams and never got chopped. ${tn(r[1].rid)} fell last, with ${f1(r[1].pts)} in Week ${r[0]}.`:`${tn(r[1].rid)} had the low score of Week ${r[0]} with ${f1(r[1].pts)}.`,facts:D.slice().reverse().map(([w,m])=>[`Week ${w}: ${tn(m.rid)}`,f1(m.pts)]),det:["The numbers below are each chopped team's final score."],when:over?"Final":`Week ${n}`,pr:90}];}
wireStories=(function(prev){const H2H=/^(Upset|Blowout|Photo finish|Week in review|Standings|Streak|Slump|Playoff race|Preview|Injury report)$/;
  return function(){const G=HX.data,L=S.L;if(!G||!L)return prev();const x=G.LS.find(z=>z.id===L.id);if(!x)return prev();
    try{if(L.gl||x.gl){const n=gl238Weeks(x.weeks);if(n<1)return prev();const k=[x.id,n,S.week].join("|");WX238={id:x.id,w:n};try{const C=wxCtx();const g=wx238Gl(C,L);return g[0]&&g[0].when==="Final"?g:[...prev().filter(s=>!H2H.test(s.tag)),...g].sort((a,b)=>b.pr-a.pr);}finally{WX238=null;}}
      const B=L.br234,w=B&&po237Week(B,x);if(!w)return prev();const key=[x.id,w,S.week,GEN196,Math.floor(Date.now()/6e4)].join("|"),c=x._w238;if(c&&c.key===key&&c.g===G&&c.B===B)return c.v;WX238={id:x.id,w};try{const C=wxCtx(),v=[...prev().filter(s=>!H2H.test(s.tag)),...wx238Stories(C,B,w)].sort((a,b)=>b.pr-a.pr);x._w238={key,g:G,B,v};return v;}finally{WX238=null;}}catch(e){console.error(e);WX238=null;return prev();}};})(wireStories);
/* /v238 */
