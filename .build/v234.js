/* ===== v234 (owner 2026-12-29: championship / 3rd place / toilet bowl week showed no matchup, "playoff bracket should be
   visible"). Sleeper's playoff-week matchups carry no matchup_id until its bracket job runs (Week 17 on Tuesday: every
   matchup_id null, winners_bracket rounds 2+ with no w/l yet although Week 16 is final). v234 loads winners/losers
   brackets for leagues in their playoffs, settles each finished round from the round's real points (bracket w/l when
   Sleeper has them), and fills the missing matchup_id of the current week's matchups (sj wrapper: every caller that
   pairs by matchup_id - loadLeague, refreshLive, roster Lineup weeks - gets the pairs). Matchup page: stage line
   ("Championship · Week 17"); League + Matchup pages: Playoff bracket card (rounds, points, winner, you). Round weeks:
   playoff_round_type 0 one week per round, 2 two weeks per round (checked on a real league: round 1 Weeks 14-15, the
   combined winner advanced), 1 two-week championship only (no league to check). Toilet bowl (playoff_type 0): Sleeper's
   losers-bracket "w" is the team that scored FEWER points (it moves on to last place; checked: 108.30 beat 109.54);
   consolation (type 1) advances the higher score. Second week of a two-week round: myMatchup adds the first week's
   lead to the gap (same spread), so the win chance is for the combined total. ===== */
const BR234={};
function br234Weeks(B,r){const ps=B.ps,t=B.rt,R=B.R;if(t===2)return [ps+2*(r-1),ps+2*(r-1)+1];if(t===1&&r===R)return [ps+r-1,ps+r];return [ps+r-1];}
async function br234Load(l,week){const s=l.settings||{},ps=+s.playoff_week_start||0;if(!ps||week<ps)return;
  try{const id=l.league_id,[wb,lb]=await Promise.all(["winners_bracket","losers_bracket"].map(b=>sj(`${API}/league/${id}/${b}`).catch(()=>[])));
    if(!(wb||[]).length)return;const R=Math.max(...wb.map(b=>b.r||1));
    const B={id,ps,rt:+s.playoff_round_type||0,R,pt:+s.playoff_type||0,pteams:+s.playoff_teams||6,cur:week,pts:{},wk:{},W:[],L:[]};
    const last=Math.max(...[...wb,...(lb||[])].map(b=>br234Weeks(B,b.r||1).slice(-1)[0]));const wks=[];for(let w=ps;w<=Math.min(week,last);w++)wks.push(w);
    const mus=await Promise.all(wks.map(w=>sj(`${API}/league/${id}/matchups/${w}`).catch(()=>[])));
    wks.forEach((w,i)=>{const m={};for(const x of mus[i]||[])m[x.roster_id]=x.points||0;B.pts[w]=m;});
    const settle=(arr,side)=>{const out=[],by={};for(const b of [...(arr||[])].sort((a,c)=>(a.r-c.r)||(a.m-c.m))){
      const pick=(t,fr)=>{if(t!=null)return t;if(!fr)return null;const k=Object.keys(fr)[0],o=by[fr[k]];return o?(k==="w"?o.w:o.l):null;};
      const x={side,r:b.r,m:b.m,p:b.p||null,t1:pick(b.t1,b.t1_from),t2:pick(b.t2,b.t2_from),w:b.w??null,l:b.l??null,weeks:br234Weeks(B,b.r)};
      x.s1=x.t1!=null?x.weeks.reduce((a,w)=>a+((B.pts[w]||{})[x.t1]||0),0):null;x.s2=x.t2!=null?x.weeks.reduce((a,w)=>a+((B.pts[w]||{})[x.t2]||0),0):null;
      x.done=x.w!=null||(x.weeks.every(w=>w<week)&&x.t1!=null&&x.t2!=null&&x.s1>0&&x.s2>0&&x.s1!==x.s2);
      const tb=side==="L"&&B.pt===0;if(x.w==null&&x.done){x.w=(x.s1>x.s2)!==tb?x.t1:x.t2;x.l=x.w===x.t1?x.t2:x.t1;}x.tb=tb;
      by[b.m]=x;out.push(x);}return out;};
    B.W=settle(wb,"W");B.L=settle(lb,"L");
    for(const x of [...B.W,...B.L])if(x.t1!=null&&x.t2!=null)for(const w of x.weeks){const mp=B.wk[w]=B.wk[w]||{},mid=(x.side==="W"?900:950)+x.m;mp[x.t1]=mid;mp[x.t2]=mid;}
    BR234[id]=B;}catch(e){}}
sj=(function(prev){return async function(url,...a){const r=await prev(url,...a);
  try{const mm=/\/league\/([^/]+)\/matchups\/(\d+)$/.exec(String(url));const B=mm&&BR234[mm[1]],mp=B&&B.wk[+mm[2]];
    if(mp&&Array.isArray(r)&&r.length&&r.every(m=>m.matchup_id==null))return r.map(m=>mp[m.roster_id]!=null?Object.assign({},m,{matchup_id:mp[m.roster_id]}):m);}catch(e){}
  return r;};})(sj);
loadLeague=(function(prev){return async function(l,week){await br234Load(l,week);const L=await prev(l,week);try{if(BR234[l.league_id])L.br234=BR234[l.league_id];}catch(e){}return L;};})(loadLeague);
function br234Lab(B,x){if(x.side==="W"){if(x.p===1)return "Championship";if(x.p)return ordn(x.p)+" place game";const left=B.R-x.r;return left===1?"Semifinal":left===2?"Quarterfinal":"Round "+x.r;}
  if(B.pt===0)return x.p===1?"Toilet bowl final":x.p?"Toilet bowl · "+ordn(x.p)+" place":"Toilet bowl · round "+x.r;
  return x.p?ordn(B.pteams+x.p)+" place game":"Consolation · round "+x.r;}
function br234Mine(L){const B=L&&L.br234,me=L&&L.teams.find(t=>t.mine);if(!B||!me)return null;return [...B.W,...B.L].find(x=>x.weeks.includes(B.cur)&&(x.t1===me.id||x.t2===me.id))||null;}
function br234Card(L){const B=L&&L.br234;if(!B)return "";const nm=id=>{const t=L.teams.find(t=>t.id===id);return t?t.name:"To be decided";},me=(L.teams.find(t=>t.mine)||{}).id;
  const live=(x,id)=>{if(!x.weeks.includes(B.cur)||id==null)return null;const m=(L.matchups||[]).flat().find(z=>z&&L.teams[z.i]&&L.teams[z.i].id===id);if(!m)return null;return x.weeks.filter(w=>w<B.cur).reduce((a,w)=>a+((B.pts[w]||{})[id]||0),0)+(m.pts||0);};
  const row=(x,id,s)=>{const v=live(x,id)??s,o=id===x.t1?x.s2:x.s1,win=x.done&&v!=null&&o!=null&&v>o,lose=x.done&&v!=null&&o!=null&&v<o;
    return `<div class="br234r${win?" w":""}${lose?" l":""}${id===me?" me":""}"><span class="ell">${esc(id==null?"To be decided":nm(id))}${id===me?' <em>you</em>':""}</span><b class="num">${v!=null&&(v>0||x.done)?f1(v):""}</b></div>`;};
  const sec=(arr,title)=>{if(!arr.length)return "";const rs=[...new Set(arr.map(x=>x.r))];
    return `<h3 class="br234h">${title}</h3>`+rs.map(r=>{const xs=arr.filter(x=>x.r===r),wk=xs[0].weeks;
      return `<div class="br234rd"><div class="meta">Week ${wk.join("–")}${wk.includes(B.cur)?" · this week":""}</div>`+xs.map(x=>`<div class="br234m${(x.t1===me||x.t2===me)?" mine":""}"><div class="meta">${esc(br234Lab(B,x))}</div>${row(x,x.t1,x.s1)}${row(x,x.t2,x.s2)}</div>`).join("")+`</div>`;}).join("");};
  return `<section class="pan mt br234"><h2>Playoff bracket</h2>${sec(B.W,"Playoffs")}${B.L.length?`${B.pt===0?"":""}<details${(B.L.some(x=>x.t1===me||x.t2===me)&&!B.W.some(x=>x.weeks.includes(B.cur)&&(x.t1===me||x.t2===me)))?" open":""}><summary>${B.pt===0?"Toilet bowl":"Consolation bracket"}</summary>${B.pt===0?'<p class="meta">In the toilet bowl the team that loses each game moves on. The loser of the final finishes last.</p>':""}${sec(B.L,B.pt===0?"Toilet bowl":"Consolation")}</details>`:""}</section>`;}
/* final place once my last placement game is settled: winners p / p+1, consolation playoff_teams+p (+1), toilet bowl
   from the bottom (its "winner" finishes lower) */
function br234Finish(L){const B=L&&L.br234,me=L&&(L.teams.find(t=>t.mine)||{}).id;if(!B||me==null)return null;const N=L.size||L.teams.length;
  const xs=[...B.W,...B.L].filter(x=>x.p&&x.done&&(x.t1===me||x.t2===me));if(!xs.length)return null;const x=xs.sort((a,b)=>b.r-a.r)[0],won=x.w===me;
  if(x.side==="W")return won?x.p:x.p+1;if(B.pt===0)return N-(x.p-1)-(won?0:1);return B.pteams+(won?x.p:x.p+1);}
function br234Carry(L,a,b){const B=L&&L.br234;if(!B||a==null||b==null)return null;const x=[...B.W,...B.L].find(x=>x.weeks.includes(B.cur)&&x.weeks[0]<B.cur&&((x.t1===a&&x.t2===b)||(x.t1===b&&x.t2===a)));
  if(!x)return null;const pw=x.weeks.filter(w=>w<B.cur),pa=pw.reduce((s,w)=>s+((B.pts[w]||{})[a]||0),0),pb=pw.reduce((s,w)=>s+((B.pts[w]||{})[b]||0),0);return {x,pa,pb,lead:pa-pb,pw};}
myMatchup=(function(prev){return function(L){const M=prev(L);try{if(!M||!L||!L.br234)return M;const c=br234Carry(L,M.A.t.id,M.B.t.id);if(!c)return M;
  const d=nc216(M.A)-nc216(M.B),w=M.wpA,done=M.left&&M.left[0]<=0&&M.left[1]<=0;M.carry234=c;
  if(done){const t=d+c.lead;M.wpA=t>0?1:t<0?0:.5;return M;}
  let k=null;if(w>.002&&w<.998&&Math.abs(d)>=.5)k=Math.log(w/(1-w))/d;
  if(!(k>0)){const sd=Math.sqrt((nc216(M.A)*WP.k+WP.c)**2+(nc216(M.B)*WP.k+WP.c)**2)||1;k=1.7*WP.b/sd;}
  M.wpA=Math.max(.001,Math.min(.999,1/(1+Math.exp(-k*(d+c.lead)))));}catch(e){}return M;};})(myMatchup);
lg175Wp=(function(prev){return function(M,dA,dB){const c=M&&M.carry234;if(!c)return prev(M,dA,dB);
  try{const pa=nc216(M.A)+dA,pb=nc216(M.B)+dB,d=pa-pb+c.lead;let va=(pa*WP.k+WP.c)**2,vb=(pb*WP.k+WP.c)**2;
    if(S.mode==="live"&&M.left){const [ra,rb]=M.left;va*=LV123.s*Math.pow(Math.max(0,ra),LV123.p);vb*=LV123.s*Math.pow(Math.max(0,rb),LV123.p);}
    const sd=Math.sqrt(va+vb);return sd<.25?(d>0?1:d<0?0:.5):1/(1+Math.exp(-1.7*WP.b*d/sd));}catch(e){return null;}};})(lg175Wp);
vMatchup=(function(prev){return function(li){let h=prev(li);try{const L=S.leagues[li];if(!L||L.gl||!L.br234)return h;const x=br234Mine(L);
  if(x){let extra="";const me=L.teams.find(t=>t.mine),op=me&&L.teams.find(t=>t.id===(x.t1===me.id?x.t2:x.t1));const c=me&&op&&br234Carry(L,me.id,op.id);
    if(c){const n=x.weeks.indexOf(L.br234.cur)+1,ld=c.lead;extra=` · week ${n} of ${x.weeks.length} · ${Math.abs(ld)<.05?"tied":(ld>0?"you lead by ":"you trail by ")+f1(Math.abs(ld))} after Week ${c.pw.join("–")}`;}
    h=`<div class="br234st">${esc(br234Lab(L.br234,x))} · Week ${x.weeks.join("–")}${esc(extra)}</div>`+(c?`<p class="meta br234c">Two-week round: the combined score decides it. Win chances include the ${f1(c.pa)}–${f1(c.pb)} from Week ${c.pw.join("–")}.</p>`:x.weeks.length>1?`<p class="meta br234c">Two-week round: this win chance covers Week ${L.br234.cur} only. The combined score of Weeks ${x.weeks.join(" and ")} decides it.</p>`:"")+h;}else{const f=br234Finish(L);if(f)h=`<div class="br234st">Season over · you finished ${ordn(f)}</div>`+h;}
  h+=br234Card(L);}catch(e){}return h;};})(vMatchup);
vLeague=(function(prev){return function(){let h=prev();try{const L=S.L;if(L&&!L.gl&&L.br234)h+=br234Card(L);}catch(e){}return h;};})(vLeague);
(function(){const st=document.createElement("style");st.textContent=`
.br234st{display:inline-block;margin:2px 0 10px;padding:4px 10px;border-radius:999px;background:color-mix(in srgb,var(--acc) 16%,transparent);color:var(--acc);font:600 13px var(--fb)}
:root[data-theme="light"] .br234st{color:#BF4706}
.br234 h3.br234h{font-size:15px;margin:14px 0 6px}.br234 details summary{cursor:pointer;font-weight:600;margin-top:14px}
.br234rd{margin:0 0 12px}.br234m{border:1px solid var(--line);border-radius:12px;padding:8px 12px;margin-top:6px}
.br234m.mine{border-color:color-mix(in srgb,var(--acc) 60%,transparent)}
.br234r{display:flex;justify-content:space-between;gap:10px;padding:3px 0;color:var(--muted)}.br234r b{color:var(--ink)}
.br234r.w{color:var(--ink);font-weight:600}.br234r.l{opacity:.7}.br234r.me span{color:var(--acc)}.br234r em{font-style:normal;font-size:11px;opacity:.8}`;document.head.appendChild(st);})();
/* /v234 */
