// Instagram post maker: renders one post (1080x1350 images + caption) from live Hashmark data.
// Kinds: picks (this week's NFL win chances, Sunday), scorecard (projections vs Sleeper, Tuesday),
//        power (NFL power rankings), feature (one of the evergreen posts in marketing/instagram), auto (by weekday).
// Usage: node scripts/ig/make.js <kind> <out dir>   -> <out>/post.json {kind, title, caption, images:[file]}
// Data: hashmarkff.com/data/*.json (falls back to the repo's data/ when offline). No logos, no player photos.
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const BB=require('./bb.js');   // boom/bust odds replace the 80% windows (owner 2026-12-08)
const ROOT=path.join(__dirname,'..','..');
let [KIND,OUT]=[process.argv[2]||'auto',process.argv[3]||'/tmp/ig'];fs.mkdirSync(OUT,{recursive:true});
async function data(n){try{const r=await fetch('https://hashmarkff.com/data/'+n,{signal:AbortSignal.timeout(15000)});if(r.ok)return await r.json();}catch(e){}
  return JSON.parse(fs.readFileSync(path.join(ROOT,'data',n),'utf8'));}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pc=x=>Math.round(x*100)+'%';
const MARK=s=>`<svg viewBox="10 10 80 80" width="${s}" height="${s}"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="#F5F5F7"/><rect x="20" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="20" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/></svg>`;
const FONT=fs.existsSync(path.join(ROOT,'fonts','inter-latin-wght-normal.woff2'))?'data:font/woff2;base64,'+fs.readFileSync(path.join(ROOT,'fonts','inter-latin-wght-normal.woff2')).toString('base64'):'https://hashmarkff.com/fonts/inter-latin-wght-normal.woff2';
const page=(body,extra='')=>`<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:Inter;font-weight:100 900;src:url(${FONT}) format("woff2")}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1350px;font-family:Inter;background:#06070A;color:#F5F5F7;overflow:hidden;position:relative;font-feature-settings:"tnum"}
.glow{position:absolute;inset:0;background:radial-gradient(70% 40% at 50% 100%,rgba(232,90,12,.22),transparent 70%),radial-gradient(60% 30% at 0% 0%,rgba(232,90,12,.14),transparent 70%)}
.top{position:absolute;left:72px;right:72px;top:64px;display:flex;justify-content:space-between;align-items:center}
.wm{display:flex;align-items:center;gap:12px;font-weight:750;font-size:38px;letter-spacing:-.035em}.url{font-size:24px;font-weight:600;color:#8E8E93}
.ey{position:absolute;left:72px;top:160px;font-size:26px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#FF7A2E}
h1{position:absolute;left:72px;right:72px;top:204px;font-weight:800;font-size:70px;letter-spacing:-.04em;line-height:1.04}h1 span{color:#FF7A2E}
.box{position:absolute;left:72px;right:72px;background:#121316;border:2px solid #232429;border-radius:36px;padding:28px 36px}
.foot{position:absolute;left:72px;right:72px;bottom:56px;font-size:23px;line-height:1.4;color:#8E8E93;font-weight:500}
${extra}</style></head><body><div class="glow"></div><div class="top"><div class="wm">${MARK(40)}hashmark</div><div class="url">hashmarkff.com</div></div>${body}</body></html>`;
const TAGS=require('./tpl.js').TAGS2;   // owner 2026-12-10: own tag first, no #sleeper

async function picks(){const T=await data('teams.json');const open=T.games.filter(g=>!g.final);if(!open.length)return null;
  const wk=Math.min(...open.map(g=>g.wk));const G=open.filter(g=>g.wk===wk).map(g=>{const fav=g.p>=.5;return {fav:fav?g.h:g.a,dog:fav?g.a:g.h,p:fav?g.p:1-g.p,home:fav};}).sort((a,b)=>b.p-a.p);
  const c=T.card||{};const n=G.length,rh=Math.min(60,Math.floor(760/n));
  const rows=G.map(g=>`<div class="pr" style="height:${rh}px"><b>${g.fav}</b><span class="vs">${g.home?'vs':'@'} ${g.dog}</span><div class="bar"><i style="width:${(g.p*100).toFixed(1)}%"></i></div><em>${pc(g.p)}</em></div>`).join('');
  // owner 2026-12-10 redesign: every game as one bar split to 100%, likelier winner in orange, most lopsided first
  const T2=require('./tpl.js');const GG=open.filter(g=>g.wk===wk).map(g=>({a:g.a,h:g.h,p:g.p})).sort((x,y)=>Math.abs(y.p-.5)-Math.abs(x.p-.5));
  const allLine=open.filter(g=>g.wk===wk).every(g=>g.src==='line');
  const html=T2.page({badge:'Win chances',wk:`Week ${wk}`,css:`h1{font-size:68px}`,body:`<h1>Every Week ${wk} game in one picture</h1>
   <div class="sub" style="font-size:29px">Each bar splits 100% between the two teams. Longer orange side = the team more likely to win.</div>
   <div class="card" style="margin-top:24px;padding:16px 34px">${T2.splitBars(GG)}</div>
   <div style="font:500 22px I;color:#6E6E73;margin-top:12px">Most lopsided at the top. ${allLine?'Based on the betting line.':'Based on the betting line when one is posted, our team ratings otherwise.'} Not betting advice.</div>`});
  const top=G[0],close=G[G.length-1];
  const nflpicks={season:T.season,wk,t:new Date().toISOString(),games:open.filter(g=>g.wk===wk).map(g=>({a:g.a,h:g.h,p:g.p,src:g.src}))};
  return {title:`Week ${wk} win chances`,html:[html],nflpicks,caption:`Every Week ${wk} game in one picture.\n\nBiggest favorite: ${top.fav} (${pc(top.p)}) ${top.home?'vs':'at'} ${top.dog}. Closest call: ${close.fav} ${close.home?'vs':'at'} ${close.dog}, ${pc(close.p)}.\n\n${c.n>=16?`The favorite in our win chances has won ${pc(c.acc)} of ${c.n} graded games this season (our numbers follow the betting line when one is posted). `:''}Your own matchups get the same treatment in the app: free, read-only, just your Sleeper username. Link in bio.\n\nNot betting advice.\n\n${TAGS}`};}

// NFL results (owner 2026-12-06): grades the win chances exactly as posted on Thursday (state.nflpicks) once every game of
// that week is final. Grade = Brier skill vs a coin flip (1 - Brier/.25): A .30+, B .18+, C .06+, D -.06+, F below.
const NGR=b=>{const s=1-b/.25;return s>=.30?'A':s>=.18?'B':s>=.06?'C':s>=-.06?'D':'F';};
async function nflresults(){const T=await data('teams.json');const fin=(a,h,wk)=>T.games.find(g=>g.wk===wk&&g.a===a&&g.h===h);
  const E=Object.values(STATE.nflpicks||{}).filter(e=>e.season===T.season).map(e=>({...e,res:e.games.map(g=>({...g,f:fin(g.a,g.h,e.wk)}))}))
    .filter(e=>e.res.length&&e.res.every(g=>g.f&&g.f.final&&g.f.hs!=null)).sort((a,b)=>a.wk-b.wk);
  if(!E.length)return null;const L=E[E.length-1],key=`nflresults-${T.season}-${L.wk}`;if(posted(key)&&!process.env.IG_TEST)return null;
  const sc=e=>e.res.map(g=>{const hw=g.f.hs>g.f.as_,tie=g.f.hs===g.f.as_,fav=g.p>=.5?g.h:g.a,pf=Math.max(g.p,1-g.p);
    return {...g,fav,dog:fav===g.h?g.a:g.h,pf,tie,right:!tie&&g.p!==.5&&((g.p>.5)===hw),br:tie?(g.p-.5)**2:(g.p-(hw?1:0))**2,fs:fav===g.h?g.f.hs:g.f.as_,ds:fav===g.h?g.f.as_:g.f.hs};});
  const W=sc(L),all=E.flatMap(sc);const rec=x=>[x.filter(g=>g.right).length,x.filter(g=>!g.right&&!g.tie&&g.p!==.5).length];
  const [ww,wl]=rec(W),[sw,sl]=rec(all);const bw=W.reduce((a,g)=>a+g.br,0)/W.length,bs=all.reduce((a,g)=>a+g.br,0)/all.length;const gw=NGR(bw),gs=NGR(bs);
  const ups=W.filter(g=>!g.right&&!g.tie&&g.pf>=.65).sort((a,b)=>b.pf-a.pf);const bins=[[.5,.6],[.6,.7],[.7,.8],[.8,1.01]].map(([a,b])=>{const x=all.filter(g=>!g.tie&&g.pf>=a&&g.pf<b);
    return {lab:`${Math.round(a*100)}–${b>1?100:Math.round(b*100)}%`,n:x.length,said:x.length?x.reduce((s,g)=>s+g.pf,0)/x.length:0,won:x.length?x.filter(g=>g.right).length/x.length:0};}).filter(b=>b.n>0);
  const CSS=ROWCSS+`.rw{height:auto;min-height:62px;padding:8px 0}.rw small{display:block}.rw em{font-style:normal;font-size:30px;font-weight:800}.rw em.g{color:#8E8E93}.rw em.o{color:#FF7A2E}.rw em.r{color:#FF453A}
   .kp{display:flex;justify-content:space-between;padding:8px 0 22px;border-bottom:1px solid #232429;margin-bottom:6px}.kp b{display:block;font-size:62px;font-weight:800;letter-spacing:-.03em}.kp small{font-size:22px;color:#8E8E93;font-weight:600}`;
  const s1=page(`<div class="ey">Week ${L.wk} NFL results · picks posted ${new Date(L.t).toLocaleDateString('en-US',{weekday:'long',timeZone:'America/New_York'})}</div><h1>${ww}-${wl} this week.<br><span>Grade: ${gw}</span></h1>
   <div class="box" style="top:420px"><div class="kp"><div><b>${ww}-${wl}</b><small>week ${L.wk}</small></div><div><b>${sw}-${sl}</b><small>season (${E.length} week${E.length>1?'s':''})</small></div><div><b>${gs}</b><small>season grade</small></div></div>
   ${[['Favorites that won',`of ${W.length} games, as posted before kickoff`,`${pc(ww/Math.max(1,ww+wl))}`],['Brier score this week',`0 is perfect, a coin flip scores .250`,bw.toFixed(3)],
     ['Upsets',ups.length?ups.slice(0,2).map(g=>`${g.dog} over ${g.fav} (we had ${g.fav} ${pc(g.pf)})`).join(' · '):'no favorite of 65%+ lost',String(ups.length)]].map(r=>`<div class="rw"><div><b>${r[0]}</b><small>${r[1]}</small></div><em class="o">${r[2]}</em></div>`).join('')}</div>
   <div class="foot">Graded on the exact numbers we posted, not later updates. Grade = how much better than a coin flip (Brier skill). Swipe →</div>`,CSS);
  const s2=page(`<div class="ey">Week ${L.wk} · every game</div><h1>Called it,<br><span>or didn't.</span></h1>
   <div class="box" style="top:390px;padding:18px 26px"><div class="gg">${[...W].sort((a,b)=>b.pf-a.pf).map(g=>`<div class="gc ${g.tie?'t':g.right?'y':'n'}"><div><b>${g.fav} <span>${pc(g.pf)}</span></b><small>${g.fav===g.h?'vs':'at'} ${g.dog} · ${g.fs}-${g.ds}</small></div><em>${g.tie?'TIE':g.right?'✓':'✗'}</em></div>`).join('')}</div></div>
   <div class="foot">Favorite and the win chance we posted. Not betting advice.</div>`,CSS+`.gg{display:grid;grid-template-columns:1fr 1fr;gap:10px 14px}.gc{display:flex;justify-content:space-between;align-items:center;background:#17181C;border-radius:16px;padding:12px 16px}
   .gc b{font-size:26px;font-weight:800}.gc b span{color:#A1A1A6;font-weight:700}.gc small{display:block;font-size:19px;color:#8E8E93;font-weight:600;margin-top:2px}.gc em{font-style:normal;font-size:30px;font-weight:800}
   .gc.y em{color:#FF7A2E}.gc.n em{color:#FF453A}.gc.n{box-shadow:inset 0 0 0 2px rgba(255,69,58,.35)}.gc.t em{color:#8E8E93}`);
  const s3=page(`<div class="ey">Season · ${all.length} games graded</div><h1>Are the numbers<br><span>honest?</span></h1>
   <div class="box" style="top:420px;padding:10px 36px"><div class="hd2" style="display:flex;justify-content:space-between;font-size:20px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8E8E93;padding:10px 0"><span>We gave the favorite</span><span>said · won</span></div>
   ${bins.map(b=>`<div class="rw" style="min-height:96px"><div><b>${b.lab}</b><small>${b.n} games</small></div><em class="o">${pc(b.said)} · ${pc(b.won)}</em></div>`).join('')}</div>
   <div class="foot">If a 70% favorite wins about 70% of the time, the numbers are honest. Small groups swing a lot early in the season.</div>`,CSS);
  const checks=[C(W.every(g=>g.f.final),'every game final'),C(W.length>=8&&W.length<=16,`${W.length} games`),C(ww+wl+W.filter(g=>g.tie||g.p===.5).length===W.length,'record adds up'),
    C(bw>=0&&bw<=1,'brier in range'),C(all.length===E.reduce((a,e)=>a+e.games.length,0),'season recounted'),C(ageH(T.built)<24,'teams file fresh')];
  return {key,checks,title:`Week ${L.wk} NFL results`,html:all.length>=48?[s1,s2,s3]:[s1,s2],
    caption:`Week ${L.wk} NFL results: ${ww}-${wl}, grade ${gw}. Season: ${sw}-${sl} (grade ${gs}).\n\n${ups.length?`Upsets that got us: ${ups.map(g=>`${g.dog} over ${g.fav} (${pc(g.pf)})`).join(', ')}.\n\n`:''}Graded on the exact win chances we posted before kickoff. Grade = how much better than a coin flip (Brier skill: A .30+, B .18+, C .06+).\n\nHow the numbers are made: when a betting line is posted we use it (in our testing nothing, our own team ratings included, beat the closing line), otherwise Hashmark's team ratings. The edge we sell is in your fantasy matchups, and those are graded every week too.\n\nNot betting advice.\n\n${TAGS} #nflpicks`};}

async function scorecard(){const R=await data('report.json');const p=R.projections;if(!p||!p.weeks)return null;
  const W=Object.entries(p.weeks).map(([w,v])=>({w:+w,...v})).sort((a,b)=>a.w-b.w);const last=W[W.length-1];
  const D=W.map(x=>({...x,d:x.sl-x.hm}));const md=Math.max(.05,...D.map(x=>Math.abs(x.d)));const H=420,Z=Math.round(H*Math.max(...D.map(x=>x.d),0)/(Math.max(...D.map(x=>x.d),0)+Math.max(0,...D.map(x=>-x.d))||1)),bw=Math.floor(840/W.length),sc=H/(Math.max(...D.map(x=>x.d),0)+Math.max(0,...D.map(x=>-x.d)));
  const bars=D.map(x=>`<div class="wk" style="width:${bw}px"><div class="col"><i class="${x.d>=0?'up':'dn'}" style="height:${Math.max(3,Math.abs(x.d)*sc).toFixed(0)}px;${x.d>=0?`bottom:${H-Z}px`:`top:${Z}px`}"></i></div><span${x.d>0?' class="won"':''}>${x.w}</span></div>`).join('');
  const lead=((1-p.mae_hm/p.mae_sleeper)*100).toFixed(1);
  const html=page(`<div class="ey">Projection scorecard · week ${last.w}</div><h1>Closer than Sleeper<br><span>${p.weeks_beat} of ${p.n_weeks} weeks.</span></h1>
  <div class="box" style="top:420px"><div class="lg"><span>Points per player Hashmark was closer than Sleeper, by week</span></div><div class="ch"><div class="zl" style="top:${Z}px"></div>${bars}</div>
  <div class="tot"><div><b>${p.mae_hm.toFixed(2)}</b><small>Hashmark avg miss</small></div><div><b class="g">${p.mae_sleeper.toFixed(2)}</b><small>Sleeper avg miss</small></div><div><b>${lead}%</b><small>smaller misses</small></div></div></div>
  <div class="foot">Average miss = points between a player's projection and his real score. Week ${last.w}: Hashmark ${last.hm.toFixed(2)}, Sleeper ${last.sl.toFixed(2)} (${last.n} players). Bars above the line: Hashmark was closer.</div>`,
  `.lg{font-size:23px;color:#A1A1A6;font-weight:600}
  .ch{position:relative;display:flex;height:${H+44}px;margin-top:22px}.zl{position:absolute;left:0;right:0;height:2px;background:#3A3A3F}.wk{display:flex;flex-direction:column;align-items:center}
  .col{position:relative;height:${H}px;width:100%}.col i{position:absolute;left:50%;transform:translateX(-50%);width:${Math.max(14,bw-30)}px;border-radius:6px}.col i.up{background:linear-gradient(0deg,#B8430A,#FF7A2E)}.col i.dn{background:#3A3A3F}
  .wk span{margin-top:14px;font-size:20px;color:#636366;font-weight:700}.wk span.won{color:#FF7A2E}
  .tot{display:flex;justify-content:space-between;margin-top:22px;padding-top:22px;border-top:1px solid #232429}.tot b{display:block;font-size:52px;font-weight:800;letter-spacing:-.03em}.tot b.g{color:#8E8E93}.tot small{font-size:21px;color:#8E8E93;font-weight:600}`);
  return {title:`Projection scorecard, week ${last.w}`,html:[html],caption:`Week ${last.w} is graded. Hashmark's projections landed closer to real scores than Sleeper's own in ${p.weeks_beat} of ${p.n_weeks} weeks this season.\n\nAverage miss per player: ${p.mae_hm.toFixed(2)} pts for Hashmark vs ${p.mae_sleeper.toFixed(2)} for Sleeper. Every projection is replayed from the inputs the app had before kickoff, and the full report card is in the app.\n\nFree for your Sleeper leagues. Link in bio.\n\n${TAGS}`};}

async function power(){const T=await data('teams.json');const L=Object.entries(T.teams).map(([k,v])=>({k,...v})).sort((a,b)=>a.rank-b.rank).slice(0,12);
  const rows=L.map(t=>`<div class="pw"><em>${t.rank}</em><b>${t.k}</b><span class="rec">${t.rec[0]}-${t.rec[1]}${t.rec[2]?'-'+t.rec[2]:''}</span><span class="rt">${t.r>0?'+':''}${t.r.toFixed(1)}</span></div>`).join('');
  const nx=L[0].next&&L[0].next[0];
  const html=page(`<div class="ey">NFL power rankings · week ${nx?nx.wk:''}</div><h1>The top 12,<br><span>by points, not vibes.</span></h1>
  <div class="box" style="top:400px;padding:12px 36px"><div class="pw hd"><em>#</em><b>Team</b><span class="rec">Record</span><span class="rt">vs avg</span></div>${rows}</div>
  <div class="foot">Rating = points better than an average team on a neutral field, from every score this season, adjusted for opponents.</div>`,
  `.pw{display:flex;align-items:center;height:58px;font-size:31px;border-bottom:1px solid #232429}.pw:last-child{border:0}.pw em{width:70px;font-style:normal;color:#FF7A2E;font-weight:800}.pw b{flex:1;font-weight:800}
  .pw .rec{width:200px;color:#A1A1A6;font-weight:600}.pw .rt{width:140px;text-align:right;font-weight:800}.pw.hd{height:52px;font-size:20px;color:#636366;text-transform:uppercase;letter-spacing:.06em}.pw.hd *{color:#636366!important;font-weight:700}`);
  return {title:`NFL power rankings${nx?', week '+nx.wk:''}`,html:[html],caption:`NFL power rankings${nx?' heading into week '+nx.wk:''}. ${L[0].k} on top at ${L[0].r>0?'+':''}${L[0].r.toFixed(1)} points better than an average team.\n\nThe rating moves with every score, adjusted for who each team played, and it feeds Hashmark's fantasy playoff schedules and streamers.\n\nFree for your Sleeper leagues. Link in bio.\n\n${TAGS}`};}

function feature(i){const dir=process.env.IG_FEATURE_DIR?path.resolve(ROOT,process.env.IG_FEATURE_DIR):path.join(ROOT,'marketing','instagram');const files=fs.readdirSync(dir).filter(f=>/^\d\d-.*\.png$/.test(f)&&!/story/.test(f)).sort();if(!files.length)return null;
  const caps=fs.readFileSync(path.join(dir,'captions.txt'),'utf8').split(/\n\n/);const f=files[i%files.length];const n=f.slice(0,2);
  const cap=(caps.find(c=>c.startsWith(n+' '))||'').slice(3);
  return {title:'Feature: '+f.replace(/^\d+-|\.png$/g,''),files:[path.join(dir,f)],caption:`${cap}\n\n${/read-only/.test(cap)?'Link in bio.':'Free for your Sleeper leagues, read-only, no password. Link in bio.'}\n\n${TAGS}`};}

// ---------- shared checks (every number is re-derived or range-checked before a post can go out on its own) ----------
const ageH=t=>(Date.now()-new Date(t).getTime())/36e5;
const C=(ok,msg)=>({ok:!!ok,msg});
const STATE=(()=>{try{return JSON.parse(fs.readFileSync(process.env.IG_STATE||'/tmp/ig-state.json','utf8'));}catch(e){return {};}})();
const posted=k=>!!((STATE.posted||{})[k]);posted.keys=()=>Object.keys(STATE.posted||{});
async function curWeek(){const T=await data('teams.json');let SC=null;try{SC=await data('sched.json');}catch(e){}
  /* a game counts as played once it is final or kicked off 5+ h ago (results files can lag a night game by hours) */
  const kick=g=>{const x=SC&&SC.games.find(z=>z.wk===g.wk&&z.a===g.a&&z.h===g.h);if(!x||!x.day||!x.time)return null;const t=Date.parse(`${x.day}T${x.time}:00-05:00`);return isFinite(t)?t:null;};
  const open=T.games.filter(g=>!g.final&&!(kick(g)&&Date.now()-kick(g)>5*36e5));return {T,wk:open.length?Math.min(...open.map(g=>g.wk)):null,season:T.season};}
let PL=null;async function players(){if(PL)return PL;for(const u of['https://cdn.hashmarkff.com/sleeper/players/nfl','https://api.sleeper.app/v1/players/nfl']){
  try{const r=await fetch(u,{signal:AbortSignal.timeout(60000)});if(r.ok){PL=await r.json();if(Object.keys(PL).length>3000)return PL;}}catch(e){}}throw new Error('no Sleeper player list');}
const nm=p=>p?`${p.first_name} ${p.last_name}`:'';

async function buysell(){const A=await data('adv.json'),V=(await data('values.json')).v,P=await players();const {wk,season}=await curWeek();if(!wk)return null;
  const rows=Object.entries(A.p).filter(([id,a])=>['RB','WR','TE'].includes(a.pos)&&a.g>=5&&a.xfp!=null&&a.fp!=null&&a.fpoe!=null&&P[id]&&P[id].active!==false).map(([id,a])=>{const pl=P[id];
    const last=Math.max(...(a.w||[]).map(w=>w[0]),0);return {id,a,pl,name:nm(pl),team:pl.team||a.team,inj:pl.injury_status||'',last,val:(V[id]||{}).dd||0};})
    .filter(r=>r.last>=wk-2&&!/^(IR|Out|Doubtful|PUP|Sus)/i.test(r.inj)&&r.team);
  const top36=Object.values(V).map(x=>x.dd||0).sort((x,y)=>y-x)[35]||1e9;
  const buy=rows.filter(r=>r.a.fpoe<=-2&&r.a.xfp>=12).sort((x,y)=>y.a.xfp-x.a.xfp).slice(0,4);
  const sell=rows.filter(r=>r.a.fpoe>=2.5&&r.a.fp>=12&&(r.a.td||0)>=(r.a.xtd||0)+2&&r.val<top36).sort((x,y)=>y.a.fpoe-x.a.fpoe).slice(0,4);
  const checks=[C(ageH(A.asof)<72,`usage data is ${ageH(A.asof).toFixed(0)} h old (max 72)`),C(buy.length>=3&&sell.length>=3,`${buy.length} buy-low and ${sell.length} sell-high players (need 3+ each)`),
    ...[...buy,...sell].map(r=>C(Math.abs(r.a.fp-r.a.xfp-r.a.fpoe)<.15&&r.name.length>3&&r.a.g>=5,`${r.name}: ${r.a.fp} scored - ${r.a.xfp} expected = ${r.a.fpoe} over ${r.a.g} games`)),
    C(!buy.some(b=>sell.some(x=>x.id===b.id)),'no player on both lists'),...sell.map(r=>C(r.a.td>=r.a.xtd+2&&r.val<top36,`${r.name}: ${r.a.td} TDs vs ${r.a.xtd} expected, value ${r.val} below top-36 ${top36}`)),C(!posted(`buysell-${season}-${wk}`),'not posted this week yet')];
  const row=(r,t)=>`<div class="bs"><div><b>${esc(r.name)}</b><small>${r.a.pos} · ${esc(r.team)}${t?` · ${r.a.td} TDs on ${r.a.xtd.toFixed(1)} expected`:''}</small></div><div class="n"><em>${r.a.fp.toFixed(1)}</em><span>vs ${r.a.xfp.toFixed(1)} expected</span></div></div>`;
  const html=page(`<div class="ey">Week ${wk} · buy low, sell high</div><h1>Points his usage<br><span>says are coming.</span></h1>
  <div class="box" style="top:390px;padding:22px 36px"><div class="hd2 g">Buy low · scoring below his usage</div>${buy.map(r=>row(r)).join('')}</div>
  <div class="box" style="top:800px;padding:22px 36px"><div class="hd2 r">Sell high · touchdowns running ahead of usage</div>${sell.map(r=>row(r,1)).join('')}</div>
  <div class="foot">PPR points per game this season vs the points his targets, carries and field position usually produce. Gaps like these tend to close.</div>`,
  `.hd2{font-size:22px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:6px}.hd2.g{color:#FF7A2E}.hd2.r{color:#A1A1A6}
  .bs{display:flex;justify-content:space-between;align-items:center;height:76px;border-bottom:1px solid #232429}.bs:last-child{border:0}.bs b{display:block;font-size:31px;font-weight:800}.bs small{font-size:21px;color:#8E8E93;font-weight:600}
  .bs .n{text-align:right}.bs em{display:block;font-style:normal;font-size:34px;font-weight:800}.bs span{font-size:20px;color:#8E8E93;font-weight:600}`);
  const line=(r,t)=>`${r.name} (${r.a.pos}, ${r.team}): ${r.a.fp.toFixed(1)} a game vs ${r.a.xfp.toFixed(1)} expected${t?`, ${r.a.td} TDs on ${r.a.xtd.toFixed(1)} expected`:''}`;
  return {key:`buysell-${season}-${wk}`,checks,title:`Week ${wk} buy low / sell high`,html:[html],caption:`Buy low, sell high: week ${wk}.\n\nScoring below what his usage usually produces (buy):\n${buy.map(r=>line(r)).join('\n')}\n\nScoring above it, mostly on touchdowns (sell):\n${sell.map(r=>line(r,1)).join('\n')}\n\nExpected points come from each player's targets, carries and where on the field he gets them. Hashmark flags these for the players in your own leagues, with trade ideas that fit both teams. Link in bio.\n\n${TAGS}`};}

// Breaking news: only clear, confirmed items about players who matter, reported by 2+ outlets, matched against Sleeper.
const NEWS_RX={season:/(out for (the )?(rest of the )?season|season[- ]ending|tor[en] (his )?(acl|achilles))/i,ir:/(placed on (injured reserve|ir)\b|(to|on) (injured reserve|ir)\b|lands on ir\b)/i,
  trade:/(\btraded to\b|\bacquires?\b|\bacquired\b|\btrade sends\b)/i,release:/(\breleased\b|\bwaived\b|\bcut ties with\b|\bcut by\b)/i,suspension:/\bsuspended\b/i};
const HEDGE=/(could|might|may|would|should|rumou?r|interest|eyeing|explor|listening|possib|potential|expected to|likely|\?|reportedly considering|if )/i;
const PHRASE={season:'Out for the season',ir:'Placed on injured reserve',trade:'Traded',release:'Released',suspension:'Suspended'};
async function news(){const N=await data('news.json'),V=(await data('values.json')).v,A=await data('adv.json'),P=await players();
  const since=Date.now()-12*36e5,items=N.items.filter(x=>x.ts>=since&&!HEDGE.test(x.t));
  const idx={};for(const [id,p] of Object.entries(P)){if(!['QB','RB','WR','TE'].includes(p.position)||!p.team&&!(A.p[id]))continue;const k=nm(p).toLowerCase();if(k.length>5)(idx[k]=idx[k]||[]).push(id);}
  const hits={};for(const it of items){const t=it.t;for(const [cat,rx] of Object.entries(NEWS_RX)){const m=t.match(rx);if(!m)continue;
      const lower=t.toLowerCase();let best=null;for(const k in idx){const at=lower.indexOf(k);if(at>=0&&at<m.index&&new RegExp('\\b'+k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b').test(lower)&&(!best||at<best.at))best={k,at};}
      if(!best||idx[best.k].length!==1)continue;const id=idx[best.k][0];const h=hits[id+'|'+cat]=hits[id+'|'+cat]||{id,cat,srcs:new Set(),items:[]};h.srcs.add(it.src);h.items.push(it);}}
  const cands=Object.values(hits).map(h=>({...h,val:(V[h.id]||{}).dd||0,pl:P[h.id],a:A.p[h.id]})).filter(h=>h.val>=3500&&!posted(`news-${h.id}-${h.cat}`)).sort((x,y)=>y.val-x.val);
  const today=new Date().toISOString().slice(0,10),nToday=((STATE.day||{})[today]||{}).news||0;
  for(const h of cands){const p=h.pl,a=h.a||{};const name=nm(p);
    const sleeperOk=h.cat==='trade'?(a.team&&p.team&&a.team!==p.team):['season','ir'].includes(h.cat)?!!p.injury_status:h.cat==='release'?true:true;
    const next=['season','ir','release','suspension'].includes(h.cat)&&p.team?Object.entries(P).filter(([id,q])=>q.team===p.team&&q.position===p.position&&id!==h.id&&q.depth_chart_order&&q.depth_chart_order<=3&&!/^(IR|Out)/.test(q.injury_status||'')).sort((x,y)=>x[1].depth_chart_order-y[1].depth_chart_order)[0]:null;
    const srcs=[...h.srcs];
    const checks=[C(srcs.length>=2,`reported by ${srcs.length} outlet(s): ${srcs.join(', ')} (need 2+)`),C(sleeperOk,h.cat==='trade'?`Sleeper lists him on ${p.team||'no team'} (was ${a.team||'?'})`:`Sleeper injury status: ${p.injury_status||'none yet'}`),
      C(ageH(N.built)<2,`news file ${ageH(N.built).toFixed(1)} h old`),C(nToday<2,`${nToday} breaking posts today (max 2)`),C(h.val>=3500,`dynasty value ${h.val}`)];
    const ppg=a.fp!=null&&a.g?`${a.fp.toFixed(1)} PPR points a game in ${a.g} games this season`:null;
    const html=page(`<div class="ey">Breaking · ${h.cat==='season'||h.cat==='ir'?'injury':h.cat}</div><h1>${esc(name)}<br><span>${PHRASE[h.cat]}.</span></h1>
    <div class="box" style="top:420px"><div class="kv"><small>Player</small><b>${p.position} · ${esc(p.team||'Free agent')}</b></div>${ppg?`<div class="kv"><small>This season</small><b>${a.fp.toFixed(1)} PPR / game</b></div>`:''}
    ${next?`<div class="kv"><small>Next on the depth chart</small><b>${esc(nm(next[1]))}</b></div>`:''}<div class="kv"><small>Reported by</small><b>${esc(srcs.slice(0,3).join(' · '))}</b></div></div>
    <div class="foot">Hashmark updates projections, values and lineup advice for your leagues as news lands.</div>`,
    `.kv{padding:22px 0;border-bottom:1px solid #232429}.kv:last-child{border:0}.kv small{display:block;font-size:22px;color:#8E8E93;font-weight:600;text-transform:uppercase;letter-spacing:.06em}.kv b{font-size:40px;font-weight:800}`);
    return {key:`news-${h.id}-${h.cat}`,news:true,checks,title:`Breaking: ${name} ${PHRASE[h.cat].toLowerCase()}`,html:[html],
      caption:`${name} (${p.position}, ${p.team||'free agent'}): ${PHRASE[h.cat].toLowerCase()}, per ${srcs.slice(0,2).join(' and ')}.${ppg?`\n\n${ppg}.`:''}${next?` Next on the ${p.team} depth chart at ${p.position}: ${nm(next[1])}.`:''}\n\nHashmark updates projections and values for your Sleeper leagues as news lands. Link in bio.\n\n${TAGS}`};}
  return null;}

// ---------- posts read straight from the live app (scripts/ig/appdata.js -> IG_APPDATA) ----------
const AD=()=>{try{return JSON.parse(fs.readFileSync(process.env.IG_APPDATA||'/tmp/appdata.json','utf8'));}catch(e){return null;}};
const fmtName=d=>d.rec===1?'PPR':d.rec===.5?'half-PPR':d.rec===0?'standard':'league';
const vsat=r=>`${r.home===false?'@':'vs'} ${esc(r.opp||'')}`;
const ROWCSS=`.rw{display:flex;justify-content:space-between;align-items:center;height:72px;border-bottom:1px solid #232429}.rw:last-child{border:0}.rw b{display:block;font-size:30px;font-weight:800}.rw small{font-size:20px;color:#8E8E93;font-weight:600}
  .rw .n{text-align:right}.rw em{display:block;font-style:normal;font-size:34px;font-weight:800}.rw span{font-size:19px;color:#8E8E93;font-weight:600}.hd2{font-size:22px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;margin-bottom:4px}.hd2.g{color:#FF7A2E}.hd2.r{color:#A1A1A6}`;
async function projs(){const d=AD();if(!d||!d.proj)return null;const R=await data('report.json'),pj=R.projections||{};const {wk,season}=await curWeek();
  const med=a=>{const v=[...a].sort((x,y)=>x-y);return v.length?v[Math.floor(v.length/2)]:0;};const off={};for(const ps of ['QB','RB','WR','TE'])off[ps]=med(d.proj.filter(x=>x.pos===ps).map(x=>x.hm-x.sl));
  const L=d.proj.map(x=>({...x,d:+(x.hm-x.sl).toFixed(2),c:+(x.hm-x.sl-off[x.pos]).toFixed(2)}));let up=L.filter(x=>x.c>=1&&x.d>=1).sort((a,b)=>b.c-a.c),dn=L.filter(x=>x.c<=-1&&x.d<=-1).sort((a,b)=>a.c-b.c);
  const both=up.length>=2&&dn.length>=2;if(both){up=up.slice(0,4);dn=dn.slice(0,4);}else if(dn.length>=4){up=[];dn=dn.slice(0,7);}else if(up.length>=4){dn=[];up=up.slice(0,7);}
  const f=fmtName(d);const row=x=>`<div class="rw"><div><b>${esc(x.name)}</b><small>${x.pos} · ${esc(x.team)} ${vsat(x)}</small></div><div class="n"><em>${x.hm.toFixed(1)}</em><span>Sleeper ${x.sl.toFixed(1)}</span></div></div>`;
  const checks=[C(d.week===wk,`app week ${d.week}, schedule week ${wk}`),C(ageH(d.built)<3,'app numbers pulled within 3 h'),C(both||up.length>=4||dn.length>=4,`${up.length} higher / ${dn.length} lower`),...up.map(x=>C(x.d>=1,`${x.name} really is higher (+${x.d})`)),...dn.map(x=>C(x.d<=-1,`${x.name} really is lower (${x.d})`)),
    ...[...up,...dn].map(x=>C(Math.abs(x.hm-x.sl-x.d)<.02&&x.hm>=0&&x.hm<60&&x.sl>=8,`${x.name}: Hashmark ${x.hm} vs Sleeper ${x.sl}`)),C(pj.weeks_beat<=pj.n_weeks,`report: ${pj.weeks_beat} of ${pj.n_weeks} weeks`),C(!posted(`proj-${season}-${wk}`),'not posted this week yet')];
  const html=page(`<div class="ey">Week ${wk} · ${f} projections</div><h1>Where we disagree<br><span>with Sleeper.</span></h1>
  ${both?`<div class="box" style="top:390px;padding:20px 36px"><div class="hd2 g">Hashmark higher</div>${up.map(row).join('')}</div>
  <div class="box" style="top:780px;padding:20px 36px"><div class="hd2 r">Hashmark lower</div>${dn.map(row).join('')}</div>`:`<div class="box" style="top:390px;padding:20px 36px"><div class="hd2 ${up.length?'g':'r'}">Hashmark ${up.length?'higher':'lower'} than Sleeper</div>${(up.length?up:dn).map(row).join('')}</div>`}
  <div class="foot">Hashmark projects the most likely score, so it usually sits a little below Sleeper; these are the biggest gaps beyond that. ${pj.n_weeks?`Closer to real scores than Sleeper in ${pj.weeks_beat} of ${pj.n_weeks} weeks this season.`:''}</div>`,ROWCSS);
  const line=x=>`${x.name} (${x.pos}, ${x.team}): ${x.hm.toFixed(1)} vs Sleeper ${x.sl.toFixed(1)}`;
  const prow=(x,hi)=>({l:x.pos,n:x.name,m:`${x.team} ${vsat(x)} · Sleeper ${x.sl.toFixed(1)}`,v:x.hm.toFixed(1),u:'our projection',hi});
  const reelList={ey:`Week ${wk} · ${f} projections`,hook:up.length?`We’re higher on <span>${esc(up[0].name)}</span> than Sleeper is.`:`We’re lower on <span>${esc(dn[0].name)}</span> than Sleeper is.`,
    sub:pj.n_weeks?`Closer to real scores than Sleeper in ${pj.weeks_beat} of ${pj.n_weeks} weeks this season.`:'The biggest gaps between our projections and Sleeper’s.',
    pages:[up.length?{h:'Hashmark higher',rows:up.map(x=>prow(x,true))}:null,dn.length?{h:'Hashmark lower',rows:dn.map(x=>prow(x,false))}:null].filter(Boolean),
    save:'📌 <span>Save this</span> for Sunday.',share:'Send it to the friend about to start the wrong guy.',endcta:'Your lineup, projected the same way.'};
  const all=[...up,...dn],top=all.slice().sort((a,b)=>Math.abs(b.d)-Math.abs(a.d))[0];const srow=x=>({n:x.name,m:`${x.pos} · ${x.team} ${vsat(x)}`,a:x.hm.toFixed(1),b:x.sl.toFixed(1)});
  const series={id:'call',footL:`Week ${wk} · ${f}`,cover:{lead:`We’re ${top.d>0?'higher':'lower'} than Sleeper on`,name:top.name,ours:top.hm.toFixed(1),theirs:top.sl.toFixed(1),sub:`${top.team} ${vsat(top)} · ${all.length-1} more calls inside`},
    slides:[up.length?{type:'list',h:'Higher than Sleeper',colA:'OURS',colB:'SLEEPER',rows:up.map(srow)}:null,dn.length?{type:'list',h:'Lower than Sleeper',colA:'OURS',colB:'SLEEPER',rows:dn.map(srow)}:null,
      {type:'text',h:'Why we differ',text:`Hashmark projects each player’s most likely score, so it usually sits a little below Sleeper. These are the biggest gaps beyond that usual difference.${pj.n_weeks?` This season we’ve been closer to real scores than Sleeper in ${pj.weeks_beat} of ${pj.n_weeks} weeks.`:''}`}].filter(Boolean)};
  return {key:`proj-${season}-${wk}`,checks,title:`Week ${wk}: where Hashmark disagrees with Sleeper`,html:[html],reelList,series,caption:`Week ${wk}: where Hashmark's projections disagree with Sleeper's (${f} points).${up.length?`\n\nHashmark higher:\n${up.map(line).join('\n')}`:''}${dn.length?`\n\nHashmark lower:\n${dn.map(line).join('\n')}`:''}\n\nHashmark projects each player's most likely score, so it usually sits a little below Sleeper's numbers; these are the biggest gaps beyond that usual difference. ${pj.n_weeks?`This season Hashmark's projections have been closer to real scores than Sleeper's in ${pj.weeks_beat} of ${pj.n_weeks} weeks, graded every week in the app's report card. `:''}Free for your Sleeper leagues. Link in bio.\n\n${TAGS}`};}

async function edges(){const d=AD();if(!d||!d.edges)return null;const {wk,season}=await curWeek();const E=d.edges.slice(0,7);
  const row=x=>`<div class="rw"><div><b>${esc(x.name)}</b><small>${x.pos} · ${esc(x.team)} ${vsat(x)}${x.why[0]?` · ${esc(x.why[0].replace(/\s*\(#\d+\)/,''))}`:''}</small></div><div class="n"><em>${x.score}</em><span>edge</span></div></div>`;
  const checks=[C(d.week===wk&&d.slate,`app week ${d.week}, slate current ${d.slate}`),C(ageH(d.built)<3,'app numbers pulled within 3 h'),C(E.length>=6,`${E.length} players`),
    C(E.every(x=>x.score>=1&&x.score<=99),'every edge score 1-99'),C(E.every((x,i)=>!i||E[i-1].score>=x.score),'sorted high to low'),C(!posted(`edges-${season}-${wk}`),'not posted this week yet')];
  const html=page(`<div class="ey">Week ${wk} · best edges</div><h1>Set to beat<br><span>their average.</span></h1>
  <div class="box" style="top:390px;padding:16px 36px">${E.map(row).join('')}</div>
  <div class="foot">Edge 1–99: Hashmark’s projection this week against his season average. 50 is his usual week, 60 about 10% more.</div>`,ROWCSS+`.rw{height:84px}.rw small{display:block;max-width:760px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`);
  const reelList={ey:`Week ${wk} · best edges`,hook:`Biggest edge of Week ${wk}: <span>${esc(E[0].name)}</span>`,sub:'Hashmark’s projection vs his usual, 1–99. 50 = his usual week.',
    pages:[{rows:E.map((x,i)=>({l:x.pos,n:x.name,m:`${x.team} ${vsat(x)}${x.why[0]?` · ${x.why[0].replace(/\s*\(#\d+\)/,'')}`:''}`,v:String(x.score),u:'edge',hi:i===0}))}],
    save:'📌 <span>Save this</span> for Sunday.',share:'Send it to your league chat before kickoff.',endcta:'Every player in your lineup, scored.'};
  return {key:`edges-${season}-${wk}`,names:E.map(x=>x.name),checks,title:`Week ${wk} best edges`,html:[html],reelList,caption:`Week ${wk}'s best edges, scored 1 to 99 (50 = his usual week).\n\n${E.map(x=>`${x.name} (${x.pos}, ${x.team} ${x.home===false?'at':'vs'} ${x.opp}): ${x.score}${x.why[0]?`, ${x.why[0]}`:''}`).join('\n')}\n\nThe Edge score is Hashmark's projection for this week against the player's season average. Tested on 2021-26: the top 10 each week beat their average 65% of the time. Check yours in the app. Link in bio.\n\n${TAGS}`};}

async function breakout(){const d=AD();if(!d||!d.brk)return null;const R=await data('report.json'),sg=(R.signals||{}).breakout_next||{},nw=sg.new||{};const {wk,season}=await curWeek();const st=d.status||{},BAD=/^(IR|PUP|Sus|NA|Inactive)/i/* same as verify.js season rule: a short-term Out tag doesn't change next season's odds */;/* players on IR/out are left off (availability rule; owner 2026-12-09) */const B=d.brk.filter(x=>!BAD.test((st[x.id]||[])[0]||x.inj||'')).slice(0,7);
  const row=x=>`<div class="rw"><div><b>${esc(x.name)}</b><small>${x.pos} · ${esc(x.team||'FA')}${x.age?` · age ${Math.round(x.age)}`:''}${x.ppg!=null?` · ${x.ppg} PPR/g`:''}</small></div><div class="n"><em>${pc(x.brk)}</em><span>breakout odds</span></div></div>`;
  const checks=[C(ageH(d.built)<3,'app numbers pulled within 3 h'),C(B.length>=5,`${B.length} players`),C(B.every(x=>x.brk>0&&x.brk<=.6),'odds between 0 and 60%'),
    C(nw.calls30_hit&&sg.base_rate,`tested: 30%+ calls hit ${pc(nw.calls30_hit||0)}, base rate ${pc(sg.base_rate||0)}`),C(!posted(`brk-${season}-${wk}`),'not posted this week yet')];
  const html=page(`<div class="ey">Breakout watch · week ${wk}</div><h1>Next year’s breakouts,<br><span>before the price moves.</span></h1>
  <div class="box" style="top:390px;padding:16px 36px">${B.map(row).join('')}</div>
  <div class="foot">Breakout = a top-24 RB/WR or top-12 QB/TE season next year. ${nw.calls30_hit?`Tested on 2022–24: players given 30%+ broke out ${pc(nw.calls30_hit)} of the time; the average player ${pc(sg.base_rate)}.`:''}</div>`,ROWCSS+`.rw{height:84px}`);
  const reelList={ey:'Breakout watch · next season',hook:`<span>${pc(B[0].brk)}</span> chance ${esc(B[0].name)} breaks out next year.`,
    sub:nw.calls30_hit?`On seasons our model never saw, players we gave 30%+ broke out ${pc(nw.calls30_hit)} of the time. Everyone else: ${pc(sg.base_rate)}.`:'Top-24 RB/WR or top-12 QB/TE next season.',
    pages:[{rows:B.slice(0,6).map((x,i)=>({l:x.pos,n:x.name,m:`${x.team||'FA'}${x.age?` · age ${Math.round(x.age)}`:''}${x.ppg!=null?` · ${x.ppg} PPR/g`:''}`,v:pc(x.brk),u:'breakout odds',hi:i===0}))}],
    save:'📌 <span>Save this</span> before your league catches on.',share:'Send it to your dynasty league. Or keep it to yourself.',endcta:'Breakout odds for every player you own.'};
  const b0=B[0],series={id:'breakout',footL:nw.calls30_hit?`Tested 2022–24 · 30%+ calls hit ${pc(nw.calls30_hit)}`:'Next season',cover:{lead:'Next year’s breakout, before the price moves',name:b0.name,sub:`${b0.pos} · ${b0.team||'FA'}${b0.age?` · age ${Math.round(b0.age)}`:''}`,p:b0.brk,lab:`chance of a top-${['QB','TE'].includes(b0.pos)?12:24}<br>${b0.pos} season next year`},
    slides:[{type:'list',h:'More breakout odds',sub:'Top-24 RB/WR or top-12 QB/TE next season',rows:B.slice(1,8).map(x=>({n:x.name,m:`${x.pos} · ${x.team||'FA'}${x.age?` · age ${Math.round(x.age)}`:''}${x.ppg!=null?` · ${x.ppg} PPR/g`:''}`,a:pc(x.brk)}))},
      ...(nw.calls30_hit?[{type:'text',h:'Does it work?',text:`On seasons the model never saw (2022–24), players it gave 30% or more broke out ${pc(nw.calls30_hit)} of the time. Everyone else: ${pc(sg.base_rate)}.`}]:[])]};
  return {key:`brk-${season}-${wk}`,checks,title:`Breakout watch, week ${wk}`,html:[html],reelList,series,caption:`Breakout watch: the players most likely to finish as a top-24 RB/WR or top-12 QB/TE next season, who haven't done it yet.\n\n${B.map(x=>`${x.name} (${x.pos}, ${x.team||'FA'}): ${pc(x.brk)}`).join('\n')}\n\n${nw.calls30_hit?`Tested on seasons the model never saw (2022-24), players it gave 30%+ broke out ${pc(nw.calls30_hit)} of the time, against ${pc(sg.base_rate)} for everyone else. `:''}Dynasty managers: stash them before the price moves. Link in bio.\n\n${TAGS}`};}

async function matchups(){const d=AD();if(!d||!d.dvp)return null;const {wk,season}=await curWeek();const POS=['QB','RB','WR','TE'];const rows=[];const checks=[C(d.week===wk&&d.slate,`app week ${d.week}, slate current ${d.slate}`),C(ageH(d.built)<3,'app numbers pulled within 3 h')];
  for(const ps of POS){const L=d.dvp.filter(x=>x.pos===ps&&!x.final);const avg=L.reduce((s,x)=>s+x.allowed,0)/Math.max(1,L.length);const top=L.sort((a,b)=>b.allowed-a.allowed).slice(0,2);
    checks.push(C(L.length>=8&&top.length===2&&top.every(x=>x.allowed>avg),`${ps}: ${L.length} defenses, top ${top.map(x=>x.def+' '+x.allowed).join(', ')} vs avg ${avg.toFixed(1)}`));
    for(const x of top)rows.push({...x,avgp:avg});}
  checks.push(C(!posted(`dvp-${season}-${wk}`),'not posted this week yet'));
  const row=x=>`<div class="rw"><div><b>${x.pos}s vs ${esc(x.def)}</b><small>${esc(x.off)} ${x.home?'hosts':'visits'} ${esc(x.def)} · league avg ${x.avgp.toFixed(1)}</small></div><div class="n"><em>${x.allowed.toFixed(1)}</em><span>allowed a game</span></div></div>`;
  const html=page(`<div class="ey">Week ${wk} · defenses to attack</div><h1>The softest spots<br><span>on this week’s slate.</span></h1>
  <div class="box" style="top:390px;padding:16px 36px">${rows.map(row).join('')}</div>
  <div class="foot">Fantasy points each defense allows per game to the position this season. Start the players facing them with confidence.</div>`,ROWCSS+`.rw{height:86px}`);
  const reelList={ey:`Week ${wk} · defenses to attack`,hook:`${rows[0].pos}s vs <span>${esc(rows[0].def)}</span> are eating this week.`,sub:'Fantasy points each defense gives up per game to the position this season.',
    pages:[{rows:rows.map(x=>({l:x.pos,n:`vs ${x.def}`,m:`${x.off} ${x.home?'hosts':'visits'} them · league avg ${x.avgp.toFixed(1)}`,v:x.allowed.toFixed(1),u:'allowed a game',hi:x.allowed-x.avgp>=4}))}],
    save:'📌 <span>Save this</span> for Sunday.',share:'Send it to whoever you play this week. Or don’t.',endcta:'Your matchups, scored 1–99.'};
  return {key:`dvp-${season}-${wk}`,checks,title:`Week ${wk} defenses to attack`,html:[html],reelList,caption:`Week ${wk}: the defenses giving up the most to each position.\n\n${rows.map(x=>`${x.pos}s vs ${x.def}: ${x.allowed.toFixed(1)} a game (avg ${x.avgp.toFixed(1)}), ${x.off} ${x.home?'hosts':'visits'} them`).join('\n')}\n\nHashmark turns these into a 1-99 edge for every player in your lineup. Link in bio.\n\n${TAGS}`};}

// Streamers of the week: carousel (cover + one slide per position). Roster % = sampled Sleeper redraft leagues.
// Fantasy playoff schedules (owner 2026-12-06): players whose teams have the best / toughest scoring environment in the
// remaining playoff weeks. Factor = teams.json env (1 + beta x (implied points / team's normal - 1), beta fitted per
// position), averaged over the remaining fplay weeks; players from the live app's rest-of-season points per game.
async function playoffs(){const d=AD();if(!d||!d.ros)return null;const T=await data('teams.json');const FW=T.fplay_weeks||[];const {wk,season}=await curWeek();
  if(!wk||!FW.length||wk>Math.max(...FW))return null;const left=FW.filter(w=>w>=wk);const MIN={QB:14,RB:9,WR:9,TE:7},POS=['QB','RB','WR','TE'];
  const sch=t=>{const tm=T.teams[t];if(!tm)return null;const fp=(tm.fplay||[]).filter(x=>left.includes(x.wk));const byes=left.filter(w=>!fp.some(x=>x.wk===w));return {fp,byes};};
  const fac=(t,pos)=>{const e=((T.teams[t]||{}).env||{})[pos]||[];const v=left.map(w=>(e.find(x=>x.wk===w)||{}).f).filter(x=>typeof x==='number');return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;};
  const opp=t=>sch(t).fp.map(x=>(x.home?'vs ':'@')+x.o).join(', ');const pct=f=>{const v=Math.round((f-1)*100);return v===0?'0%':`${v>0?'+':'−'}${Math.abs(v)}%`;};
  const L={};for(const p of POS){const xs=d.ros.filter(x=>x.pos===p&&x.ros>=MIN[p]&&!/^(IR|Out|PUP|Sus)/i.test(x.inj||'')).map(x=>({...x,f:fac(x.team,p),s:sch(x.team)})).filter(x=>x.f!=null&&x.s).sort((a,b)=>b.ros-a.ros).filter((x,i,a)=>(p==='RB'||p==='WR')||a.findIndex(y=>y.team===x.team)===i);
    L[p]={best:xs.filter(x=>!x.s.byes.length).sort((a,b)=>b.f-a.f).slice(0,5),worst:xs.filter(x=>!x.s.byes.length).sort((a,b)=>a.f-b.f).slice(0,3),bye:xs.filter(x=>x.s.byes.length),n:xs.length};}
  const wl=left.length>1?`weeks ${left[0]}–${left[left.length-1]}`:`week ${left[0]}`;const lbl={QB:'Quarterbacks',RB:'Running backs',WR:'Wide receivers',TE:'Tight ends'};
  const R=(x)=>`<div class="rw"><div><b>${esc(x.name)}</b><small>${x.pos} · ${esc(x.team)} · ${esc(opp(x.team))}</small></div><div class="n"><em>${pct(x.f)}</em><span>${x.ros.toFixed(1)} pts/g</span></div></div>`;
  const CSS=ROWCSS+`.rw{height:80px}.rw small{display:block;max-width:640px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hd2{font-size:22px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;padding:14px 0 4px}.hd2.g{color:#FF7A2E}.hd2.r{color:#8E8E93}`;
  const slides=POS.filter(p=>L[p].best.length>=3).map(p=>page(`<div class="ey">Fantasy playoffs · ${wl}</div><h1>${lbl[p]}:<br><span>who gets the easy road.</span></h1>
    <div class="box" style="top:390px;padding:10px 36px"><div class="hd2 g">Best schedules</div>${L[p].best.map(R).join('')}<div class="hd2 r" style="margin-top:10px">Toughest</div>${L[p].worst.map(R).join('')}</div>
    <div class="foot">% = how much better or worse his team’s expected scoring is in those games than its normal, weighted by how much that moves a ${p}.${Math.max(...[...L[p].best,...L[p].worst].map(x=>Math.abs(x.f-1)))<.04?` Schedules move ${p}s less than other positions, so the gaps here are small.`:''} Points per game: Hashmark rest of season, half-PPR.</div>`,CSS));
  const top=POS.filter(p=>L[p].best.length>=3).map(p=>L[p].best[0]);
  const cover=page(`<div class="ey">Week ${wk} · fantasy playoffs</div><h1>Playoff schedules:<br><span>${wl}.</span></h1>
    <div class="box" style="top:420px;padding:10px 36px">${top.map(R).join('')}</div>
    <div class="foot">The best playoff schedule at each position among fantasy starters. Swipe for the top 5 and the toughest 3. Lines where posted, Hashmark team ratings otherwise.</div>`,CSS);
  const key=`playoffs-${season}-${wk}`;const byeAll=POS.flatMap(p=>L[p].bye);
  const checks=[C(ageH(T.built)<24,`teams file ${ageH(T.built).toFixed(0)} h old`),C(ageH(d.built)<3,'app numbers pulled within 3 h'),C(d.week===wk,`app week ${d.week}, schedule week ${wk}`),
    C(slides.length>=3,`${slides.length} position slides`),...POS.flatMap(p=>[...L[p].best,...L[p].worst]).map(x=>C(x.f>.6&&x.f<1.4&&x.s.fp.length===left.length&&T.teams[x.team],`${x.name} (${x.team}): ${pct(x.f)} over ${x.s.fp.length} games`)),
    C(Object.keys(T.teams).length===32&&Object.values(T.teams).every(t=>t.env&&t.env.QB),'32 teams with schedule factors'),C(!posted(key),'not posted this week yet')];
  const pOrd=['RB','WR','QB','TE'].filter(p=>L[p].best.length>=3).slice(0,3),bestAll=pOrd.map(p=>L[p].best[0]).sort((a,b)=>b.f-a.f)[0];
  const reelList=bestAll?{ey:`Fantasy playoffs · ${wl}`,hook:`Easiest playoff road: <span>${esc(bestAll.name)}</span>`,sub:'How much better (or worse) each team is expected to score than usual in those games.',
    pages:pOrd.map(p=>({h:`${lbl[p]}: best schedules`,rows:L[p].best.slice(0,4).map((x,i)=>({l:p,n:x.name,m:`${x.team} · ${opp(x.team)}`,v:pct(x.f),u:`${x.ros.toFixed(1)} pts/g`,hi:i===0}))})),
    save:'📌 <span>Save this</span> for the playoffs.',share:'Send it to everyone still alive in your league.',endcta:'Your roster’s playoff schedule.'}:null;
  return {key,checks,title:`Fantasy playoff schedules, ${wl}`,html:[cover,...slides],reelList,
    caption:`Fantasy playoff schedules, ${wl}.\n\n${POS.map(p=>`${lbl[p]}: ${L[p].best.slice(0,3).map(x=>`${x.name} ${pct(x.f)}`).join(', ')}. Toughest: ${L[p].worst.map(x=>x.name).join(', ')}.`).join('\n')}${byeAll.length?`\n\nBye during the playoffs: ${byeAll.map(x=>x.name).join(', ')}.`:''}\n\nThe % is how much better or worse each player's team is expected to score in those games than it normally does, weighted by how much team scoring moves each position (measured on 2021–25 games). Betting lines where posted, Hashmark's team ratings otherwise. Updated every Monday through the playoffs. Your own roster's playoff schedule: link in bio.\n\n${TAGS} #fantasyplayoffs`};}
// Final injury report (owner 2026-12-06: Friday night / Saturday morning, after the last practices). Sunday games only.
// Game status from Sleeper fetched this minute (appdata IG_FRESH); final practice status from the official NFL report
// (nflverse injuries file, fetched now) once it covers most Sunday teams, else Sleeper's practice field (Saturday try).
// Play odds = share of QB/RB/WR/TE with that tag + practice who played 2021-26 (injury reports x snap counts, counted
// 2026-12-06): Q full 69.7% (478), Q limited 64.0% (1,493), Q no practice 43.3% (381), Q any 61.9% (2,391), Doubtful 1/286.
const PLAYR={FP:[.697,478],LP:[.640,1493],DNP:[.433,381],Q:[.619,2391]};
async function injuries(){const d=AD();if(!d||!d.status||!d.projAll)return null;const {wk,season}=await curWeek();if(!wk)return null;
  const et=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'2-digit',hourCycle:'h23'}).formatToParts(new Date());const WD=et.find(x=>x.type==='weekday').value,HR=+et.find(x=>x.type==='hour').value;
  const lastTry=process.env.IG_TEST==='1'||WD==='Sat'&&HR>=9;
  const SC=JSON.parse(fs.readFileSync(path.join(ROOT,'data','sched.json'),'utf8'));const sun=SC.games.filter(g=>g.wk===wk&&g.when.startsWith('Sun')&&!g.final);if(!sun.length)return null;
  const teams=new Set(sun.flatMap(g=>[g.a,g.h]));let RO={pct:{}};try{RO=JSON.parse(fs.readFileSync(path.join(ROOT,'data','rostered.json'),'utf8'));}catch(e){}
  let rows=[];try{const r=await fetch(`https://github.com/nflverse/nflverse-data/releases/download/injuries/injuries_${season}.csv`,{signal:AbortSignal.timeout(60000)});if(r.ok){const L=(await r.text()).trim().split(/\r?\n/);const H=L.shift().split(',');
    const cells=l=>{const o=[];let c='',q=false;for(const ch of l){if(ch==='"')q=!q;else if(ch===','&&!q){o.push(c);c='';}else c+=ch;}o.push(c);return o;};
    rows=L.map(l=>Object.fromEntries(cells(l).map((v,i)=>[H[i],v]))).filter(x=>+x.week===wk&&teams.has(x.team)&&x.report_status);}}catch(e){console.log('nflverse injuries unavailable',e.message);}
  const covered=new Set(rows.map(x=>x.team)).size,official=covered>=Math.min(20,teams.size*.8);
  if(!official&&!lastTry){console.log(`official report covers ${covered} of ${teams.size} Sunday teams: waiting`);return null;}
  const nk=s=>String(s||'').toLowerCase().replace(/[^a-z]/g,'').replace(/(jr|sr|ii|iii|iv)$/,'');
  const off={};for(const x of rows)off[nk(x.full_name)+'|'+x.team]=x;
  const P=Object.fromEntries(d.projAll.map(x=>[x.id,x]));const prc=s=>/full/i.test(s||'')?'FP':/limit/i.test(s||'')?'LP':/did not|dnp/i.test(s||'')?'DNP':null;
  const PRN={FP:'full practice',LP:'limited practice',DNP:'no practice'};let disagree=0;
  const L=[];for(const [id,s] of Object.entries(d.status)){if(!teams.has(s[1]))continue;const st=s[0]||'';if(!/^(Questionable|Doubtful|Out)/i.test(st))continue;
    const rp=RO.pct[id]||0,pj=P[id]?P[id].sl:0;if(!(rp>=.3||pj>=6))continue;const o=off[nk(s[4])+'|'+s[1]];
    if(official&&o&&o.report_status.split(' ')[0]!==st.split(' ')[0]){disagree++;continue;}
    L.push({id,name:s[4],team:s[1],pos:s[2],st:st.split(' ')[0],inj:(o&&o.report_primary_injury)||s[6]||'',pr:o?prc(o.practice_status):prc(s[5]),rp,pj,hm:P[id]?P[id].hm:0,imp:Math.max(rp,pj/20)});}
  L.sort((a,b)=>b.imp-a.imp);const Q=L.filter(x=>x.st==='Questionable'),D=L.filter(x=>x.st!=='Questionable');
  const next=x=>x.pos==='WR'?null:Object.entries(d.status).filter(([id,s])=>id!==x.id&&s[1]===x.team&&s[2]===x.pos&&s[3]&&!/^(Out|IR|Doubtful|PUP|Sus)/i.test(s[0]||'')).sort((a,b)=>a[1][3]-b[1][3])[0];
  const odds=x=>PLAYR[x.pr||'Q'];const pc=v=>`${Math.round(v*100)}%`;
  const R=(name,sub,num,lab)=>`<div class="rw"><div><b>${esc(name)}</b><small>${sub}</small></div><div class="n"><em>${num}</em><span>${lab}</span></div></div>`;
  const CSS=ROWCSS+`.rw{height:80px}.rw small{display:block;max-width:640px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`;
  const qs=Q.slice(0,9),ds=D.slice(0,9);const ey=`Week ${wk} · final injury report`;const slides=[];
  if(qs.length)slides.push(page(`<div class="ey">${ey}</div><h1>Questionable:<br><span>how often they play.</span></h1>
    <div class="box" style="top:390px;padding:10px 36px">${qs.map(x=>R(x.name,`${x.pos} · ${esc(x.team)}${x.inj?' · '+esc(x.inj):''} · ${x.pr?PRN[x.pr]:'practice not listed'}`,pc(odds(x)[0]),'played*')).join('')}</div>
    <div class="foot">*Share of questionable players with the same final practice who played, 2021–26 (official injury reports + snap counts). Full practice 70%, limited 64%, none 43%.</div>`,CSS));
  if(ds.length)slides.push(page(`<div class="ey">${ey}</div><h1>Doubtful or out:<br><span>plan around them.</span></h1>
    <div class="box" style="top:390px;padding:10px 36px">${ds.map(x=>{const n=next(x);return R(x.name,`${x.pos} · ${esc(x.team)}${x.inj?' · '+esc(x.inj):''}${n?' · next up '+esc(n[1][4]):''}`,x.st==='Doubtful'?'DOUBT':'OUT',x.st==='Doubtful'?'1 of 286 played':'');}).join('')}</div>
    <div class="foot">Doubtful means out: since 2021, 1 of 286 QBs, RBs, WRs and TEs listed doubtful on the final report played. Next up (QB/RB/TE) = Sleeper’s depth chart.</div>`,CSS));
  const bars=[['Questionable, full practice',.697,'478 players'],['Questionable, limited practice',.640,'1,493'],['Questionable, no practice',.433,'381'],['Doubtful',.003,'286']];
  slides.push(page(`<div class="ey">${ey}</div><h1>What the tags<br><span>really mean.</span></h1><div class="box" style="top:420px;padding:10px 40px">${bars.map(b=>`<div class="br"><div class="bl"><b>${b[0]}</b><small>${b[2]}</small></div><div class="bt"><i style="width:${Math.max(1.5,b[1]*100)}%"></i></div><em>${b[1]<.01?(b[1]*100).toFixed(1):Math.round(b[1]*100)}%</em></div>`).join('')}</div>
    <div class="foot">Who actually played, 2021–26: every QB, RB, WR and TE on the final official injury report, matched to snap counts.</div>`,CSS+`.br{display:grid;grid-template-columns:1fr 330px 120px;align-items:center;gap:22px;padding:22px 0;border-bottom:1px solid #232429}.br:last-child{border:0}.bl b{display:block;font-size:27px;font-weight:750}.bl small{font-size:20px;color:#8E8E93;font-weight:600}.bt{position:relative;height:22px;background:#1C1D21;border-radius:11px;overflow:hidden}.bt i{position:absolute;top:0;bottom:0;left:0;border-radius:11px;background:linear-gradient(90deg,#E85A0C,#FF7A2E)}em{font-style:normal;font-size:34px;font-weight:800;text-align:right;color:#FF7A2E}`));
  const cover=page(`<div class="ey">${ey}</div><h1>Who’s really<br><span>playing Sunday?</span></h1>
    <div class="box" style="top:420px;padding:10px 36px">${R('Questionable',`fantasy-relevant players · most play`,Q.length,'players')}${R('Doubtful or out',`plan as if they sit`,D.length,'players')}${Q[0]?R(Q[0].name,`${Q[0].pos} · ${esc(Q[0].team)} · ${Q[0].pr?PRN[Q[0].pr]:'questionable'}`,pc(odds(Q[0])[0]),'usually play'):''}</div>
    <div class="foot">Final practices are done. Sunday games only (Monday-night teams report Saturday). Status from Sleeper; practice from the official NFL report. Swipe →</div>`,CSS);
  const key=`injuries-${season}-${wk}`;
  const series={id:'playing',footL:`Week ${wk} · Sunday games`,cover:{h:'Sunday’s final injury report',q:Q.length,d:D.length,top:Q[0]?{name:Q[0].name,sub:`Questionable · ${Q[0].pr?PRN[Q[0].pr]:'practice not listed'}`,pct:pc(odds(Q[0])[0])}:null},
    slides:[qs.length?{type:'list',h:'Questionable',sub:'How often players like him play',colA:'PLAY',rows:qs.slice(0,8).map(x=>({n:x.name,m:`${x.pos} · ${x.team}${x.inj?' · '+x.inj:''} · ${x.pr?PRN[x.pr]:'practice not listed'}`,a:pc(odds(x)[0])}))}:null,
      ds.length?{type:'list',h:'Doubtful or out',sub:'Doubtful means out: 1 of 286 played since 2021',rows:ds.slice(0,8).map(x=>{const n=next(x);return {n:x.name,m:`${x.pos} · ${x.team}${x.inj?' · '+x.inj:''}${n?' · next up '+n[1][4]:''}`,a:x.st==='Doubtful'?'DOUBT':'OUT'};})}:null,
      {type:'list',h:'What the tags mean',sub:'Who actually played, 2021–26',rows:bars.map(b=>({n:b[0],m:b[2].replace(/ players$/,'')+' players',a:(b[1]<.01?(b[1]*100).toFixed(1):Math.round(b[1]*100))+'%'}))}].filter(Boolean)};
  const checks=[C(ageH(d.built)<3,'app numbers pulled within 3 h'),C(!!d.fresh,'Sleeper player list fetched fresh for this run'),C(official||lastTry,official?`official report covers ${covered} of ${teams.size} Sunday teams`:`official report covers only ${covered} of ${teams.size} teams: practice from Sleeper`),
    C(disagree<=3,`${disagree} players where Sleeper and the official report disagree (left out)`),C(L.length>=4,`${Q.length} questionable, ${D.length} doubtful/out fantasy-relevant players`),
    ...L.slice(0,18).map(x=>C(teams.has(x.team)&&/^(Questionable|Doubtful|Out)$/.test(x.st),`${x.name}: ${x.st}${x.pr?', '+x.pr:''}, plays Sunday`)),C(!posted(key),'not posted this week yet')];
  return {key,checks,title:`Week ${wk} final injury report`,html:[cover,...slides],series,
    caption:`Week ${wk} final injury report: who's really playing Sunday?\n\nQuestionable (share of players with the same final practice who played since 2021):\n${Q.slice(0,12).map(x=>`${x.name} (${x.pos}, ${x.team}${x.inj?', '+x.inj:''}): ${x.pr?PRN[x.pr]:'practice not listed'}, ${pc(odds(x)[0])}`).join('\n')||'none'}\n\nDoubtful or out:\n${D.slice(0,12).map(x=>{const n=next(x);return `${x.name} (${x.pos}, ${x.team}) ${x.st.toLowerCase()}${n?`: next up ${n[1][4]}`:''}`;}).join('\n')||'none'}\n\nDoubtful means out: 1 of 286 doubtful QBs, RBs, WRs and TEs has played since 2021. Questionable players play 62% of the time: 70% after a full practice, 64% limited, 43% after missing practice.\n\nSunday games only. Late scratches go up in our story about 90 minutes before kickoff. Link in bio.\n\n${TAGS} #fantasyinjuries`};}
// Weekly lineups (scripts/ig/lineup.js has the rules). Thursday: Hashmark's best + waiver-wire lineups; the lineup Sleeper's
// projections would pick is stored (not posted) for Tuesday's head to head.
const LU=require('./lineup.js');
function luPool(d,RO){const P=[];for(const x of d.projAll||[]){if(x.out)continue;const s=(d.status||{})[x.id]||[];P.push({id:x.id,name:x.name,pos:x.pos,team:x.team,opp:x.opp,home:x.home,hm:x.hm,sl:x.sl,lo:x.lo,hi:x.hi,pct:RO.pct[x.id]||0,inj:s[0]||null,prac:s[5]||null});}
  for(const x of d.kd||[])P.push({...x});return P;}
async function lineups(){const d=AD();if(!d||!d.projAll||!d.status||!d.kd)return null;const {wk,season}=await curWeek();if(!wk||d.week!==wk)return null;
  const SC=JSON.parse(fs.readFileSync(path.join(ROOT,'data','sched.json'),'utf8'));const G=SC.games.filter(g=>g.wk===wk);const now=Date.now();
  const kick=g=>{const t=new Date(`${g.day}T${g.time}:00-05:00`).getTime();return t;};const open=new Set(G.filter(g=>!g.final&&kick(g)-36e5>now).flatMap(g=>[g.a,g.h]));
  let RO={pct:{}};try{RO=JSON.parse(fs.readFileSync(path.join(ROOT,'data','rostered.json'),'utf8'));}catch(e){}
  const pool=luPool(d,RO).filter(x=>open.has(x.team));const best=LU.pick(pool,'hm'),wv=LU.pick(pool,'hm',{cut:.39,cutKD:.49});
  const slb=LU.pick(pool,'sl'),slw=LU.pick(pool,'sl',{cut:.39,cutKD:.49});
  const gm=x=>{const g=G.find(g=>g.a===x.team||g.h===x.team);return g?`${g.a===x.team?'@':'vs'} ${g.a===x.team?g.h:g.a}`:'';};
  const R=(x,w)=>x.missing?`<div class="rw"><div class="sl">${x.slot==='DEF'?'D/ST':x.slot}</div><div class="nm"><b style="color:#8E8E93">No one eligible</b><small>every option is out or already playing</small></div></div>`:`<div class="rw"><div class="sl">${x.slot==='DEF'?'D/ST':x.slot}</div><div class="nm"><b>${esc(x.name.replace(/ D\/ST$/,''))}</b><small>${x.pos==='DEF'?'D/ST':x.pos} · ${esc(x.team)} ${gm(x)}${w?` · ${Math.round(x.pct*100)}% rostered`:''}${x.pl.q?` · <i>Q, ${Math.round(x.pl.rate*100)}% play</i>`:''}</small></div><div class="n"><em>${x.hm.toFixed(1)}</em></div></div>`;
  const CSS=ROWCSS+`.rw{height:84px;gap:18px;justify-content:flex-start}.rw .nm{flex:1;min-width:0}.rw .nm small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rw small i{font-style:normal;color:#FF7A2E}
   .rw .sl{flex:0 0 92px;height:44px;border-radius:22px;background:#1C1D21;border:1px solid #2C2D33;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:800;color:#C7C7CC;letter-spacing:.04em}.rw .n{margin-left:auto}`;
  const tb=LU.total(best,'hm'),tw=LU.total(wv,'hm');
  const s1=page(`<div class="ey">Week ${wk} · projected ${tb} pts</div><h1>Hashmark’s<br><span>best lineup.</span></h1><div class="box" style="top:390px;padding:10px 36px">${best.map(x=>R(x)).join('')}</div>
    <div class="foot">Highest Hashmark projection at every spot (half-PPR). Doubtful and out never start; questionable only after practising. K and D/ST use Sleeper’s projections. Graded Tuesday. Swipe →</div>`,CSS);
  const s2=page(`<div class="ey">Week ${wk} · projected ${tw} pts</div><h1>The waiver-wire<br><span>lineup.</span></h1><div class="box" style="top:390px;padding:10px 36px">${wv.map(x=>R(x,true)).join('')}</div>
    <div class="foot">Only players on fewer than 40% of rosters (K and D/ST under 50%) across 500 Sleeper redraft leagues. Most are free agents in your league right now.</div>`,CSS);
  const s3=page(`<div class="ey">Week ${wk} · how we grade it</div><h1>Every pick,<br><span>graded Tuesday.</span></h1><div class="box" style="top:420px;padding:24px 40px">
    ${[['1','The real best lineup','built from actual scores once Monday night ends'],['2','What ours scored','every pick marked hit or miss'],['3','Hashmark vs Sleeper','the lineup Sleeper’s own projections would have picked, scored the same way'],['4','A running record','all season, good weeks and bad']].map(r=>`<div class="tk"><i>${r[0]}</i><div><b>${r[1]}</b><small>${r[2]}</small></div></div>`).join('')}</div>
    <div class="foot">Late changes: if a pick is ruled out on Friday’s injury report, our Saturday story names the swap.</div>`,CSS+`.tk{display:flex;gap:22px;padding:22px 0;border-bottom:1px solid #232429;align-items:center}.tk:last-child{border:0}.tk i{font-style:normal;flex:0 0 56px;height:56px;border-radius:28px;background:#2A1608;color:#FF7A2E;font-weight:800;font-size:26px;display:flex;align-items:center;justify-content:center}.tk b{display:block;font-size:31px;font-weight:800}.tk small{font-size:23px;color:#8E8E93;font-weight:600}`);
  const key=`lineup-${season}-${wk}`;const ids=L=>L.map(x=>x.missing?null:x.id);const proj={};for(const L of [best,wv,slb,slw])for(const x of L)if(!x.missing)proj[x.id]=[x.hm,x.sl,x.name,x.pos,x.team];
  const checks=[C(ageH(d.built)<2,'app numbers pulled within 2 h'),C(!!d.fresh,'Sleeper player list fetched fresh'),C(open.size>=20,`${open.size} teams with games not started`),
    C(best.every(x=>!x.missing)&&wv.every(x=>!x.missing),'every slot filled in both lineups'),C(ageH(RO.built)<120,`roster file ${ageH(RO.built).toFixed(0)} h old`),
    ...[...best,...wv].map(x=>C(!x.missing&&x.pl.ok&&open.has(x.team)&&x.hm>0&&x.hm<60,`${x.slot} ${x.name}: ${x.hm}${x.inj?' ('+x.inj+(x.prac?', '+x.prac:'')+')':''}, game not started`)),
    ...wv.map(x=>C(!x.missing&&x.pct<=(['K','DEF'].includes(x.pos)?.49:.39),`${x.name}: ${Math.round((x.pct||0)*100)}% rostered`)),C(!posted(key),'not posted this week yet')];
  const lrow=(x,w)=>x.missing?{l:x.slot==='DEF'?'D/ST':x.slot,n:'No one eligible',m:'every option is out or already playing',v:'–'}:{l:x.slot==='DEF'?'D/ST':x.slot,n:x.name.replace(/ D\/ST$/,' D/ST'),m:`${x.team} ${gm(x)}${w?` · ${Math.round(x.pct*100)}% rostered`:''}${x.pl.q?` · Q, ${Math.round(x.pl.rate*100)}% play`:''}`,v:x.hm.toFixed(1)};
  const reelList={ey:`Week ${wk} · lineups before kickoff`,hook:`Our Week ${wk} lineup: <span>${tb} points.</span>`,sub:'Half-PPR. Graded Tuesday against the real best lineup and Sleeper’s.',
    pages:[{h:`Best lineup · ${tb} projected`,rows:best.map(x=>lrow(x))},{h:`Waiver-wire lineup · ${tw} projected`,rows:wv.map(x=>lrow(x,true))}],
    save:'📌 <span>Save this</span> for Sunday.',share:'Send it to your league. We’ll grade it Tuesday, good or bad.',endcta:'Your best lineup, every week.'};
  return {key,checks,title:`Week ${wk} lineups: best ${tb}, waiver wire ${tw}`,html:[s1,s2,s3],reelList,
    lineups:{key,season,wk,t:new Date().toISOString(),hm:{best:ids(best),waiver:ids(wv)},sl:{best:ids(slb),waiver:ids(slw)},proj},
    caption:`Hashmark's week ${wk} lineups, before kickoff.\n\nBest lineup (projected ${tb}):\n${best.map(x=>x.missing?`${x.slot==='DEF'?'D/ST':x.slot} none eligible`:`${x.slot==='DEF'?'D/ST':x.slot} ${x.name.replace(/ D\/ST$/,'')} (${x.team}) ${x.hm.toFixed(1)}${x.pl.q?' Q':''}`).join('\n')}\n\nWaiver-wire lineup, all under 40% rostered (projected ${tw}):\n${wv.map(x=>x.missing?`${x.slot==='DEF'?'D/ST':x.slot} none eligible`:`${x.slot==='DEF'?'D/ST':x.slot} ${x.name.replace(/ D\/ST$/,'')} (${x.team}, ${Math.round(x.pct*100)}%) ${x.hm.toFixed(1)}${x.pl.q?' Q':''}`).join('\n')}\n\nHalf-PPR, Hashmark projections (K and D/ST from Sleeper). No doubtful or out players; questionable ones only after practising, marked Q. Tuesday we grade every pick against the real best lineup and against the lineup Sleeper's projections would have picked. Link in bio.\n\n${TAGS} #fantasylineup`};}

// Tuesday: grade last week's lineups (picks after Saturday swaps) on real half-PPR points.
// Pinned posts (owner 2026-12-13 redesign): three single images, posted once by hand (kinds pin-start, pin-record, pin-how).
async function pin(kind){const R=await data('report.json'),p=R.projections||{};const ym=new Date().toISOString().slice(0,7);
  if(kind==='pin-start')return {key:`pin-start-${ym}`,checks:[],title:'Pinned: start here',html:[],series:{id:'pin',carousel:true,cover:{},footL:'hashmarkff.com',footR:'Free · no password'},
    caption:`Your Sleeper leagues, decoded. 🏈\n\nHashmark turns every Sleeper league you play in into clear calls: who to start, who to add, which trades to make and what every player is really worth. Redraft, keeper and dynasty.\n\nFree. Read-only. No password. Just your Sleeper username.\n👉 hashmarkff.com (link in bio)\n\n${TAGS}`};
  if(kind==='pin-record'){const ok=p.n_weeks>=4&&p.weeks_beat<=p.n_weeks;return {key:`pin-record-${ym}`,checks:[C(ok,`projections closer in ${p.weeks_beat} of ${p.n_weeks} weeks`)],title:'Pinned: our record',html:[],
    series:{id:'record',carousel:true,footL:'hashmarkff.com',footR:`${R.season||new Date().getFullYear()} season`,cover:{big:`${p.weeks_beat} of ${p.n_weeks}`,sub:'weeks our projections were closer to real scores than Sleeper’s.',lines:['Trade grades tested on 18,000+ real trades','Graded in public every Tuesday']}},
    caption:`Every call is graded in public.\n\nThis season Hashmark's projections were closer to players' real scores than Sleeper's own in ${p.weeks_beat} of ${p.n_weeks} weeks (average miss ${p.mae_hm.toFixed(2)} vs ${p.mae_sleeper.toFixed(2)} points, PPR). Trade grades are tested on 18,000+ real dynasty and keeper trades. Every Tuesday we post the week's receipts, good or bad.\n\nThe full report card is in the app. Free for your Sleeper leagues, link in bio.\n\n${TAGS}`};}
  if(kind==='pin-how')return {key:`pin-how-${ym}`,checks:[],title:'Pinned: how to start',html:[],series:{id:'how',carousel:true,cover:{},footL:'No password · read-only',footR:'Free'},
    caption:`Set up in 10 seconds:\n\n1. Go to hashmarkff.com (link in bio)\n2. Type your Sleeper username\n3. See every move for every league: start/sit, waiver adds, trade grades, dynasty values and win odds.\n\nRead-only: Hashmark never asks for your password and can't change anything in your leagues.\n\n${TAGS}`};
  return null;}

// Start 'em (owner 2026-12-13 redesign): Thursday's one feed post = top starts (Best edges) + defenses to attack + Hashmark's
// best lineup (still saved for Tuesday's grade). Needs appdata with edges, dvp and K/DST (IG_FRESH + IG_KD).
async function startem(){const E=await edges();if(!E)return null;let M=null,Lu=null;try{M=await matchups();}catch(e){console.log('matchups:',e.message);}try{Lu=await lineups();}catch(e){console.log('lineups:',e.message);}
  const {wk,season}=await curWeek();const d=AD(),e=d.edges.slice(0,7),top=e[0];const avg=x=>{const m=(x.why||[]).join(' ').match(/averages ([\d.]+)/);return m?+m[1]:null;};
  const a0=avg(top),gm=x=>`${x.team} ${x.home===false?'at':'vs'} ${x.opp}`;
  const slides=[{type:'list',h:'Top starts this week',sub:'Hashmark’s projection vs his season average',colA:'PROJ',colB:'AVG',rows:e.map(x=>({n:x.name,m:`${x.pos} · ${gm(x)}`,a:x.exp.toFixed(1),b:avg(x)!=null?avg(x).toFixed(1):'–'}))}];
  if(M&&M.reelList)slides.push({type:'list',h:'Defenses to attack',sub:'Fantasy points allowed per game to the position',colA:'ALLOWED',rows:M.reelList.pages[0].rows.slice(0,8).map(x=>({n:`${x.l}s ${x.n}`,m:x.m,a:x.v}))});
  if(Lu&&Lu.reelList)slides.push({type:'list',h:Lu.reelList.pages[0].h.replace(' · ',', '),sub:'Graded Tuesday against the real best lineup',rows:Lu.reelList.pages[0].rows.slice(0,9).map(x=>({n:x.n,m:`${x.l} · ${x.m}`,a:x.v}))});
  const series={id:'startem',footL:`Week ${wk} · half-PPR`,cover:{lead:`Top start of Week ${wk}`,name:top.name,big:top.exp.toFixed(1),bigLab:'projected',bigSub:gm(top),why:a0!=null?`${(top.exp-a0).toFixed(1)} above his ${a0.toFixed(1)} average`:''},slides};
  const checks=[...E.checks,...(M?M.checks:[]),...(Lu?Lu.checks:[]),C(!!M&&!!Lu,`matchups ${M?'in':'missing'}, lineup ${Lu?'in':'missing'}`)];
  const lbest=Lu&&Lu.reelList?Lu.reelList.pages[0]:null;
  return {key:`startem-${season}-${wk}`,names:E.names,lineups:Lu?Lu.lineups:null,checks,series,title:`Week ${wk}: start ’em`,html:[],
    caption:`Week ${wk}: who to start.\n\nTop starts (Hashmark's half-PPR projection vs his season average):\n${e.map(x=>`${x.name} (${x.pos}, ${gm(x)}): ${x.exp.toFixed(1)}${avg(x)!=null?` vs ${avg(x).toFixed(1)}`:''}`).join('\n')}`+
      (M&&M.reelList?`\n\nDefenses to attack (points allowed a game to the position):\n${M.reelList.pages[0].rows.slice(0,8).map(x=>`${x.l}s ${x.n}: ${x.v} (${x.m})`).join('\n')}`:'')+
      (lbest?`\n\n${lbest.h}:\n${lbest.rows.map(x=>`${x.l} ${x.n} ${x.v}`).join('\n')}\n\nNo doubtful or out players; questionable ones only after practising. We grade this lineup Tuesday against the real best lineup and Sleeper's.`:'')+
      `\n\nTested on 2021–26: the top 10 starts by this measure beat their average 65% of the time. Your own lineup, the same way: link in bio.\n\n${TAGS}`};}

async function lgrade(){const {wk:cw,season}=await curWeek();let L=Object.values(STATE.lineups||{}).filter(x=>x.season===season&&x.wk<(cw||99)).sort((a,b)=>b.wk-a.wk)[0];
  // test only (LG_TEST_WK=12): build a stand-in lineup from that week's archived Sleeper projections (hm = sl)
  if(process.env.LG_TEST_WK){const w=+process.env.LG_TEST_WK;const PJ=JSON.parse(require('zlib').gunzipSync(fs.readFileSync(path.join(ROOT,'bt','sleeper_proj.json.gz'))).toString()).w[`${season}-${w}`]||{};
    const r=await fetch('https://api.sleeper.app/v1/players/nfl');const PLX=await r.json();const pool=[];for(const [id,pr] of Object.entries(PJ)){const p=PLX[id];if(!p||!['QB','RB','WR','TE','K','DEF'].includes(p.position)||typeof pr.pts_half_ppr!=='number')continue;
      pool.push({id,name:p.position==='DEF'?`${p.first_name} ${p.last_name} D/ST`:`${p.first_name} ${p.last_name}`,pos:p.position,team:p.team||id,hm:pr.pts_half_ppr,sl:pr.pts_half_ppr*(.9+.2*((+id.replace(/\D/g,'')||7)%10)/10),pct:.3});}
    const b=LU.pick(pool,'hm'),wv=LU.pick(pool,'hm',{cut:.39,cutKD:.49}),sb=LU.pick(pool,'sl');const proj={};for(const X of [b,wv,sb])for(const x of X)if(!x.missing)proj[x.id]=[x.hm,x.sl,x.name,x.pos,x.team];
    L={key:'test',season,wk:w,hm:{best:b.map(x=>x.id),waiver:wv.map(x=>x.id)},sl:{best:sb.map(x=>x.id),waiver:[]},proj};}
  if(!L)return null;
  const wk=L.wk,key=`lgrade-${season}-${wk}`;if(posted(key))return null;const SC=JSON.parse(fs.readFileSync(path.join(ROOT,'data','sched.json'),'utf8'));const G=SC.games.filter(g=>g.wk===wk);
  const get=async(u,v)=>{for(const x of [u,v]){try{const r=await fetch(x,{signal:AbortSignal.timeout(90000),cache:'no-store'});if(r.ok)return {j:await r.json(),lm:r.headers.get('last-modified')};}catch(e){}}return {j:null};};
  const S=await get(`https://cdn.hashmarkff.com/sleeper/stats/nfl/regular/${season}/${wk}`,`https://api.sleeper.app/v1/stats/nfl/regular/${season}/${wk}`);
  const PL=(await get('https://cdn.hashmarkff.com/sleeper/players/nfl','https://api.sleeper.app/v1/players/nfl')).j;if(!S.j||!PL)return null;
  const M={};if(Array.isArray(S.j))for(const o of S.j)M[o.player_id]=o.stats||o;else Object.assign(M,S.j);
  const pts={},meta={};for(const [id,o] of Object.entries(M)){const p=PL[id];if(!p||!['QB','RB','WR','TE','K','DEF'].includes(p.position)||typeof o.pts_half_ppr!=='number')continue;
    pts[id]=+o.pts_half_ppr.toFixed(2);meta[id]={name:p.position==='DEF'?`${p.first_name||id} ${p.last_name||''}`.trim()+' D/ST':`${p.first_name} ${p.last_name}`,pos:p.position,team:p.team||id};}
  const opt=LU.optimal(pts,meta),rk=LU.ranks(pts,meta),to=+opt.reduce((a,x)=>a+x.act,0).toFixed(1);
  const sw=L.swaps||{};const fin=(ids,which)=>ids.map((id,i)=>{const s=(sw[which]||{})[id];const fid=s||id;const p=L.proj[fid]||[0,0,'?','?','?'];
    return {slot:LU.SLOTS[i],id:fid,swappedFrom:s?(L.proj[id]||[])[2]:null,name:p[2],pos:p[3],team:p[4],proj:p[0],slp:p[1],act:pts[fid]!=null?pts[fid]:0,played:pts[fid]!=null,rank:rk[fid]||null};});
  const hb=fin(L.hm.best,'best'),hw=fin(L.hm.waiver,'waiver'),sb=fin(L.sl.best,'slbest');
  const tot=X=>+X.reduce((a,x)=>a+x.act,0).toFixed(1);const thb=tot(hb),thw=tot(hw),tsb=tot(sb);
  const hit=x=>x.rank&&x.rank<=LU.HIT[x.pos];const nh=X=>X.filter(hit).length;
  const prev=STATE.lrecord&&STATE.lrecord.season===season?STATE.lrecord:{season,weeks:[]};const weeks=[...prev.weeks.filter(w=>w.wk!==wk),{wk,hm:thb,sl:tsb,opt:to,wv:thw}].sort((a,b)=>a.wk-b.wk);
  const won=weeks.filter(w=>w.hm>w.sl).length,tied=weeks.filter(w=>w.hm===w.sl).length;
  const avg=k=>+(weeks.reduce((a,w)=>a+w[k],0)/weeks.length).toFixed(1);
  const Rw=x=>`<div class="rw"><div class="sl">${x.slot==='DEF'?'D/ST':x.slot}</div><div class="nm"><b>${esc(String(x.name).replace(/ D\/ST$/,''))}</b><small>${x.pos==='DEF'?'D/ST':x.pos} · ${esc(x.team)}${x.proj!=null?` · proj ${(+x.proj).toFixed(1)}`:''}${x.rank?` · ${x.pos==='DEF'?'D/ST':x.pos}${x.rank}`:x.played===false?' · did not play':''}${x.swappedFrom?` · swapped in for ${esc(x.swappedFrom)}`:''}</small></div><div class="n"><em class="${x.proj==null?'':hit(x)?'h':'m'}">${x.act.toFixed(1)}</em></div></div>`;
  const CSS=ROWCSS+`.rw{height:84px;gap:18px;justify-content:flex-start}.rw .nm{flex:1;min-width:0}.rw .nm small{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
   .rw .sl{flex:0 0 92px;height:44px;border-radius:22px;background:#1C1D21;border:1px solid #2C2D33;display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:800;color:#C7C7CC}.rw .n{margin-left:auto}.rw em.h{color:#FF7A2E}.rw em.m{color:#8E8E93}
   .kp{display:flex;justify-content:space-between;padding:6px 0 20px;border-bottom:1px solid #232429;margin-bottom:8px}.kp b{display:block;font-size:60px;font-weight:800;letter-spacing:-.03em}.kp b.g{color:#8E8E93}.kp small{font-size:22px;color:#8E8E93;font-weight:600}`;
  const win=thb>tsb?'Hashmark beat Sleeper':thb<tsb?'Sleeper won this week':'Dead even with Sleeper';
  const s1=page(`<div class="ey">Week ${wk} lineups · graded</div><h1>${win}<br><span>by ${Math.abs(thb-tsb).toFixed(1)} pts.</span></h1>
    <div class="box" style="top:420px"><div class="kp"><div><b>${thb}</b><small>Hashmark lineup</small></div><div><b class="g">${tsb}</b><small>Sleeper’s lineup</small></div><div><b class="g">${to}</b><small>real best</small></div></div>
    ${[['Our picks that hit',`${nh(hb)} of 9 finished top 5 (QB/TE/K/D/ST) or top 10 (RB/WR)`,`${nh(hb)}/9`],['Waiver-wire lineup',`all under 40% rostered · ${nh(hw)} of 9 hit`,thw.toFixed(1)],['Season record vs Sleeper',`${weeks.length} week${weeks.length>1?'s':''} · avg ${avg('hm')} vs ${avg('sl')}`,`${won}-${weeks.length-won-tied}${tied?'-'+tied:''}`]].map(r=>`<div class="rw" style="height:92px"><div class="nm"><b>${r[0]}</b><small>${r[1]}</small></div><div class="n"><em>${r[2]}</em></div></div>`).join('')}</div>
    <div class="foot">Half-PPR, real points. Sleeper’s lineup = the best lineup by Sleeper’s own projections, same injury rules. Swipe →</div>`,CSS);
  const s2=page(`<div class="ey">Week ${wk} · our best lineup · ${thb} pts</div><h1>Hits <span>and</span><br>misses.</h1><div class="box" style="top:390px;padding:10px 36px">${hb.map(Rw).join('')}</div>
    <div class="foot">Orange = hit (top 5 at QB/TE/K/D/ST, top 10 at RB/WR). Rank = his finish at his position this week.</div>`,CSS);
  const s3=page(`<div class="ey">Week ${wk} · in hindsight · ${to} pts</div><h1>The real<br><span>best lineup.</span></h1><div class="box" style="top:390px;padding:10px 36px">${opt.map(x=>Rw({...x,proj:L.proj[x.id]?L.proj[x.id][0]:null,rank:rk[x.id]})).join('')}</div>
    <div class="foot">Top scorer at every spot. ${opt.filter(x=>hb.some(y=>y.id===x.id)).length} of 9 were in Hashmark’s lineup${opt.filter(x=>hw.some(y=>y.id===x.id)).length?`, ${opt.filter(x=>hw.some(y=>y.id===x.id)).length} in the waiver-wire lineup`:''}.</div>`,CSS);
  const s4=page(`<div class="ey">Week ${wk} · waiver-wire lineup · ${thw} pts</div><h1>The free-agent<br><span>lineup, graded.</span></h1><div class="box" style="top:390px;padding:10px 36px">${hw.map(Rw).join('')}</div>
    <div class="foot">Every pick was on fewer than 40% of rosters (K and D/ST under 50%) when we posted.</div>`,CSS);
  const allF=G.length&&G.every(g=>g.final);const lmh=S.lm?ageH(S.lm):null;
  const checks=[C(allF,`week ${wk}: all ${G.length} games final`),C(Object.keys(pts).length>300,`${Object.keys(pts).length} players with stats`),C(opt.length===9,'real best lineup has 9 spots'),
    C([...hb,...hw,...sb].every(x=>x.name&&x.name!=='?'),'every pick found in the saved lineups'),C(lmh==null||lmh<36,`stat file ${lmh==null?'?':lmh.toFixed(0)} h old`),
    C(to>=thb&&to>=tsb&&to>=thw,'real best >= every lineup'),C(Math.abs(tot(hb)-hb.reduce((a,x)=>a+x.act,0))<.06,'totals recounted'),C(!posted(key),'not posted yet')];
  return {key,checks,title:`Week ${wk} lineups graded: Hashmark ${thb}, Sleeper ${tsb}`,html:[s1,s2,s3,s4],lrecord:{season,weeks},
    caption:`Week ${wk} lineups, graded. ${win}: Hashmark's lineup scored ${thb}, the lineup Sleeper's projections would have picked scored ${tsb}. The real best lineup (hindsight) scored ${to}.\n\nOur picks: ${hb.map(x=>`${String(x.name).replace(/ D\/ST$/,' D/ST')} ${x.act.toFixed(1)}${hit(x)?' ✓':''}`).join(', ')}.\n\nWaiver-wire lineup (all under 40% rostered): ${thw} points, ${nh(hw)} of 9 hits.\n\nSeason so far: ${won}-${weeks.length-won-tied}${tied?'-'+tied:''} vs Sleeper, ${avg('hm')} vs ${avg('sl')} points a week. Half-PPR, real points. We post the picks Thursday and grade them every Tuesday, good weeks and bad. Link in bio.\n\n${TAGS} #fantasylineup`};}
// owner 2026-12-10 "We keep score": trust post (pin it). Matchup win chances vs what happened, from report.json's calibration bins.
async function trust(){const R=await data('report.json'),w=R.win_odds;if(!w||!w.calib||w.calib.length<6)return null;const T2=require('./tpl.js');
  const bins=w.calib.map(b=>({said:b.said,won:b.won,n:b.n}));let best=bins[0];for(const b of bins)if(Math.abs(b.said-.75)<Math.abs(best.said-.75))best=b;
  const S=Math.round(best.said*100),Wn=Math.round(best.won*100),off=Math.max(...bins.map(b=>Math.abs(b.said-b.won)));
  const html=T2.page({wk:'Win chances',body:`<h1>When we say <em>${S}%</em>,<br>teams win ${Wn}%.</h1>
   <div class="sub">We checked our weekly win chances against ${w.n.toLocaleString('en-US')} real fantasy matchups in Sleeper leagues. Each dot is a group of matchups we gave about the same chance.</div>
   <div class="card" style="margin-top:30px;padding:26px 40px 20px;display:flex;justify-content:center">${T2.calib(bins,.75)}</div>
   <div style="display:flex;justify-content:space-between;font:600 24px I;color:#8E8E93;margin-top:14px;padding:0 8px"><span>↑ How often they won</span><span>What we said →</span></div>`});
  const checks=[C(w.n>=5000,`${w.n} matchups graded`),C(off<=.04,`every group within ${Math.round(off*1000)/10} points of what we said`),C(best.n>=500,`the ${S}% group holds ${best.n} matchups`)];
  return {key:`trust-${R.built?String(R.built).slice(0,7):new Date().toISOString().slice(0,7)}`,checks,title:'When we say 75%',html:[html],
    caption:`When we say ${S}%, teams win ${Wn}%.\n\nEvery week Hashmark gives each of your matchups a win chance. We checked those numbers against ${w.n.toLocaleString('en-US')} real fantasy matchups in Sleeper leagues: ${bins.map(b=>`said ${Math.round(b.said*100)}%, won ${Math.round(b.won*100)}%`).join(' · ')}.\n\nIf a number says 75%, it should come true about 3 times in 4. Ours do. That's the whole point of a win chance.\n\nWe keep score. Free for your Sleeper leagues: link in bio.\n\n${TAGS}`};}
// owner 2026-12-10: the weekly record as a reel (manual kind until it gets a slot): weeks recorded before kickoff (report.json)
async function recordreel(){const R=await data('report.json'),L=R.projections_live;if(!L||!L.by_week||!L.by_week.length)return null;
  const B=L.by_week,W=B.slice(-6).map(x=>({w:x.w,hm:x.hm,sl:x.sl})),won=B.filter(x=>x.hm<x.sl).length,last=B[B.length-1];
  const d={weeks:W,first:B[0].w,mh:L.mae_hm,ms:L.mae_sleeper,n:L.n,won,total:B.length};const r=await require('./reels2.js').render('record',d,OUT);
  const checks=[C(won===L.weeks_won&&B.length===L.weeks,`record recounted: ${won} of ${B.length}`),C(L.n>=500,`${L.n} players graded`),C(!r.over.length,`reel layout fits (${r.over.join(',')||'ok'})`)];
  return {key:`recordreel-${last.s}-${last.w}`,reel:true,html:[],checks,title:`We keep score: weeks ${B[0].w}-${last.w}`,
    caption:`${won===B.length?`${B.length} weeks, ${B.length} wins.`:`${won} of ${B.length} weeks.`} Since week ${B[0].w}, our projections landed closer to players’ real scores than Sleeper’s projection in ${won} of ${B.length} weeks: ${L.mae_hm.toFixed(2)} vs ${L.mae_sleeper.toFixed(2)} points off per player.\n\nEvery projection is locked when its game kicks off, then checked against the final stat line (PPR, ${L.n.toLocaleString('en-US')} players). Good weeks and bad stay on the record.\n\nWe keep score. Free for your Sleeper leagues: link in bio.\n\n${TAGS}`};}
async function streamers(){const d=AD();if(!d||!d.stream)return null;const st=d.stream;const {T,wk,season}=await curWeek();
  const ORDER=['QB','RB','WR','TE','K','DEF'],LBL={DEF:'D/ST'};const has=ORDER.filter(p=>(st.pos[p]||[]).length>=2),thin=ORDER.filter(p=>!has.includes(p));
  const lbl=p=>LBL[p]||p,pct2=x=>x<.005?'<1%':Math.round(x*100)+'%',cutTxt=p=>Math.round(st.cut[p]*100)+'%';
  const wkGames=T.games.filter(g=>g.wk===st.week);
  const checks=[C(st.week===wk,`app week ${st.week}, schedule week ${wk}`),C(wkGames.length>0,`week ${st.week} on the schedule`),...has.flatMap(p=>st.pos[p].map(x=>C(!wkGames.some(g=>(g.a===x.team||g.h===x.team)&&g.final),`${x.name}: game not played yet`))),
    C(ageH(d.built)<3,'app numbers pulled within 3 h'),C(st.n>=200,`roster % from ${st.n} Sleeper redraft leagues (need 200+)`),C(ageH(st.built)<96,`roster % ${ageH(st.built).toFixed(0)} h old`),
    C(has.length>=4,`${has.length} positions with 2+ streamers`),
    ...has.flatMap(p=>st.pos[p].map(x=>C(x.pct<=st.cut[p]-.01&&x.m>=st.min[p]&&x.m<45&&x.name.length>2,`${lbl(p)} ${x.name}: ${pct2(x.pct)} rostered (< ${cutTxt(p)}), proj ${x.m}`))),
    C(!posted(`streamers-${season}-${st.week}`),'not posted this week yet')];
  const fmt=d.rec===1?'PPR':d.rec===.5?'half-PPR':'';
  // owner 2026-12-10 redesign: one table per position (player + matchup, projected points, share of leagues where he's rostered)
  const T2=require('./tpl.js'),NM={QB:['quarterback','quarterbacks'],RB:['running back','running backs'],WR:['receiver','receivers'],TE:['tight end','tight ends'],K:['kicker','kickers'],DEF:['defense','defenses']};
  const nWord=n=>['zero','one','two','three','four','five','six'][n]||String(n);const np=has.length+1;
  const cover=T2.page({badge:'Streamers',wk:`Week ${st.week}`,pg:`1 / ${np}`,body:`<h1>Who to stream in Week ${st.week}</h1>
   <div class="sub">Players rostered in fewer than ${cutTxt('QB')} of Sleeper leagues (K and D/ST: ${cutTxt('K')}) who project as real starts this week.</div>
   <div class="card" style="margin-top:40px;padding:14px 38px">${has.map(p=>`<div style="display:grid;grid-template-columns:120px 1fr;gap:20px;align-items:center;padding:22px 0;border-top:1px solid #23252A">
    <div style="font:700 30px G;color:#FF7A2E">${lbl(p)}</div><div style="font:600 29px I;line-height:1.35">${[...st.pos[p]].sort((a,b)=>b.m-a.m).map(x=>esc(x.name.replace(/ D\/ST$/,''))).join(' · ')}</div></div>`).join('').replace('border-top:1px solid #23252A','border-top:0')}</div>
   <div class="def" style="margin-top:26px">Swipe for each position: projected points, matchup and how many leagues already have him.</div>`});
  const slide=(p,ix)=>{const L=[...st.pos[p]].sort((a,b)=>b.m-a.m),kd=p==='K'||p==='DEF';
   return T2.page({badge:'Streamers',wk:`Week ${st.week} · ${lbl(p)}`,pg:`${ix+2} / ${np}`,css:`h1{font-size:74px}`,body:`<h1>${nWord(L.length)[0].toUpperCase()+nWord(L.length).slice(1)} ${NM[p][L.length===1?0:1]} you can probably still get</h1>
   <div class="sub">Each is rostered in fewer than ${cutTxt(p)} of Sleeper leagues and projects as a startable ${lbl(p)} this week.</div>
   <div class="card" style="margin-top:36px;padding:30px 38px 14px"><table><tr><th>Player</th><th class="n">Projected</th><th class="n" style="width:250px">On rosters</th></tr>
   ${L.map(x=>{const b=kd?null:BB.bb(p,x.sl);return `<tr><td>${esc(x.name.replace(/ D\/ST$/,' D/ST'))}<small>${p==='DEF'?'':esc(x.team)+' '}${x.home?'vs':'@'} ${esc(x.opp)}</small></td><td class="n"><span style="font:700 44px G;color:#FF7A2E">${x.m.toFixed(1)}</span><small>${b?`${BB.pc(b.boom)} boom chance`:'points'}</small></td>
    <td class="n"><div style="display:flex;align-items:center;justify-content:flex-end;gap:14px"><div style="width:120px;height:14px;border-radius:7px;background:#23252A;overflow:hidden"><div style="width:${Math.max(2,Math.round(x.pct*100))}%;height:100%;background:#A1A1A6"></div></div><b>${pct2(x.pct)}</b></div><small>of leagues</small></td></tr>`;}).join('')}</table></div>
   <div class="def" style="margin-top:26px"><b>Projected</b> = ${kd?'Sleeper’s':'our'} ${fmt} points for Week ${st.week}, nudged for the next 3 matchups.${kd?'':` <b>Boom</b> = chance of a ${p==='TE'?'top-6':'top-12'} ${lbl(p)} week.`} <b>On rosters</b> = share of ${st.n} public Sleeper redraft leagues where he’s taken.</div>`});};
  const line=x=>`${x.name}${x.pos==='DEF'?'':` (${x.team})`} ${x.home?'vs':'at'} ${x.opp}: ${x.m.toFixed(1)} proj, ${pct2(x.pct)} rostered`;
  const grp=[['QB','TE'],['RB','WR'],['K','DEF']].map(g=>g.filter(p=>has.includes(p))).filter(g=>g.length);const srow=(x,p)=>({l:lbl(p),n:x.name.replace(/ D\/ST$/,' D/ST'),m:`${p==='DEF'?'':x.team+' '}${x.home?'vs':'@'} ${x.opp} · ${pct2(x.pct)} rostered`,v:x.m.toFixed(1),u:'projected'});
  const topS=[...((st.pos.QB||[]).length?st.pos.QB:st.pos[has[0]]||[])].sort((a,b)=>b.m-a.m)[0];
  const reelList=topS?{ey:`Week ${st.week} streamers`,hook:`Stream <span>${esc(topS.name.replace(/ D\/ST$/,' D/ST'))}</span> this week.`,sub:`All rostered in under ${cutTxt('QB')} of Sleeper leagues (K and D/ST: ${cutTxt('K')}). Probably on your waiver wire right now.`,
    pages:grp.map(g=>({h:g.map(lbl).join(' & '),rows:g.flatMap(p=>[...st.pos[p]].sort((a,b)=>b.m-a.m).slice(0,g.length>1?3:4).map(x=>srow(x,p)))})),
    save:'📌 <span>Save this</span> for waivers.',share:'Send it to the friend with a hole in his lineup.',endcta:'Free agents ranked for YOUR lineup.'}:null;
  return {key:`streamers-${season}-${st.week}`,checks,title:`Week ${st.week} streamers`,html:[cover,...has.map((p,i)=>slide(p,i))],reelList,
    picks:{season,week:st.week,cut:st.cut,picks:has.flatMap(p=>st.pos[p].map(x=>({id:x.id,pos:p,name:x.name,m:x.m}))),pool:st.pool},
    caption:`Week ${st.week} streamers: players rostered in under ${cutTxt('QB')} of Sleeper redraft leagues (K and D/ST under ${cutTxt('K')}) with a startable projection, best first (projection plus the next three matchups).\n\n${has.map(p=>`${lbl(p)}\n${st.pos[p].map(line).join('\n')}`).join('\n\n')}${thin.length?`\n\n${thin.map(lbl).join(' and ')}: fewer than two players under the roster cutoff cleared our projection bar this week, so we're not forcing it.`:''}\n\nRoster % comes from ${st.n} sampled public Sleeper redraft leagues. Projections are Hashmark's ${fmt} numbers, nudged by each player's next three matchups. We grade these picks every week, good or bad.\n\nFor your own league, Hashmark ranks every free agent by the points he adds to YOUR lineup. Link in bio.\n\n${TAGS} #streamers #waiverwire`};}

function scan(P){const txt=(P.caption||'')+(P.html||[]).join('');const bad=txt.match(/\b(NaN|undefined|null|Infinity)\b/);return C(!bad,bad?`text contains "${bad[0]}"`:'no NaN/undefined/null in the text');}
async function addChecks(P){const {T,wk,season}=await curWeek();const k=P.kind;const c=P.checks=P.checks||[];
  if(k==='picks'){const G=T.games.filter(g=>!g.final&&g.wk===wk);P.key=`picks-${season}-${wk}`;
    c.push(C(ageH(T.built)<24,`teams file ${ageH(T.built).toFixed(0)} h old`),C(G.length>=8&&G.length<=16,`${G.length} games left this week`),C(G.every(g=>g.p>0&&g.p<1),'every win chance between 0 and 1'),C(!posted(P.key),'not posted this week yet'));}
  if(k==='scorecard'){const R=await data('report.json'),p=R.projections,W=Object.keys(p.weeks).map(Number),last=Math.max(...W);P.key=`scorecard-${season}-${last}`;
    c.push(C(ageH(R.built)<72,`report ${ageH(R.built).toFixed(0)} h old`),C(p.weeks_beat<=p.n_weeks&&p.n_weeks===W.length,`${p.weeks_beat} of ${p.n_weeks} weeks, ${W.length} weeks listed`),
      C(p.mae_hm>3&&p.mae_hm<8&&p.mae_sleeper>3&&p.mae_sleeper<8,`average misses ${p.mae_hm} / ${p.mae_sleeper}`),C(Object.values(p.weeks).every(w=>w.n>=100),'every week graded on 100+ players'),
      C(Object.values(p.weeks).filter(w=>w.hm<w.sl).length===p.weeks_beat,'weeks won recounted'),C(!wk||last>=wk-2,`latest graded week ${last}, this week ${wk}`),C(!posted(P.key),'this week not posted yet'));}
  if(k==='power'){const L=Object.values(T.teams),r=L.map(t=>t.rank).sort((a,b)=>a-b);P.key=`power-${season}-${wk}`;const gp=L.map(t=>t.rec[0]+t.rec[1]+t.rec[2]);
    c.push(C(L.length===32&&r.every((x,i)=>x===i+1),'32 teams ranked 1-32'),C(Math.max(...gp)-Math.min(...gp)<=2,`games played ${Math.min(...gp)}-${Math.max(...gp)}`),C(L.every(t=>Math.abs(t.r)<25),'ratings in range'),C(ageH(T.built)<24,'teams file fresh'),C(!posted(P.key),'not posted this week yet'));}
  if(k==='feature')c.push(C(false,'feature reposts need a person to pick them'));
  c.push(scan(P),C(P.caption.length<=2200,`caption ${P.caption.length} characters`));return P;}

(async()=>{const now=new Date(),day=now.getUTCDay(),wkNo=Math.floor(now/6048e5);
  if(KIND==='monthly'){const d=+new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',day:'numeric'}).format(now);KIND=d>=8&&d<=14?'twins':d>=15&&d<=21?'redraft':d>=22&&d<=28?'league':'none';}
  if(KIND==='auto')KIND={0:'proj',1:'playoffs',2:'receipts',3:'breakout',4:'matchups',5:'research',6:'edges'}[day]||'none';
  const X=require('./extra.js'),PR=require('./proof.js');const XA=async()=>{const {wk,season}=await curWeek();return {page,C,esc,TAGS,ROWCSS,posted,players,data,stats:PR.stats,STATE,OUT,season:season||new Date().getFullYear(),wk};};
  const RS=require('./research.js');
  const SERK={startem:()=>startem(),'pin-start':()=>pin('pin-start'),'pin-record':()=>pin('pin-record'),'pin-how':()=>pin('pin-how'),
    prime:()=>require('./prime.js').build(posted,TAGS),nameteam:()=>require('./fun2.js').nameteam(posted,TAGS),onestat:()=>require('./fun2.js').onestat(posted,TAGS,wkNo),truth:()=>require('./fun2.js').truth(posted,TAGS),blind:()=>require('./fun2.js').blind(posted,TAGS,wkNo),five:()=>require('./fun2.js').five(posted,TAGS,wkNo),fan:()=>require('./fun2.js').fan(posted,TAGS),...Object.fromEntries(Object.keys(require('./fun2.js').FAN).map(f=>['fan-'+f,()=>require('./fun2.js').FAN[f](posted,TAGS)])),guess:()=>require('./fun.js').guess(posted,TAGS,wkNo),weird:()=>require('./fun.js').weird(posted,TAGS),league:()=>require('./fun.js').league(posted,TAGS),
    tested:()=>RS.build({page,C,esc,TAGS,ROWCSS},posted,require('./asks.js').T.filter(x=>!x.html))||RS.build({page,C,esc,TAGS,ROWCSS},posted)};
  // one post per slot: content-keyed series pick the NEXT unposted item, so a retry after a successful post would post again
  const ONCE={guess:['guess-'],weird:['weird-'],nameteam:['nameteam-'],onestat:['onestat-'],truth:['truth-'],blind:['blind-'],five:['five-'],fan:require('./fun2.js').FMT.map(f=>f+'-')};
  if(ONCE[KIND]&&!process.env.IG_TEST){const nowS=Date.now()/1e3;const hit=Object.entries(STATE.posted||{}).some(([k,v])=>ONCE[KIND].some(pf=>k.startsWith(pf))&&v&&v.t&&nowS-v.t<12*3600);
    if(hit){fs.writeFileSync(path.join(OUT,'post.json'),JSON.stringify({none:true,kind:KIND}));console.log('already posted this slot:',KIND);return;}}
  let P=SERK[KIND]?await SERK[KIND]():KIND==='trust'?await trust():KIND==='recordreel'?await recordreel():['twins','redraft','race','histreel','call'].includes(KIND)?await X[KIND](await XA()):KIND==='ask'?require('./research.js').build({page,C,esc,TAGS,ROWCSS},posted,require('./asks.js').T):KIND==='picks'?await picks():KIND==='nflresults'?await nflresults():KIND==='devy'?await require('./devy.js').devy({page,C,esc,TAGS,ROWCSS,AD,STATE}):KIND==='spotlight'?await require('./spotlight.js').spotlight({page,C,esc,TAGS,ROWCSS,posted,data,players,AD,curWeek}):KIND==='scorecard'?await scorecard():KIND==='power'?await power():KIND==='buysell'?await buysell():KIND==='news'?await news():KIND==='streamers'?await streamers():KIND==='proj'?await projs():KIND==='edges'?await edges():KIND==='breakout'?await breakout():KIND==='matchups'?await matchups():KIND==='playoffs'?await playoffs():KIND==='injuries'?await injuries():KIND==='lineup'?await lineups():KIND==='lgrade'?await lgrade():KIND==='receipts'||KIND==='reportcard'?await (async()=>{const {wk,season}=await curWeek();return require('./proof.js')[KIND]({page,C,esc,TAGS,ROWCSS,posted,season:season||new Date().getFullYear(),wk});})():KIND==='research'?require('./research.js').build({page,C,esc,TAGS,ROWCSS},posted):KIND==='feature'?feature(+(process.env.IG_FEATURE||wkNo)):['sunday','early','recap','baseline','snap'].includes(KIND)?await require('./sunday.js').build(KIND,{page,C,ageH,esc,posted,TAGS,ROWCSS,AD}):null;
  // owner 2026-12-14: Friday's truth-or-trash vote on this topic (scripts/ig/winners.js tally) opens Monday's tested caption
  if(P&&P.key&&/^(ask|research)-/.test(P.key)&&P.caption){const tg=(STATE.games||{})['truth-'+P.key.replace(/^(ask|research)-/,'')];
    if(tg&&tg.nv>=5){const tr=(tg.tally||{}).trash||0,tu=(tg.tally||{}).truth||0,pc=x=>Math.round(100*x/tg.nv);
      P.caption=`Friday you voted ${tr>=tu?`${pc(tr)}% 🗑️ trash`:`${pc(tu)}% 🔥 truth`} (${tg.nv} votes). Here’s what the data says.\n\n`+P.caption;P.checks.push(C(true,`Friday vote added: ${tg.nv} votes`));}}
  if(!P||P.none){fs.writeFileSync(path.join(OUT,'post.json'),JSON.stringify({none:true,kind:KIND,snap:P&&P.snap||null}));console.log('nothing to post for',KIND);return;}
  /* caption hygiene (owner 2026-12-09: duplicate hashtags read as sloppy): each hashtag once, no triple blank lines */
  if(P&&typeof P.caption==='string'){const seen=new Set();P.caption=P.caption.replace(/#[A-Za-z][A-Za-z0-9_]*/g,t=>{const k=t.toLowerCase();if(seen.has(k))return '';seen.add(k);return t;}).replace(/[ \t]+\n/g,'\n').replace(/\n[ \t]+/g,'\n').replace(/ {2,}/g,' ').replace(/\n{3,}/g,'\n\n').trim();}
  const CTA={proj:'📌 Save this for Sunday, and send it to the friend about to start the wrong guy.',edges:'📌 Save this for Sunday. Send it to your league chat before kickoff.',matchups:'📌 Save this for Sunday. Send it to whoever you play this week.',
    streamers:'📌 Save this for waivers. Send it to the friend with a hole in his lineup.',lineup:'📌 Save this for Sunday. We grade it Tuesday, good or bad.',breakout:'📌 Save this before your league catches on.',playoffs:'📌 Save this for the playoffs.',
    spotlight:'📌 Save this for waivers and trade talks.',devy:'📌 Save this for your devy draft.',injuries:'📌 Save this for Sunday morning.',sunday:'Send this to your league chat before 1 pm.',
    research:'Send this to the person in your league who swears by it.',tested:'Send this to the person in your league who swears by it. Got a take? Comment it and we’ll test it.',startem:'📌 Save this for Sunday. Send it to your league chat before kickoff.',ask:'Send this to the person in your league who swears by it. Got a take? Comment it and we’ll test it.',
    histreel:'Send this to the friend who still talks about this game.',race:'Send this to the friend who drafted one of them.',call:'We post the misses too. Comment a player you want us to grade next.',
    receipts:'Send this to the friend who trusts Sleeper’s projections.',guess:'Send this to the friend who thinks he knows ball.',prime:'Send this to the fan of the other team.',nameteam:'Send this to the friend who thinks he knows ball.',onestat:'Send this to your league chat.',truth:'Send this to the friend with the worst takes.',blind:'Send this to your league chat.',five:'Send this to your league chat.',fan:'Send this to your league chat.',weird:'Send this to your league chat.',league:'Send this to your league chat. You know who you are.',lgrade:'Send this to your league chat. Thursday we post next week’s picks.'};
  if(typeof P.caption==='string'&&CTA[KIND]&&!P.caption.includes(CTA[KIND])){const i=P.caption.search(/\n\n#[A-Za-z]/);P.caption=i>0?P.caption.slice(0,i)+'\n\n'+CTA[KIND]+P.caption.slice(i):P.caption+'\n\n'+CTA[KIND];}
  P.kind=KIND;await addChecks(P);
  if(process.env.IG_DRY){fs.writeFileSync(path.join(OUT,'post.json'),JSON.stringify({dry:true,kind:KIND,key:P.key,ok:P.checks.every(x=>x.ok),checks:P.checks}));console.log('dry run',KIND,P.key,P.checks.filter(x=>!x.ok).map(x=>x.msg).join('; '));return;}
  const images=[];
  // owner 2026-12-07: research and you-ask-we-test topics post as reels (reels2 research scene); the call-for-takes stays a carousel
  if(P&&P.reelData&&(KIND==='research'||KIND==='ask'||KIND==='tested')&&process.env.IG_RESEARCH_CAROUSEL!=='1'){const r=await require('./reels2.js').render('research',P.reelData,OUT);
    P.checks.push(C(!r.over.length,`reel layout fits (${r.over.join(',')||'ok'})`));P.reel=true;P.html=[];}
  // Series posts (owner 2026-12-13 redesign, scripts/ig/series.js): new cover + slides -> a reel shared to the feed (grid cover =
  // the series cover); coverOnly keeps an existing animated reel (history, research) and swaps in the series cover; carousel = images.
  const STORYK=new Set((process.env.IG_STORYK||'news,sunday,early,recap,streamers,spotlight,playoffs,lgrade,edges,matchups,lineup,twins,redraft,reportcard').split(','));
  if(P&&P.series&&!STORYK.has(KIND)){const SS=require('./series.js'),H=SS.slides(P.series),b=await chromium.launch();
    const shot=async(h,f)=>{const pg=await b.newPage({viewport:{width:1080,height:1350}});await pg.setContent(h,{waitUntil:'load'});await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(150);
      const over=await pg.evaluate(()=>{const f=document.querySelector('.foot');return (f&&f.getBoundingClientRect().bottom>1351)||[...document.querySelectorAll('.rw b,.rw small,h1,.foot span')].some(e=>e.scrollWidth>e.clientWidth+2||e.getBoundingClientRect().right>1010);});
      await pg.screenshot({path:f});fs.writeFileSync(f.replace(/\.png$/,'.html'),h);
      if(process.env.IG_TEST==='1'){await pg.evaluate(()=>{document.body.style.zoom='.5';});await pg.setViewportSize({width:540,height:675});console.log(`POSTB64 ${path.basename(f)} `+(await pg.screenshot({type:'jpeg',quality:55})).toString('base64'));}
      await pg.close();return over;};
    if(P.series.coverOnly&&P.reel){const f=path.join(OUT,'cv.png');const o=await shot(H[0],f);P.checks.push(C(!o,o?'series cover runs off the image':'series cover fits'));await SS.pad(b,f,P.series.id,path.join(OUT,'cover.jpg'),'jpeg');}
    else if(!P.series.coverOnly){const pngs=[],bad=[];for(const [i,h] of H.entries()){const f=path.join(OUT,`${i+1}.png`);if(await shot(h,f))bad.push(i+1);pngs.push(f);}
      P.checks.push(C(!bad.length,bad.length?`slide ${bad.join(', ')} runs off the image`:`${H.length} series slides fit`));
      if(P.series.carousel){P._images=pngs;}else{const rr=await SS.toReel(b,OUT,pngs,P.series);P.checks.push(C(rr.seconds>6&&rr.seconds<90,`reel ${rr.seconds.toFixed(1)} s`));P.reel=true;}
      P.html=[];P.reelList=null;}
    await b.close();}
  const LISTK=(process.env.IG_LIST_REELS||'proj,edges,breakout,matchups,playoffs,streamers,lineup').split(',');
  if(P&&P.reelList&&!P.reel&&!STORYK.has(KIND)&&LISTK.includes(KIND)&&process.env.IG_LIST_REELS!=='0'){const r=await require('./reels2.js').render('list',P.reelList,OUT);
    P.checks.push(C(!r.over.length,`reel layout fits (${r.over.join(',')||'ok'})`),C((P.reelList.pages||[]).length>=1,`${(P.reelList.pages||[]).length} reel pages`));P.reel=true;P.html=[];}
  if(P.html&&P.html.length){const b=await chromium.launch();for(const [i,h] of P.html.entries()){const pg=await b.newPage({viewport:{width:1080,height:1350}});await pg.setContent(h,{waitUntil:'load'});
      await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(200);
      const over=await pg.evaluate(()=>[...document.querySelectorAll('.box,.foot,h1')].some(e=>e.getBoundingClientRect().bottom>1350||e.scrollWidth>e.clientWidth+2));
      const clash=await pg.evaluate(()=>{const e=document.querySelector('.ey'),h=document.querySelector('h1');if(!e||!h)return false;const a=e.getBoundingClientRect(),b=h.getBoundingClientRect();return a.bottom>b.top+2;});P.checks.push(C(!clash,clash?'eyebrow runs into the headline':'eyebrow clear of the headline'));P.checks.push(C(!over,over?'something runs off the image':'layout fits the image'));
      const f=path.join(OUT,`${i+1}.png`);await pg.screenshot({path:f});images.push(f);fs.writeFileSync(path.join(OUT,`${i+1}.html`),h);
      if(process.env.IG_TEST==='1'){await pg.evaluate(()=>{document.body.style.zoom='.5';});await pg.setViewportSize({width:540,height:675});console.log(`POSTB64 ${i+1} `+(await pg.screenshot({type:'jpeg',quality:55})).toString('base64'));}
      await pg.close();}await b.close();}
  else if(P.files)for(const [i,f] of P.files.entries()){const t=path.join(OUT,`${i+1}.png`);fs.copyFileSync(f,t);images.push(t);}
  if(P._images)images.push(...P._images);
  // stories (owner 2026-12-13): these kinds no longer go to the feed; each slide becomes a 1080x1920 story frame (max 6)
  if(STORYK.has(KIND)&&images.length&&!P.reel){const SS=require('./series.js'),b=await chromium.launch();const fr=await SS.storyFrames(b,OUT,images);await b.close();images.length=0;images.push(...fr);P.story=true;}
  const post={kind:KIND,game:P.game||null,story:!!P.story,type:P.story?KIND:null,names:P.names||null,verify:P.verify||null,verifyMode:P.verifyMode||null,reel:!!P.reel,hist:P.hist||null,calls:P.calls||null,twins:P.twins||null,lineups:P.lineups||null,lrecord:P.lrecord||null,snap:P.snap||null,announced:P.announced||null,picks:P.picks||null,devy:P.devy||null,nflpicks:P.nflpicks||null,key:P.key||`${KIND}-${now.toISOString().slice(0,10)}`,news:!!P.news,title:P.title,caption:P.caption,images:images.map(f=>path.basename(f)),checks:P.checks,ok:P.checks.every(x=>x.ok)};
  fs.writeFileSync(path.join(OUT,'post.json'),JSON.stringify(post,null,1));console.log(JSON.stringify({...post,caption:post.caption.slice(0,160)+'…'},null,1));})().catch(e=>{console.error(e);process.exit(1);});
