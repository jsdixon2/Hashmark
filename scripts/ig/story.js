// Instagram stories (1080x1920), picked by Eastern day + slot. Same checks as feed posts.
//   am (12:30, Sun 10:15): teaser of today's feed post; Mon/Fri feature spotlight, Tue streamers graded, Sat K/DST streamers.
//   mid (4:30 pm, Mon-Sat): per-day order (MID) of waiver risers / this or that / stat of the week, skipping today's types.
//   pm (7:30): Mon/Thu/Sun night-game edges, Tue biggest misses, Wed/Sat this or that, Fri stat of the week.
//   No repeats: a type runs once a day (spotlight/teaser exempt); players or stats shown in the last days are skipped
//   (state.storynames: this-or-that 6 days, waivers 3, stat 6). Anything without data falls back to a feature spotlight.
// Usage: node scripts/ig/story.js <story|story-am|story-pm|story-<type>> <out dir>   (env IG_STATE, IG_APPDATA)
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const ROOT=path.join(__dirname,'..','..');let [KIND,OUT]=[process.argv[2]||'story',process.argv[3]||'/tmp/ig'];fs.mkdirSync(OUT,{recursive:true});
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));const pc=x=>Math.round(x*100)+'%';
const C=(ok,msg)=>({ok:!!ok,msg});const ageH=t=>(Date.now()-new Date(t).getTime())/36e5;
const STATE=(()=>{try{return JSON.parse(fs.readFileSync(process.env.IG_STATE||'/tmp/ig-state.json','utf8'));}catch(e){return {};}})();
const AD=(()=>{try{return JSON.parse(fs.readFileSync(process.env.IG_APPDATA||'/tmp/appdata.json','utf8'));}catch(e){return null;}})();
async function data(n){try{const r=await fetch('https://hashmarkff.com/data/'+n,{signal:AbortSignal.timeout(15000)});if(r.ok)return await r.json();}catch(e){}return JSON.parse(fs.readFileSync(path.join(ROOT,'data',n),'utf8'));}
// Eastern date/day/hour
const ET=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',hour12:false}).formatToParts(new Date()).reduce((o,p)=>(o[p.type]=p.value,o),{});
const DAY=ET.weekday,DATE=`${ET.year}-${ET.month}-${ET.day}`,HOUR=+ET.hour%24,SLOT=KIND==='story-am'?'am':KIND==='story-pm'?'pm':KIND==='story-mid'?'mid':HOUR<15?'am':'pm';
const MARK=s=>`<svg viewBox="10 10 80 80" width="${s}" height="${s}"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="#F5F5F7"/><rect x="20" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="20" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/></svg>`;
const FONT='data:font/woff2;base64,'+fs.readFileSync(path.join(ROOT,'fonts','inter-latin-wght-normal.woff2')).toString('base64');
const page=(body,extra='')=>`<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:Inter;font-weight:100 900;src:url(${FONT}) format("woff2")}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1920px;font-family:Inter;background:#06070A;color:#F5F5F7;overflow:hidden;position:relative}
.glow{position:absolute;inset:0;background:radial-gradient(70% 35% at 50% 100%,rgba(232,90,12,.24),transparent 70%),radial-gradient(60% 25% at 0% 0%,rgba(232,90,12,.14),transparent 70%)}
.top{position:absolute;left:80px;right:80px;top:250px;display:flex;justify-content:space-between;align-items:center}.wm{display:flex;align-items:center;gap:14px;font-weight:750;font-size:44px;letter-spacing:-.035em}
.ey{position:absolute;left:80px;right:80px;top:350px;font-size:30px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#FF7A2E}
h1{position:absolute;left:80px;right:80px;top:400px;font-weight:800;font-size:84px;letter-spacing:-.045em;line-height:1.02}h1 span{color:#FF7A2E}
.box{position:absolute;left:80px;right:80px;background:#111215;border:2px solid #212227;border-radius:40px;padding:20px 40px}
.rw{display:flex;justify-content:space-between;align-items:center;height:104px;border-bottom:1px solid #232429}.rw:last-child{border:0}.rw b{display:block;font-size:38px;font-weight:800;letter-spacing:-.02em}
.rw small{display:block;font-size:25px;color:#8E8E93;font-weight:600;max-width:640px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rw .n{text-align:right}.rw em{display:block;font-style:normal;font-size:46px;font-weight:800}.rw span{font-size:23px;color:#8E8E93;font-weight:600}
.cta{position:absolute;left:80px;right:80px;bottom:330px;text-align:center;background:linear-gradient(90deg,#D9500B,#FF7A2E);border-radius:999px;padding:28px;font-size:38px;font-weight:800;box-shadow:0 20px 60px rgba(232,90,12,.35)}
.note{position:absolute;left:80px;right:80px;bottom:440px;font-size:26px;line-height:1.4;color:#8E8E93;font-weight:500;text-align:center}${extra}</style></head>
<body><div class="glow"></div><div class="top"><div class="wm">${MARK(46)}hashmark</div></div>${body}</body></html>`;
const posted=k=>!!((STATE.posted||{})[k]);
const scan=h=>{const m=h.replace(/<[^>]+>/g,' ').match(/\b(NaN|undefined|null|Infinity)\b/);return C(!m,m?`text contains "${m[0]}"`:'no NaN/undefined/null in the text');};
const frame=(src,label,cta)=>page(`<div class="ey" style="text-align:center">${esc(label)}</div><div class="ph"><img src="${src}"></div><div class="cta">${esc(cta)}</div>`,
  `.ph{position:absolute;left:150px;right:150px;top:430px;border-radius:36px;overflow:hidden;box-shadow:0 0 0 2px #2c2c30,0 40px 90px rgba(0,0,0,.6),0 0 120px rgba(232,90,12,.2)}.ph img{display:block;width:100%;max-height:1060px;object-fit:cover;object-position:top}`);

// ---------- story types ----------
// Saturday lineup check (owner 2026-12-06): after Friday's final injury report, re-run the injury rule on Thursday's
// lineups (lineup.js). A pick now out / doubtful / questionable-without-practice is swapped for the best eligible player
// for that slot (same projection, same roster cutoff for the waiver lineup); Sleeper's comparison lineup gets the same
// treatment so Tuesday's head to head stays fair. Swaps are saved in state (lineups[key].swaps) for the grade.
async function lucheck(){const LU=require('./lineup.js');if(!AD||!AD.projAll||!AD.status||!AD.kd)return null;
  const L=Object.values(STATE.lineups||{}).find(x=>x.season===AD.season&&x.wk===AD.week);if(!L)return null;
  let RO={pct:{}};try{RO=JSON.parse(fs.readFileSync(path.join(ROOT,'data','rostered.json'),'utf8'));}catch(e){}
  const SC=JSON.parse(fs.readFileSync(path.join(ROOT,'data','sched.json'),'utf8'));const G=SC.games.filter(g=>g.wk===L.wk);
  const open=new Set(G.filter(g=>!g.final&&new Date(`${g.day}T${g.time}:00-05:00`).getTime()>Date.now()).flatMap(g=>[g.a,g.h]));
  const pool=[];for(const x of AD.projAll){if(x.out)continue;const s=AD.status[x.id]||[];pool.push({id:x.id,name:x.name,pos:x.pos,team:x.team,hm:x.hm,sl:x.sl,pct:RO.pct[x.id]||0,inj:s[0]||null,prac:s[5]||null});}
  for(const x of AD.kd)pool.push({...x});const P=Object.fromEntries(pool.map(x=>[x.id,x]));
  const swaps={},proj={},shown=[],flags=[];
  for(const [which,key,ids,cut] of [['best','hm',L.hm.best,null],['waiver','hm',L.hm.waiver,.39],['slbest','sl',L.sl.best,null],['slwaiver','sl',L.sl.waiver,.39]]){
    const cur=[...ids];ids.forEach((id,i)=>{if(!id)return;const x=P[id];const team=(L.proj[id]||[])[4];if(team&&!open.has(team))return;
      const pl=x?LU.play(x):{ok:false,why:'no projection'};if(pl.ok){if(pl.q&&which==='best')flags.push({x,pl});return;}
      const slot=LU.SLOTS[i];const elig=pool.filter(y=>!cur.includes(y.id)&&open.has(y.team)&&LU.play(y).ok&&y[key]>0&&(slot==='FLEX'?['RB','WR','TE'].includes(y.pos):y.pos===slot)&&
        (cut==null||(['K','DEF'].includes(y.pos)?(y.pct||0)<=.49:(y.pct||0)<=cut))).sort((a,b)=>b[key]-a[key]);const n=elig[0];if(!n)return;
      cur[i]=n.id;(swaps[which]=swaps[which]||{})[id]=n.id;proj[n.id]=[n.hm,n.sl,n.name,n.pos,n.team];
      if(which==='best'||which==='waiver')shown.push({which,slot,out:(L.proj[id]||[])[2]||id,why:pl.why||(x&&x.inj)||'out',inn:n.name,team:n.team,p:n.hm});});}
  const row=s=>`<div class="rw"><div><b>${esc(s.inn)}</b><small>${s.which==='best'?'Best':'Waiver'} lineup ${s.slot==='DEF'?'D/ST':s.slot} · replaces ${esc(s.out)} (${esc(s.why)})</small></div><div class="n"><em>${s.p.toFixed(1)}</em><span>proj</span></div></div>`;
  const qrow=f=>`<div class="rw"><div><b>${esc(f.x.name)}</b><small>Questionable · ${f.pl.prac==='FP'?'full':f.pl.prac==='LP'?'limited':'practice not listed'} · players like him play ${Math.round(f.pl.rate*100)}%</small></div><div class="n"><em>${f.x.hm.toFixed(1)}</em><span>proj</span></div></div>`;
  const html=page(`<div class="ey">Week ${L.wk} · lineup check</div><h1>${shown.length?`${shown.length} swap${shown.length>1?'s':''}<br><span>after the injury report.</span>`:'All picks<br><span>expected to play.</span>'}</h1>
    <div class="box" style="top:640px">${shown.slice(0,6).map(row).join('')}${flags.slice(0,shown.length?2:5).map(qrow).join('')}${!shown.length&&!flags.length?'<div class="rw"><div><b>No injury flags</b><small>Every pick in both lineups is fully cleared</small></div></div>':''}</div>
    <div class="note">Thursday’s Hashmark lineups after Friday’s final injury report. Graded Tuesday with these changes.</div><div class="cta">Your lineup, checked · link in bio</div>`);
  return {type:'lucheck',key:`story-lucheck-${L.season}-${L.wk}`,lswap:{key:L.key,swaps,proj},html,title:`Story: week ${L.wk} lineup check (${shown.length} swaps)`,
    checks:[C(!!AD.fresh,'Sleeper statuses fetched fresh'),C(open.size>=16,`${open.size} teams still to play`),...shown.map(s=>C(!!s.inn&&s.p>0,`${s.out} -> ${s.inn} ${s.p}`))]};}

// Late inactives (Sundays 12:26-12:50 ET, after the noon feed post's 12:25 cutoff): roster-worthy players in 1 pm games
// (rostered in 50%+ of sampled Sleeper redraft leagues or projected 8+ on Saturday night) newly ruled out, or questionable
// and now active, that the noon post did not already name. Status straight from Sleeper; next man up from its depth chart.
async function late(){const SNP=(()=>{try{return JSON.parse(fs.readFileSync(process.env.IG_SNAPS||'/tmp/ig-snaps.json','utf8'));}catch(e){return {};}})();
  const S=JSON.parse(fs.readFileSync(path.join(ROOT,'data','sched.json'),'utf8'));const G=S.games.filter(g=>g.day===DATE&&g.when.startsWith('Sun')&&g.time>='12:00'&&g.time<'15:00');if(!G.length)return null;
  const wk=G[0].wk,base=(SNP[`${S.season}-${wk}`]||{}).base;if(!base)return null;const teams=new Set(G.flatMap(g=>[g.a,g.h]));
  let J=null;try{const r=await fetch('https://api.sleeper.app/v1/players/nfl',{signal:AbortSignal.timeout(90000)});if(r.ok)J=await r.json();}catch(e){}if(!J)return null;
  let RO={pct:{}};try{RO=JSON.parse(fs.readFileSync(path.join(ROOT,'data','rostered.json'),'utf8'));}catch(e){}
  const OUTRX=/^(Out|IR|PUP|Sus|NA|Inactive|DNR|COV)/i,QRX=/^(Questionable|Doubtful)/i,said=new Set(((STATE.announced||{})[DATE])||[]);
  const worthy=id=>(RO.pct[id]||0)>=.5||(base.proj[id]&&base.proj[id][0]>=8);const bs=base.status||{};
  const nm=x=>`${x.first_name} ${x.last_name}`;const ids=Object.keys(J).filter(id=>{const x=J[id];return x.team&&teams.has(x.team)&&['QB','RB','WR','TE'].includes(x.position)&&!said.has(id)&&worthy(id);});
  const outs=ids.filter(id=>OUTRX.test(J[id].injury_status||'')&&!(bs[id]&&OUTRX.test(bs[id][0]||''))).slice(0,4);
  const act=ids.filter(id=>!J[id].injury_status&&bs[id]&&QRX.test(bs[id][0]||'')).slice(0,4);if(!outs.length&&!act.length)return null;
  const next=id=>{const x=J[id];return Object.values(J).filter(q=>q.team===x.team&&q.position===x.position&&q.player_id!==id&&q.depth_chart_order&&!OUTRX.test(q.injury_status||'')).sort((a,b)=>a.depth_chart_order-b.depth_chart_order)[0];};
  const pr=id=>base.proj[id]?` · proj ${base.proj[id][0].toFixed(1)}`:'';const rp=id=>RO.pct[id]!=null?` · ${Math.round(RO.pct[id]*100)}% rostered`:'';
  const row=(id,lab)=>{const x=J[id],n=lab==='OUT'?next(id):null;return `<div class="rw"><div><b>${esc(nm(x))}</b><small>${x.position} · ${x.team}${rp(id)}${n?` · next up ${esc(nm(n))}`:pr(id)}</small></div><div class="n"><em style="color:${lab==='OUT'?'#FF7A2E':'#F5F5F7'}">${lab}</em></div></div>`;};
  const html=page(`<div class="ey">Week ${wk} · 1 pm games · late news</div><h1>Before you<br><span>lock lineups.</span></h1>
   <div class="box" style="top:640px">${outs.map(id=>row(id,'OUT')).join('')}${act.map(id=>row(id,'ACTIVE')).join('')}</div>
   <div class="note">Status from Sleeper at ${new Date().toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'}).replace(' PM',' pm').replace(' AM',' am')} ET. Kickoff 1:00 pm.</div><div class="cta">Your lineup, checked · link in bio</div>`);
  const all=[...outs,...act];return {type:'late',key:`story-late-${DATE}-${all.sort().join('-')}`,announced:all,html,
    checks:[C(!!base,`Saturday baseline ${base.t}`),...outs.map(id=>C(OUTRX.test(J[id].injury_status||'')&&teams.has(J[id].team),`${nm(J[id])}: ${J[id].injury_status}, ${J[id].team} plays at 1 pm`)),
      ...act.map(id=>C(!J[id].injury_status&&QRX.test(bs[id][0]),`${nm(J[id])}: was ${bs[id][0]}, now no tag`))],title:`Story: late inactives ${all.map(id=>nm(J[id])).join(', ')}`};}

// owner 2026-12-06 "no redundant content": names (players, stats) shown in a story type in the last N days, from state.storynames
function recent(type,days){const cut=Date.now()-days*864e5;return new Set((STATE.storynames||[]).filter(o=>o.type===type&&o.t*1000>=cut).flatMap(o=>o.names||[]));}
function spotlight(){const L=[];const add=(d,re)=>{const dir=path.join(ROOT,d);if(fs.existsSync(dir))for(const f of fs.readdirSync(dir).filter(f=>re.test(f)).sort())L.push(path.join(dir,f));};
  add('marketing/instagram',/^0[1-6]-.*\.png$/);add('marketing/instagram/drafts',/^\d\d-.*\.png$/);add('marketing/instagram/promo',/^01-promo\.png$/);
  const i=((STATE.spot||0)%L.length+L.length)%L.length,f=L[i];
  return {type:'spotlight',key:`story-${DATE}-${SLOT}`,spot:i+1,html:frame('data:image/png;base64,'+fs.readFileSync(f).toString('base64'),'What hashmark does','Free for your Sleeper leagues · link in bio'),checks:[C(L.length>=6,`${L.length} feature images to rotate`)],title:`Story: spotlight ${path.basename(f)}`};}
function teaser(){const today=Object.entries(STATE.posted||{}).filter(([k,v])=>v&&v.img&&!v.story&&!/^story|^news|^launch/.test(k)&&new Date(v.t*1000).toLocaleDateString('en-CA',{timeZone:'America/New_York'})===DATE).sort((a,b)=>b[1].t-a[1].t)[0];
  if(!today)return null;return {type:'teaser',key:`story-${DATE}-${SLOT}`,html:frame(today[1].img,'New post','Tap our profile for the full post'),checks:[C(/^https:\/\/cdn\.hashmarkff\.com\/ig\//.test(today[1].img),`teases ${today[0]}`)],title:`Story: teaser for ${today[0]}`};}
async function nightEdges(){if(!AD||!AD.edgesAll)return null;const S=await data('sched.json');const night=S.games.filter(g=>g.day===DATE&&g.time>='19:00'&&!g.final);if(!night.length)return null;
  const teams=new Set(night.flatMap(g=>[g.a,g.h]));const E=AD.edgesAll.filter(e=>teams.has(e.team)).slice(0,5);if(E.length<3)return null;const g=night[0];
  const lbl=DAY==='Mon'?'Monday night':DAY==='Thu'?'Thursday night':DAY==='Sun'?'Sunday night':'Tonight';
  const html=page(`<div class="ey">${lbl} · ${esc(g.a)} @ ${esc(g.h)}</div><h1>Tonight’s<br><span>best edges.</span></h1>
   <div class="box" style="top:640px">${E.map(e=>`<div class="rw"><div><b>${esc(e.name)}</b><small>${e.pos} · ${esc(e.team)} ${e.home===false?'@':'vs'} ${esc(e.opp)}${e.why[0]?` · ${esc(e.why[0].replace(/\s*\(#\d+\)/,''))}`:''}</small></div><div class="n"><em>${e.score}</em><span>edge</span></div></div>`).join('')}</div>
   <div class="note">Edge 1–99: Hashmark’s projection vs his season average (50 = his usual week).</div><div class="cta">Your whole lineup's edges · link in bio</div>`);
  return {type:'night',key:`story-${DATE}-${SLOT}`,html,checks:[C(AD.week&&ageH(AD.built)<3,'app numbers pulled within 3 h'),C(E.every(e=>e.score>=1&&e.score<=99),'edge scores 1-99'),C(E.every(e=>teams.has(e.team)),'every player is in tonight’s game')],title:`Story: ${lbl} edges`};}
async function waivers(){if(!AD||!AD.trend)return null;const seen=recent('waivers',3);const T=AD.trend.filter(t=>!seen.has(t.name)).slice(0,5);if(T.length<4)return null;
  const html=page(`<div class="ey">Waiver risers · last 24 hours</div><h1>Sleeper’s most added,<br><span>graded.</span></h1>
   <div class="box" style="top:640px">${T.map(t=>`<div class="rw"><div><b>${esc(t.name)}</b><small>${t.pos} · ${esc(t.team||'FA')} · ${Number(t.adds).toLocaleString('en-US')} adds in 24 h</small></div><div class="n"><em>${t.ros.toFixed(1)}</em><span>pts/wk rest of season</span></div></div>`).join('')}</div>
   <div class="note">Hashmark’s rest-of-season points per week. In your league it ranks every add by lineup points, with the drop and a bid.</div><div class="cta">Your best adds · link in bio</div>`);
  return {type:'waivers',names:T.map(t=>t.name),key:`story-${DATE}-${SLOT}`,html,checks:[C(ageH(AD.built)<3,'app numbers pulled within 3 h'),C(T.every(t=>t.adds>0&&t.ros>=0&&t.ros<40),'adds and projections in range')],title:'Story: waiver risers'};}
function thisOrThat(){if(!AD||!AD.proj)return null;let best=null;const seen=recent('tot',6);const L=AD.proj.filter(x=>x.sl>=10&&!seen.has(x.name));
  for(let i=0;i<L.length;i++)for(let j=i+1;j<L.length;j++){const a=L[i],b=L[j];if(a.pos!==b.pos||Math.abs(a.sl-b.sl)>.8)continue;const d=Math.abs(a.hm-b.hm);if(d>=1.5&&(!best||d>best.d))best={a,b,d};}
  if(!best)return null;const [w,l]=best.a.hm>=best.b.hm?[best.a,best.b]:[best.b,best.a];
  const card=(x,win,top)=>`<div class="pl${win?' w':''}" style="top:${top}px"><small>${x.pos} · ${esc(x.team)} ${x.home===false?'@':'vs'} ${esc(x.opp||'')}</small><b>${esc(x.name)}</b><div class="nums"><div><em>${x.sl.toFixed(1)}</em><span>Sleeper</span></div><div><em class="h">${x.hm.toFixed(1)}</em><span>hashmark</span></div></div></div>`;
  const html=page(`<div class="ey">Start / sit · week ${AD.week}</div><h1>This<br><span>or that?</span></h1>${card(w,1,640)}<div class="or">or</div>${card(l,0,1070)}
   <div class="note">Sleeper has them ${Math.abs(w.sl-l.sl)<.15?'even':'within a point'}. Hashmark starts <b style="color:#fff">${esc(w.name)}</b> by ${best.d.toFixed(1)} points.</div><div class="cta">Every start/sit call · link in bio</div>`,
   `.pl{position:absolute;left:80px;right:80px;background:#111215;border:2px solid #212227;border-radius:40px;padding:34px 40px}.pl.w{border-color:rgba(255,122,46,.6);box-shadow:0 0 60px rgba(232,90,12,.2)}
   .pl small{font-size:26px;color:#8E8E93;font-weight:600}.pl b{display:block;font-size:52px;font-weight:800;letter-spacing:-.03em;margin:6px 0 18px}.nums{display:flex;gap:60px}.nums em{display:block;font-style:normal;font-size:56px;font-weight:800}.nums em.h{color:#FF7A2E}.nums span{font-size:22px;color:#8E8E93;font-weight:700;text-transform:uppercase;letter-spacing:.06em}
   .or{position:absolute;left:0;right:0;top:985px;text-align:center;font-size:34px;font-weight:800;color:#636366;text-transform:uppercase;letter-spacing:.1em}`);
  return {type:'tot',names:[w.name,l.name],key:`story-${DATE}-${SLOT}`,html,checks:[C(ageH(AD.built)<3,'app numbers pulled within 3 h'),C(w.pos===l.pos&&Math.abs(w.sl-l.sl)<=.8&&w.hm-l.hm>=1.5,`${w.name} ${w.hm} vs ${l.name} ${l.hm}, Sleeper ${w.sl} / ${l.sl}`)],title:`Story: ${w.name} or ${l.name}`};}
async function stat(){const R=await data('report.json');const pj=R.projections,wo=R.win_odds,wv=(R.tested||{}).waivers,sg=(R.signals||{}).breakout_next||{};
  const b75=wo&&wo.calib?wo.calib.reduce((a,c)=>Math.abs(c.said-.75)<Math.abs(a.said-.75)?c:a):null;
  const S=[pj&&pj.n_weeks&&[`${pj.weeks_beat}/${pj.n_weeks}`,'weeks this season Hashmark’s projections landed closer to real scores than Sleeper’s.',pj.weeks_beat<=pj.n_weeks],
    b75&&[`${pc(b75.said)} → ${pc(b75.won)}`,`When Hashmark gives a team ${pc(b75.said)}, it wins ${pc(b75.won)} of the time. Checked on ${Number(wo.n).toLocaleString('en-US')} real matchups.`,Math.abs(b75.said-b75.won)<.05],
    wv&&[`+${wv.pts.toFixed(1)}`,`lineup points from Hashmark’s waiver picks over three weeks. Managers’ own claims: +${wv.managers_pts.toFixed(1)}.`,wv.pts>wv.managers_pts],
    sg.new&&sg.new.calls30_hit&&[`${pc(sg.new.calls30_hit)}`,`of players given 30%+ breakout odds really broke out. For everyone else: ${pc(sg.base_rate)}.`,sg.new.calls30_hit>sg.base_rate]].filter(Boolean);
  if(!S.length)return null;const seen=recent('stat',6);let i=Math.floor(Date.now()/6048e5)%S.length;for(let k=0;k<S.length&&seen.has(S[i][0]);k++)i=(i+1)%S.length;if(seen.has(S[i][0]))return null;const [big,txt,ok]=S[i];
  const html=page(`<div class="ey">Stat of the week</div><div class="big">${esc(big)}</div><p class="t">${esc(txt)}</p><div class="note">Graded on seasons the models never saw. Every number is in the app’s report card.</div><div class="cta">See the report card · link in bio</div>`,
   `.big{position:absolute;left:60px;right:60px;top:620px;text-align:center;font-size:190px;font-weight:850;letter-spacing:-.05em;color:#FF7A2E;text-shadow:0 0 80px rgba(232,90,12,.35);white-space:nowrap}.t{position:absolute;left:100px;right:100px;top:900px;text-align:center;font-size:44px;line-height:1.3;font-weight:650}`);
  return {type:'stat',names:[big],key:`story-${DATE}-${SLOT}`,html,checks:[C(ok,`stat holds up: ${big}`),C(ageH(R.built)<72,'report fresh')],title:`Story: stat of the week ${big}`};}

async function graded(){const E=Object.entries(STATE.streamers||{}).map(([k,v])=>({k,...v})).sort((a,b)=>b.week-a.week);
  const S=await data('sched.json');const done=w=>{const g=S.games.filter(x=>x.wk===w);return g.length&&g.every(x=>x.final);};const e=E.find(x=>done(x.week));if(!e)return null;
  let st=null;try{const r=await fetch(`https://cdn.hashmarkff.com/sleeper/stats/nfl/regular/${e.season}/${e.week}`,{signal:AbortSignal.timeout(20000)});if(r.ok)st=await r.json();}catch(x){}
  if(!st)return null;const M={};if(Array.isArray(st))for(const o of st)M[o.player_id]=o.stats||o;else Object.assign(M,st);
  const pts=id=>{const o=M[id];return o&&typeof o.pts_half_ppr==='number'?o.pts_half_ppr:0;};
  const pickIds=new Set(e.picks.map(x=>x.id));const avg={};for(const [pos,ids] of Object.entries(e.pool||{})){const o=ids.filter(i=>!pickIds.has(i)).map(pts);avg[pos]=o.length?o.reduce((a,b)=>a+b,0)/o.length:null;}
  const R=e.picks.map(x=>({...x,pts:pts(x.id),avg:avg[x.pos]})).filter(x=>x.avg!=null);const beat=R.filter(x=>x.pts>x.avg).length;
  // running season record (owner 2026-12-06): every earlier finished streamer week, same grading
  let SB=beat,SN=R.length,SW=1;for(const o of E.filter(x=>x!==e&&x.season===e.season&&x.week<e.week&&done(x.week))){try{const r=await fetch(`https://cdn.hashmarkff.com/sleeper/stats/nfl/regular/${o.season}/${o.week}`,{signal:AbortSignal.timeout(20000)});if(!r.ok)continue;
    const j=await r.json();const N={};if(Array.isArray(j))for(const q of j)N[q.player_id]=q.stats||q;else Object.assign(N,j);const pt=id=>{const q=N[id];return q&&typeof q.pts_half_ppr==='number'?q.pts_half_ppr:0;};
    const pk=new Set(o.picks.map(x=>x.id)),av={};for(const [pos,ids] of Object.entries(o.pool||{})){const z=ids.filter(i=>!pk.has(i)).map(pt);av[pos]=z.length?z.reduce((a,b)=>a+b,0)/z.length:null;}
    const RR=o.picks.filter(x=>av[x.pos]!=null);SB+=RR.filter(x=>pt(x.id)>av[x.pos]).length;SN+=RR.length;SW++;}catch(x){}}
  const top=[...R].sort((a,b)=>(b.pts-b.avg)-(a.pts-a.avg)).slice(0,3),lbl=p=>p==='DEF'?'D/ST':p;
  const html=page(`<div class="ey">Week ${e.week} streamers · graded</div><div class="big">${beat} of ${R.length}</div><p class="t">beat the average player you could have streamed at their position.</p>
   <div class="box" style="top:1080px">${top.map(x=>`<div class="rw"><div><b>${esc(x.name)}</b><small>${lbl(x.pos)} · avg available ${x.avg.toFixed(1)}</small></div><div class="n"><em>${x.pts.toFixed(1)}</em><span>pts</span></div></div>`).join('')}</div>
   ${SW>1?`<div class="note">Season: ${SB} of ${SN} streamer picks (${pc(SB/SN)}) beat the average available player, ${SW} weeks.</div>`:''}<div class="cta">Grading every pick, good weeks and bad · link in bio</div>`,
   `.big{position:absolute;left:60px;right:60px;top:560px;text-align:center;font-size:170px;font-weight:850;letter-spacing:-.05em;color:#FF7A2E;white-space:nowrap}.t{position:absolute;left:100px;right:100px;top:800px;text-align:center;font-size:42px;line-height:1.3;font-weight:650}`);
  return {type:'graded',key:`story-${DATE}-${SLOT}`,html,checks:[C(done(e.week),`week ${e.week} finished`),C(Object.keys(M).length>=300,`${Object.keys(M).length} players in the stat file`),C(R.length>=10,`${R.length} picks graded`),C(R.every(x=>x.pts>=-5&&x.pts<70),'points in range')],title:`Story: week ${e.week} streamers graded ${beat}/${R.length}`};}
async function kdst(){if(!AD||!AD.stream)return null;const st=AD.stream;const K=(st.pos.K||[]).slice(0,3).sort((a,b)=>b.m-a.m),D=(st.pos.DEF||[]).slice(0,3).sort((a,b)=>b.m-a.m);if(K.length<2||D.length<2)return null;
  const S=await data('sched.json');const started=t=>S.games.some(g=>g.wk===st.week&&(g.a===t||g.h===t)&&g.final);const pct2=x=>x<.005?'<1%':Math.round(x*100)+'%';
  const row=x=>`<div class="rw"><div><b>${esc(x.name)}</b><small>${x.home?'vs':'@'} ${esc(x.opp)} · ${pct2(x.pct)} rostered${x.why?' · '+esc(x.why.replace('opponent projected for','opp. proj').replace('team projected for','team proj')):''}</small></div><div class="n"><em>${x.m.toFixed(1)}</em><span>proj</span></div></div>`;
  const html=page(`<div class="ey">Week ${st.week} · last-minute streamers</div><h1>Kicker and<br><span>D/ST for Sunday.</span></h1>
   <div class="box" style="top:640px"><div class="hd">Kickers · under ${Math.round(st.cut.K*100)}% rostered</div>${K.map(row).join('')}</div>
   <div class="box" style="top:1110px"><div class="hd">D/ST · under ${Math.round(st.cut.DEF*100)}% rostered</div>${D.map(row).join('')}</div>`,
   `.hd{font-size:24px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#FF7A2E;margin:10px 0 2px}`);
  return {type:'kdst',key:`story-${DATE}-${SLOT}`,html,checks:[C(AD.week===st.week&&ageH(AD.built)<3,'app numbers pulled within 3 h'),C(st.n>=200,`roster % from ${st.n} leagues`),C([...K,...D].every(x=>x.pct<st.cut[x.pos]&&!started(x.pos==='DEF'?x.team:x.team)),'all under the cutoff and not yet played')],title:'Story: K and D/ST streamers'};}

// comment games (owner 2026-12-14): results from scripts/ig/winners.js (state.shout) that came in since yesterday's story
function winners(){const cut=Date.now()/1000-26*3600;const E=(STATE.shout||[]).filter(e=>e.ready>=cut).slice(-4);if(!E.length)return null;
  const lab=t=>String(t||'').split(':')[0];const rest=t=>String(t||'').split(':').slice(1).join(':').trim();const pct=(a,b)=>Math.round(100*a/Math.max(1,b));
  const card=e=>{let h,b;
    if(e.type==='score'){h=`${lab(e.title)} · ${rest(e.title)}`;b=`Final: ${esc(e.final)}<br><b>@${esc(e.u)}</b> ${e.d===0?'called the exact score':`was closest (off by ${e.d})`}`;}
    else if(e.type==='name'||e.type==='teamyear'||e.type==='year'){h=lab(e.title);b=`It was ${esc(rest(e.title))}.<br><b>@${esc(e.u)}</b> got it first${e.yr?', year included':''}.`;}
    else if(e.type==='vote'){const tr=e.tally.trash||0,tu=e.tally.truth||0;h=`Truth or trash`;b=`“${esc(e.take||rest(e.title))}”<br><b>${tr>=tu?`${pct(tr,e.nv)}% 🗑️ trash`:`${pct(tu,e.nv)}% 🔥 truth`}</b> · ${e.nv} votes`;}
    else if(e.type==='pick'){const top=Object.entries(e.tally).sort((a,b)=>b[1]-a[1])[0];h=lab(e.title);
      b=e.ans?`${pct(e.tally[e.ans]||0,e.nv)}% got it right (${e.ans}).<br><b>Most picked: ${esc(top[0])}</b> · ${e.nv} votes`:`<b>${pct(top[1],e.nv)}% picked ${esc(top[0])}</b> · ${e.nv} votes`;}
    else if(e.type==='order'){const i=e.avg.map((v,j)=>[v,j]).sort((a,b)=>a[0]-b[0])[0][1];h=`Rank the pain · ${esc(rest(e.title))}`;b=`Worst, by your votes:<br><b>${esc((e.items||[])[i]||'#'+(i+1))}</b> · ${e.nv} rankings`;}
    return `<div class="wc"><div class="wh">${esc(h)}</div><div class="wb">${b}</div></div>`;};
  const html=page(`<div class="ey">From the comments</div><h1>You played.<br><span>Here’s how it went.</span></h1><div class="wl">${E.map(card).join('')}</div><div class="cta">New games every day · comment to play</div>`,
   `.wl{position:absolute;left:80px;right:80px;top:600px;display:flex;flex-direction:column;gap:22px}.cta{bottom:250px}.wc{background:#111215;border:2px solid #212227;border-radius:36px;padding:30px 40px}
    .wh{font-size:24px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#FF7A2E;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.wb{font-size:34px;line-height:1.35;font-weight:600;color:#D1D1D6;margin-top:10px}.wb b{color:#F5F5F7}`);
  return {type:'winners',key:`story-winners-${DATE}`,title:'Story: comment game results',html,quiet:true,checks:[C(E.length>=1,`${E.length} results`),C(E.every(e=>e.type!=='pick'&&e.type!=='vote'&&e.type!=='order'||e.nv>=3),'3+ votes behind every tally')]};}

(async()=>{let P=null;const T=KIND.replace(/^story-?/,'');
  const pick={am:{Mon:'spot',Fri:'spot',Tue:'graded',Sat:'kdst'},pm:{Mon:'night',Thu:'night',Sun:'night',Tue:'misses',Wed:'tot',Sat:'tot',Fri:'stat'}};
  if(T==='lineup'){P=await lucheck();if(!P){fs.writeFileSync(path.join(OUT,'post.json'),JSON.stringify({none:true,kind:'story'}));console.log('no lineup to check');return;}}
  if(T==='history'){const T2=await data('teams.json');const open=(T2.games||[]).filter(g=>!g.final);const wk=open.length?Math.min(...open.map(g=>g.wk)):null;
    P=require('./extra.js').history({page,C,esc,STATE,wk,season:T2.season,DATE});if(!P){fs.writeFileSync(path.join(OUT,'post.json'),JSON.stringify({none:true,kind:'story'}));console.log('no history story (no current week)');return;}}
  if(T==='askprompt'){P={type:'askprompt',key:`story-askprompt-${DATE}`,title:'Story: you ask, we test (call for takes)',checks:[C(true,'no numbers')],
    html:page(`<div class="ey">You ask, we test</div><h1>Got a fantasy take?<br><span>We’ll test it.</span></h1>
     <div class="box" style="top:760px;padding:50px 56px"><div style="font-size:40px;line-height:1.45;font-weight:600;color:#D1D1D6">“Never start a rookie in December.”<br>“He always torches that defense.”<br><br>Comment the take you hear every Sunday on our latest post. We run the best ones through real games and post the verdict.</div></div>
     <div class="cta">Comment on our latest post</div>`)};}
  if(T==='winners'){P=winners();if(!P){fs.writeFileSync(path.join(OUT,'post.json'),JSON.stringify({none:true,kind:'story'}));console.log('no comment-game results to share');return;}}
  if(T==='late'){P=await late();if(!P){fs.writeFileSync(path.join(OUT,'post.json'),JSON.stringify({none:true,kind:'story'}));console.log('no late inactives to report');return;}}
  // owner 2026-12-06: no daily cap, but no repeats: the afternoon slot takes a type that neither today's am nor pm story uses
  let type=['spot','teaser','night','waivers','tot','stat','graded','kdst','misses'].includes(T)?T:SLOT==='mid'?null:(pick[SLOT][DAY]||(SLOT==='am'?'teaser':'spot'));
  if(SLOT==='mid'){const used=new Set([...(((STATE.day||{})[DATE]||{}).types||[]),pick.am[DAY]||'teaser',pick.pm[DAY]||'spot']);
    const MID={Mon:['waivers','stat','tot'],Tue:['tot','waivers','stat'],Wed:['stat','waivers','tot'],Thu:['waivers','tot','stat'],Fri:['tot','waivers','stat'],Sat:['stat','waivers','tot']}[DAY]||['waivers','tot','stat'];
    for(const c of [...MID,'spot']){if(used.has(c))continue;const q=c==='waivers'?await waivers():c==='tot'?thisOrThat():c==='stat'?await stat():spotlight();if(q){P=q;type=c;break;}}}
  if(!P)P=type==='misses'?await require('./proof.js').misses({page,C,esc,season:+ET.year-(+ET.month<3?1:0),posted,DATE,SLOT}):type==='graded'?await graded():type==='kdst'?await kdst():type==='teaser'?teaser():type==='night'?await nightEdges():type==='waivers'?await waivers():type==='tot'?thisOrThat():type==='stat'?await stat():null;
  if(!P)P=spotlight();
  P.checks.push(scan(P.html),C(!posted(P.key),`not posted in this slot yet (${P.key})`),C(!(((STATE.day||{})[DATE]||{}).types||[]).includes(P.type)||['spot','spotlight','teaser'].includes(P.type),`no repeat of a story type already posted today (${P.type})`));
  const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});await pg.setContent(P.html,{waitUntil:'load'});await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(400);
  const over=await pg.evaluate(()=>[...document.querySelectorAll('.box,.pl,.cta,.note,h1,.big,.t,.ph')].some(e=>{const r=e.getBoundingClientRect();return r.bottom>1700||e.scrollWidth>e.clientWidth+2;})||(()=>{const l=document.querySelector('.wl'),c=document.querySelector('.cta');return !!(l&&c&&l.getBoundingClientRect().bottom>c.getBoundingClientRect().top-24);})());
  P.checks.push(C(!over,over?'something runs into the bottom of the screen':'layout fits the story safe area'));
  await pg.screenshot({path:path.join(OUT,'1.png')});
  if(process.env.IG_TEST==='1'&&!P.quiet){await pg.evaluate(()=>{document.body.style.zoom='.5';});await pg.setViewportSize({width:540,height:960});const j=await pg.screenshot({type:'jpeg',quality:55});console.log('STORYB64 '+j.toString('base64'));}
  await b.close();
  const post={kind:'story',story:true,quiet:!!P.quiet,type:P.type,names:P.names||null,key:P.key,lswap:P.lswap||null,announced:P.announced||null,hist:P.hist||null,spot:P.spot||null,news:false,title:P.title,caption:'',images:['1.png'],checks:P.checks,ok:P.checks.every(c=>c.ok)};
  fs.writeFileSync(path.join(OUT,'1.html'),P.html||'');fs.writeFileSync(path.join(OUT,'post.json'),JSON.stringify(post,null,1));console.log(JSON.stringify({...post},null,1));})().catch(e=>{console.error(e);process.exit(1);});
