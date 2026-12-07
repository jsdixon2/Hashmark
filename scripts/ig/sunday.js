// Sunday posts (owner 2026-12-06): Sunday is the busiest day.
//   early   8:30 am ET, only when a Sunday game kicks off before noon (London): that game only, never the 1 pm slate
//   sunday  12:00 pm ET every Sunday: 1 pm inactives (waits until Sleeper has processed them), projection movers since
//           Saturday night, best edges, ceilings, floors, game environment
//   recap   after each Sunday slate (early / 1 pm / 4 pm / night) is final: Hashmark vs Sleeper on that slate's players
//   baseline (Sat night) and snap (3:50 pm, 7:55 pm) only store projections for the movers slide and the recaps.
// Snapshots: private R2 hashmark-private/ig/snaps.json -> IG_SNAPS file {"<season>-<wk>":{base|early|s1|s4|sn:{t,proj,status}}}
//   proj {id:[hm, sleeper, lo, hi, out(0/1), team, pos, name]}, status {id:[injury_status, team, pos, depth order, name]}
// Usage from make.js: require('./sunday.js').build(kind, helpers). Gate (cheap, before the browser runs):
//   node scripts/ig/sunday.js gate <kind>   exit 0 = run now, 1 = nothing to do
const fs=require('fs'),path=require('path');const ROOT=path.join(__dirname,'..','..');
const OUTRX=/^(Out|IR|PUP|Sus|NA|Inactive|DNR|COV)/i,QRX=/^(Questionable|Doubtful)/i;
const FIX={WSH:'WAS',LA:'LAR',JAC:'JAX'};
const SLOTS=[['early','early game',t=>t<'12:00'],['s1','1 pm',t=>t>='12:00'&&t<'15:00'],['s4','4 pm',t=>t>='15:00'&&t<'19:00'],['sn','Sunday night',t=>t>='19:00']];
const slotOf=t=>SLOTS.find(s=>s[2](t))[0],slotName=k=>SLOTS.find(s=>s[0]===k)[1];
function et(){const d=process.env.IG_NOW?new Date(process.env.IG_NOW):new Date();
  const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23',weekday:'short'}).formatToParts(d).map(x=>[x.type,x.value]));
  return {date:`${p.year}-${p.month}-${p.day}`,hm:`${p.hour}:${p.minute}`,wd:p.weekday,ms:d.getTime()};}
function sched(){return JSON.parse(fs.readFileSync(path.join(ROOT,'data','sched.json'),'utf8'));}
const kick=g=>new Date(`${g.day}T${g.time}:00-05:00`).getTime()-(isDST(g.day)?36e5:0);
function isDST(day){const d=new Date(day+'T12:00:00Z');const y=d.getUTCFullYear();const nth=(m,n)=>{const x=new Date(Date.UTC(y,m,1));return 1+((7-x.getUTCDay())%7)+7*(n-1);};
  const s=new Date(Date.UTC(y,2,nth(2,2))),e=new Date(Date.UTC(y,10,nth(10,1)));return d>=s&&d<e;}
// the Sunday this run is about (after midnight Monday the recap still belongs to Sunday)
function sunday(){const E=et();const S=sched();let day=E.date;
  const shift=n=>{const d=new Date(E.date+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
  if(E.wd==='Mon'&&E.hm<'04:00')day=shift(-1);if(E.wd==='Sat'&&E.hm>='18:00')day=shift(1);
  const G=S.games.filter(g=>g.day===day&&g.when.startsWith('Sun'));return {E,S,day,G,wk:G.length?G[0].wk:null,season:S.season};}
const started=(g,E)=>g.final||kick(g)<=E.ms;
function snaps(){try{return JSON.parse(fs.readFileSync(process.env.IG_SNAPS||'/tmp/ig-snaps.json','utf8'));}catch(e){return {};}}
function satEdges(){try{const s=JSON.parse(fs.readFileSync(process.env.IG_STATE||'/tmp/ig-state.json','utf8'));const cut=Date.now()-3*864e5;return new Set((s.feednames||[]).filter(o=>o.kind==='edges'&&o.t*1000>=cut).flatMap(o=>o.names||[]));}catch(e){return new Set();}}
function stateP(){try{return JSON.parse(fs.readFileSync(process.env.IG_STATE||'/tmp/ig-state.json','utf8')).posted||{};}catch(e){return {};}}
async function espnFinal(){let j=null;for(const u of['https://cdn.hashmarkff.com/espn/scoreboard','https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard']){
    try{const r=await fetch(u,{signal:AbortSignal.timeout(20000),cache:'no-store'});if(r.ok){j=await r.json();break;}}catch(e){}}
  const fin=new Set(),seen=new Set();for(const e of (j&&j.events)||[]){const c=(e.competitions||[])[0]||{};const done=!!(e.status&&e.status.type&&(e.status.type.completed||e.status.type.state==='post'));
    for(const t of c.competitors||[]){const a=FIX[t.team.abbreviation]||t.team.abbreviation;seen.add(a);if(done)fin.add(a);}}
  return {fin,seen,ok:!!j};}
// which recap is due: the first Sunday slate whose games are all final and that has not been posted
async function recapDue(){const {E,G,wk,season}=sunday();if(!G.length)return null;const P=stateP();const F=await espnFinal();
  for(const [k] of SLOTS){const g=G.filter(x=>slotOf(x.time)===k);if(!g.length)continue;const key=`recap-${season}-${wk}-${k}`;if(P[key])continue;
    const done=g.every(x=>x.final||F.fin.has(x.a)&&F.fin.has(x.h));if(!done)return null;
    // give Sleeper's stat feed a few minutes after the last game ends: wait 3.5 h after the slate's last kickoff
    if(E.ms<Math.max(...g.map(kick))+3.5*36e5)return null;return {k,g,key};}
  return null;}
async function gate(kind){const {E,G}=sunday();if(!G.length)return false;const T=E.hm;
  if(kind==='baseline')return E.wd==='Sat'&&T>='21:00'||E.wd==='Sun'&&T<'06:00';
  if(kind==='early')return E.wd==='Sun'&&T>='08:15'&&T<='09:25'&&G.some(g=>slotOf(g.time)==='early'&&!started(g,E));
  if(kind==='sunday')return E.wd==='Sun'&&T>='11:40'&&T<='12:25'&&G.some(g=>slotOf(g.time)==='s1'&&!started(g,E));
  if(kind==='story-late')return E.wd==='Sun'&&T>='12:26'&&T<='12:52'&&G.some(g=>slotOf(g.time)==='s1'&&!started(g,E));
  if(kind==='snap')return E.wd==='Sun'&&((T>='15:35'&&T<'16:04')||(T>='19:35'&&T<'20:18'));
  if(kind==='recap')return !!(await recapDue());return true;}

async function build(KIND,H){const {page,C,ageH,esc,posted,TAGS,ROWCSS,AD}=H;const {E,S,day,G,wk,season}=sunday();const d=AD();const SN=snaps()[`${season}-${wk}`]||{};
  const fmt=d&&d.rec===1?'PPR':d&&d.rec===0?'standard':'half-PPR';
  if(KIND==='baseline')return {none:true,snap:['base']};
  if(KIND==='snap')return {none:true,snap:E.hm<'17:00'?['s4','sn']:['sn']};
  if(KIND==='recap')return recap(H,{E,day,G,wk,season,SN});
  if(!d||!d.projAll||!d.status||!G.length)return null;
  const early=KIND==='early';const slotG=G.filter(g=>early?slotOf(g.time)==='early':slotOf(g.time)!=='early').filter(g=>!started(g,E));
  const firstG=G.filter(g=>slotOf(g.time)===(early?'early':'s1')&&!started(g,E));if(!firstG.length)return null;
  const live=new Set(slotG.flatMap(g=>[g.a,g.h])),first=new Set(firstG.flatMap(g=>[g.a,g.h]));
  const gameOf=t=>slotG.find(g=>g.a===t||g.h===t);const tlab=t=>{const g=gameOf(t);return g?g.when.replace(/^Sun /,'').replace(':00','').replace(' PM',' pm').replace(' AM',' am'):'';};
  const base=SN.base||null,last=process.env.IG_TEST==='1'||E.hm>=(early?'09:05':'12:12');
  if(E.hm>(early?'09:25':'12:25')&&!process.env.IG_FORCE){console.log('too late for a feed post (latest '+(early?'9:25':'12:25')+' ET)');return null;}
  // ---- inactives (first slate only: the later slates' inactives come out later) ----
  const bs=base?base.status:{},bp=base?base.proj:{};const now=d.status;const P=Object.fromEntries(d.projAll.map(x=>[x.id,x]));
  const Q=Object.keys(bs).filter(id=>first.has(bs[id][1])&&QRX.test(bs[id][0]||''));const changed=Q.filter(id=>!now[id]||(now[id][0]||'')!==(bs[id][0]||''));
  const newOut=Object.keys(now).filter(id=>first.has(now[id][1])&&OUTRX.test(now[id][0]||'')&&!(bs[id]&&OUTRX.test(bs[id][0]||''))&&bp[id]&&bp[id][0]>=5).sort((a,b)=>bp[b][0]-bp[a][0]);
  const resolved=Q.length?changed.length/Q.length>=.6:newOut.length>=2;
  if(!resolved&&!last&&!process.env.IG_FORCE_INACT){console.log(`inactives not processed yet: ${changed.length}/${Q.length} questionable changed, ${newOut.length} new outs`);return null;}
  const showInact=resolved||!!process.env.IG_FORCE_INACT;
  const cleared=Q.filter(id=>now[id]&&!now[id][0]&&bp[id]&&bp[id][0]>=5&&P[id]&&!P[id].out).sort((a,b)=>P[b].hm-P[a].hm);
  const nmOf=id=>(P[id]&&P[id].name)||(now[id]&&now[id][4])||(bp[id]&&bp[id][7])||id;
  const gain=id=>{const t=now[id][1],ps=now[id][2];return d.projAll.filter(x=>x.team===t&&(x.pos===ps||ps==='TE'&&x.pos==='WR'||ps==='WR'&&x.pos==='TE')&&!x.out&&bp[x.id]&&x.hm-bp[x.id][0]>=.8).sort((a,b)=>(b.hm-bp[b.id][0])-(a.hm-bp[a.id][0]))[0]||null;};
  const outs=newOut.slice(0,6).map(id=>({id,name:nmOf(id),pos:now[id][2],team:now[id][1],was:bp[id][0],st:now[id][0],g:gain(id)}));
  // ---- movers since Saturday night ----
  const movers=d.projAll.filter(x=>live.has(x.team)&&!x.out&&bp[x.id]&&!bp[x.id][4]&&Math.max(x.hm,bp[x.id][0])>=6&&Math.abs(x.hm-bp[x.id][0])>=1).map(x=>{const w=bp[x.id][0];
    const why=newOut.find(o=>now[o][1]===x.team);return {...x,was:w,dd:+(x.hm-w).toFixed(1),why:why?`${nmOf(why)} out`:''};}).sort((a,b)=>Math.abs(b.dd)-Math.abs(a.dd)).slice(0,6);
  // ---- edges, ceilings, floors (games not started) ----
  const SAT=satEdges();   // owner 2026-12-06 no repeats: players already in Saturday's edges post are left out
  const edges=(d.edgesAll||[]).filter(x=>live.has(x.team)&&!(P[x.id]&&P[x.id].out)&&!SAT.has(x.name)).slice(0,early?5:7);
  const POS=['QB','RB','WR','TE'];const pool=d.projAll.filter(x=>live.has(x.team)&&!x.out&&x.lo!=null&&x.hi!=null&&x.hm>=(early?4:8));
  const ceil=POS.flatMap(p=>pool.filter(x=>x.pos===p).sort((a,b)=>b.hi-a.hi).slice(0,2)),floor=POS.flatMap(p=>pool.filter(x=>x.pos===p).sort((a,b)=>b.lo-a.lo).slice(0,2));
  // ---- game environment ----
  const env=slotG.map(g=>{const fav=g.sp>=0?g.h:g.a,dog=fav===g.h?g.a:g.h,sp=Math.abs(g.sp||0);const ih=(g.tot||0)/2+(g.sp||0)/2,ia=(g.tot||0)/2-(g.sp||0)/2;
    const out=g.roof&&g.roof!=='dome'&&g.roof!=='closed';const wx=out&&g.wx?[g.wx.w>=15?`wind ${Math.round(g.wx.w)} mph`:'',g.wx.pop>=50?`rain chance ${g.wx.pop}%`:'',g.wx.t<=25?`${Math.round(g.wx.t)}°F`:''].filter(Boolean).join(', '):'';
    return {g,fav,dog,sp,tot:g.tot,ih,ia,wx};}).filter(x=>x.tot);
  const hiTot=[...env].sort((a,b)=>b.tot-a.tot).slice(0,early?1:3),loTot=early?[]:[...env].sort((a,b)=>a.tot-b.tot).slice(0,2),wxG=env.filter(x=>x.wx);
  // ---- slides ----
  const R=(name,sub,num,lab)=>`<div class="rw"><div><b>${esc(name)}</b><small>${sub}</small></div><div class="n"><em>${num}</em><span>${lab}</span></div></div>`;
  const CSS=ROWCSS+`.rw small{display:block;max-width:700px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rw{height:84px}.note{font-size:22px;color:#8E8E93;font-weight:600;padding:14px 0 4px}
   .chips{display:flex;flex-wrap:wrap;gap:10px;padding:10px 0}.chips span{background:#1C1D21;border:1px solid #2C2D33;border-radius:999px;padding:8px 18px;font-size:22px;font-weight:650}
   .cv{font-size:30px;line-height:1.35;font-weight:650;padding:18px 0;border-bottom:1px solid #232429}.cv:last-child{border:0}.cv i{font-style:normal;color:#FF7A2E}`;
  const slate=early?'Early game':'Sunday';const eyb=`Week ${wk} · ${early?`${firstG.map(g=>g.a+' @ '+g.h).join(', ')} · `:''}`;
  const S1=[];const cap=[];
  if(showInact&&(outs.length||cleared.length)){const rows=outs.map(o=>R(o.name,`${o.pos} · ${esc(o.team)} · ${esc(o.st)} · was ${o.was.toFixed(1)}${o.g?` · next up ${esc(o.g.name)} ${bp[o.g.id][0].toFixed(1)} → ${o.g.hm.toFixed(1)}`:''}`,'0','proj now'));
    S1.push(page(`<div class="ey">${eyb}inactives</div><h1>Ruled out<br><span>today.</span></h1>
     <div class="box" style="top:390px;padding:14px 36px">${rows.join('')||'<div class="note">No fantasy-relevant surprises: every player projected 5+ on Saturday night is active.</div>'}
     ${cleared.length?`<div class="note">Questionable, now cleared to play</div><div class="chips">${cleared.slice(0,8).map(id=>`<span>${esc(P[id].name)} ${P[id].hm.toFixed(1)}</span>`).join('')}</div>`:''}</div>
     <div class="foot">${early?'This game':'1 pm games'} only: ${early?'the 1 pm':'4 pm and night'} inactives come out about 90 minutes before those kickoffs. Status from Sleeper at ${E.hm.replace(/^0/,'')} ET; projections are Hashmark’s ${fmt} numbers.</div>`,CSS));
    cap.push(outs.length?`Ruled out today${early?'':' (1 pm games)'}:\n${outs.map(o=>`${o.name} (${o.pos}, ${o.team})${o.g?`: next up ${o.g.name}, ${bp[o.g.id][0].toFixed(1)} → ${o.g.hm.toFixed(1)}`:''}`).join('\n')}`:`No fantasy-relevant surprise inactives${early?'':' in the 1 pm games'}.`);
    if(cleared.length)cap.push(`Questionable, now active: ${cleared.slice(0,8).map(id=>P[id].name).join(', ')}.`);}
  else if(showInact)cap.push(`No fantasy-relevant surprise inactives${early?'':' in the 1 pm games'}: every player projected 5+ on Saturday night is active.`);
  else cap.push(`Sleeper hadn't processed today's inactives when this went out. Any fantasy-relevant late scratches go up in our story before kickoff.`);
  if(movers.length>=3){S1.push(page(`<div class="ey">${eyb}since last night</div><h1>Projections<br><span>on the move.</span></h1>
     <div class="box" style="top:390px;padding:14px 36px">${movers.map(x=>R(x.name,`${x.pos} · ${esc(x.team)} · ${tlab(x.team)} · was ${x.was.toFixed(1)}${x.why?' · '+esc(x.why):''}`,x.hm.toFixed(1),`${x.dd>0?'+':''}${x.dd}`)).join('')}</div>
     <div class="foot">Hashmark’s ${fmt} projection now vs Saturday night, after injury news, inactives and Sleeper’s own updates.</div>`,CSS));
    cap.push(`Biggest projection moves since Saturday night:\n${movers.map(x=>`${x.name} ${x.was.toFixed(1)} → ${x.hm.toFixed(1)}${x.why?` (${x.why})`:''}`).join('\n')}`);}
  if(edges.length>=(early?3:5)){S1.push(page(`<div class="ey">${eyb}best edges</div><h1>${SAT.size?'More edges<br><span>beyond Saturday’s list.</span>':'The best<br><span>matchups left.</span>'}</h1>
     <div class="box" style="top:390px;padding:14px 36px">${edges.map(x=>R(x.name,`${x.pos} · ${esc(x.team)} ${x.home===false?'@':'vs'} ${esc(x.opp)} · ${tlab(x.team)}${x.why[0]?' · '+esc(x.why[0].replace(/\s*\(#\d+\)/,'')):''}`,x.score,'edge')).join('')}</div>
     <div class="foot">Edge 1–99 blends what the defense allows to his position, his team’s implied points, the over/under, weather and form. 50 = average.</div>`,CSS));
    cap.push(`${SAT.size?'More edges beyond Saturday’s list':'Best edges'}: ${edges.map(x=>`${x.name} ${x.score}`).join(', ')}.`);}
  const rng=x=>`${x.pos} · ${esc(x.team)} · ${tlab(x.team)} · proj ${x.hm.toFixed(1)}`;
  if(ceil.length>=6){S1.push(page(`<div class="ey">${eyb}ceilings</div><h1>Need a big week?<br><span>Highest ceilings.</span></h1>
     <div class="box" style="top:390px;padding:10px 36px">${ceil.map(x=>R(x.name,rng(x),x.hi.toFixed(1),'top of range')).join('')}</div>
     <div class="foot">Top of each player’s likely range (8 in 10 scores land inside it, tested on 2025–26 games). Two per position.</div>`,CSS+`.rw{height:72px}`));
    cap.push(`Highest ceilings (top of the likely range): ${ceil.map(x=>`${x.name} ${x.hi.toFixed(1)}`).join(', ')}.`);}
  const envRow=x=>R(`${x.g.a} @ ${x.g.h}`,`${tlab(x.g.h)} · ${x.fav} by ${x.sp} · ${x.g.h} ${x.ih.toFixed(1)}, ${x.g.a} ${x.ia.toFixed(1)} implied${x.wx?' · '+esc(x.wx):''}`,x.tot,'over/under');
  if(env.length&&!early){S1.push(page(`<div class="ey">${eyb}game environment</div><h1>Shootouts,<br><span>slogs and weather.</span></h1>
     <div class="box" style="top:390px;padding:10px 36px"><div class="hd2 g">Highest totals</div>${hiTot.map(envRow).join('')}<div class="hd2 r" style="margin-top:12px">Lowest totals</div>${loTot.map(envRow).join('')}
     ${wxG.length?`<div class="hd2 r" style="margin-top:12px">Weather to watch</div><div class="chips">${wxG.map(x=>`<span>${x.g.a} @ ${x.g.h}: ${esc(x.wx)}</span>`).join('')}</div>`:''}</div>
     <div class="foot">Betting market consensus, not betting advice. Hashmark’s projections already account for the lines and the weather.</div>`,CSS+`.rw{height:76px}`));
    cap.push(`Highest totals: ${hiTot.map(x=>`${x.g.a}-${x.g.h} ${x.tot}`).join(', ')}. Lowest: ${loTot.map(x=>`${x.g.a}-${x.g.h} ${x.tot}`).join(', ')}.${wxG.length?` Weather: ${wxG.map(x=>`${x.g.a}-${x.g.h} ${x.wx}`).join('; ')}.`:''}`);}
  // early game: every fantasy-relevant player in it, Hashmark vs Sleeper
  let board=[];if(early){board=d.projAll.filter(x=>first.has(x.team)&&!x.out&&x.hm>=4).sort((a,b)=>b.hm-a.hm).slice(0,10);
    if(board.length>=4){const e0=env[0];S1.unshift(page(`<div class="ey">${eyb}every starter</div><h1>The early game,<br><span>projected.</span></h1>
     <div class="box" style="top:390px;padding:10px 36px">${board.map(x=>R(x.name,`${x.pos} · ${esc(x.team)} · Sleeper ${x.sl.toFixed(1)}${x.lo!=null?` · likely ${x.lo.toFixed(1)}–${x.hi.toFixed(1)}`:''}`,x.hm.toFixed(1),'Hashmark')).join('')}</div>
     <div class="foot">${e0?`${e0.fav} favored by ${e0.sp}, over/under ${e0.tot}. `:''}Hashmark’s ${fmt} projection is the most likely score; 8 in 10 land inside the likely range.</div>`,CSS+`.rw{height:68px}`));
     cap.unshift(`${board.map(x=>`${x.name} ${x.hm.toFixed(1)} (Sleeper ${x.sl.toFixed(1)})`).join('\n')}`);}}
  const nSl=S1.length;
  const hl=[outs.length?`${outs.length} fantasy-relevant player${outs.length>1?'s':''} ruled out${early?'':' for 1 pm'}`:showInact?'No surprise inactives':'',
    movers[0]?`${movers[0].name} ${movers[0].dd>0?'up':'down'} ${Math.abs(movers[0].dd)} since last night`:'',edges[0]?`Top edge: ${edges[0].name} (${edges[0].score})`:'',
    !early&&hiTot[0]?`Shootout watch: ${hiTot[0].g.a} @ ${hiTot[0].g.h}, ${hiTot[0].tot}`:'',wxG[0]&&!early?`Weather: ${wxG[0].g.a} @ ${wxG[0].g.h}, ${wxG[0].wx}`:''].filter(Boolean).slice(0,5);
  const cover=page(`<div class="ey">Week ${wk} · ${early?'early game':'Sunday'} · ${E.hm.replace(/^0/,'')} ET</div><h1>Final word<br><span>before kickoff.</span></h1>
   <div class="box" style="top:410px;padding:10px 36px">${hl.map(t=>`<div class="cv">${esc(t).replace(/^([^:]+:)/,'<i>$1</i>')}</div>`).join('')}</div>
   <div class="foot">${early?`${firstG.map(g=>g.a+' @ '+g.h).join(', ')} only: the 1 pm slate gets its own post at noon, after those inactives.`:'Everything here is live from the app at the time of posting.'} Swipe →</div>`,CSS);
  const key=`${early?'early':'sunday'}-${season}-${wk}`;const all=[...S1.map(()=>0)];
  const checks=[C(d.week===wk,`app week ${d.week}, schedule week ${wk}`),C(ageH(d.built)<1,`app numbers ${(ageH(d.built)*60).toFixed(0)} min old (max 60)`),C(!!d.fresh,'Sleeper player list fetched fresh for this run'),
    C(!!base,base?`Saturday-night baseline from ${base.t}`:'no Saturday-night baseline saved'),C(firstG.length>0,`${firstG.length} ${early?'early':'1 pm'} game(s), none started`),
    C(nSl>=(early?2:3),`${nSl} slides`),C(true,showInact?`inactives processed: ${changed.length} of ${Q.length} questionable players updated, ${newOut.length} new outs`:`inactives not processed by Sleeper by ${E.hm}: slide left out, late ones go to the story`),
    ...outs.map(o=>C(OUTRX.test(o.st)&&o.was>=5&&first.has(o.team),`${o.name}: ${o.st}, ${o.team} plays ${early?'early':'at 1 pm'}, was ${o.was.toFixed(1)}`)),
    ...movers.map(x=>C(Math.abs(x.hm-x.was-x.dd)<.06&&x.hm<60,`${x.name}: ${x.was} → ${x.hm}`)),
    ...[...ceil,...board].map(x=>C(live.has(x.team)&&!x.out&&x.lo<=x.hm+.01&&x.hm<=x.hi+.01,`${x.name}: ${x.lo}–${x.hi}, proj ${x.hm}`)),
    ...edges.map(x=>C(x.score>=1&&x.score<=99&&live.has(x.team),`${x.name} edge ${x.score}, game not started`)),C(!posted(key),'not posted yet')];
  return {key,checks,title:`Week ${wk} ${early?'early game':'Sunday'}: final word before kickoff`,html:[cover,...S1],snap:early?['early']:['s1','s4','sn'],announced:showInact?[...outs.map(o=>o.id),...cleared.slice(0,8)]:[],
    caption:`Final word before ${early?'the early game':'kickoff'}, week ${wk}.\n\n${cap.join('\n\n')}\n\nProjections are Hashmark's ${fmt} numbers, live from the app at ${E.hm.replace(/^0/,'')} ET. ${early?'The 1 pm slate gets its own post at noon, after those inactives are out.':'4 pm and night inactives come out about 90 minutes before those kickoffs.'} Your own lineup, with the same numbers: link in bio.\n\n${TAGS} #fantasyfootballsunday`};}

async function recap(H,{E,day,G,wk,season,SN}){const {page,C,ageH,esc,posted,TAGS,ROWCSS}=H;const due=await recapDue();if(!due)return null;const {k,g,key}=due;
  const snap=SN[k]||SN.s1||SN.base||null;const teams=new Set(g.flatMap(x=>[x.a,x.h]));
  let st=null,lm=null;for(const u of[`https://cdn.hashmarkff.com/sleeper/stats/nfl/regular/${season}/${wk}`,`https://api.sleeper.app/v1/stats/nfl/regular/${season}/${wk}`]){
    try{const r=await fetch(u,{signal:AbortSignal.timeout(30000),cache:'no-store'});if(r.ok){st=await r.json();lm=r.headers.get('last-modified');break;}}catch(e){}}
  if(!st||!snap)return {key,checks:[C(!!snap,`projection snapshot for the ${slotName(k)} slate`),C(!!st,'Sleeper stat file')],title:`Week ${wk} ${slotName(k)} recap`,html:[],caption:'(missing data)'};
  const M={};if(Array.isArray(st))for(const o of st)M[o.player_id]=o.stats||o;else Object.assign(M,st);
  const rows=Object.entries(snap.proj).map(([id,v])=>({id,hm:v[0],sl:v[1],lo:v[2],hi:v[3],out:v[4],team:v[5],pos:v[6],name:v[7]})).filter(x=>teams.has(x.team)&&!x.out&&x.sl>=5);
  let drop=0;const L=[];for(const x of rows){const o=M[x.id];if(!o||typeof o.pts_half_ppr!=='number'&&!(o.gp>0)){drop++;continue;}L.push({...x,a:+(o.pts_half_ppr||0).toFixed(2)});}
  const mae=f=>L.reduce((s,x)=>s+Math.abs(x.a-f(x)),0)/Math.max(1,L.length);const mh=mae(x=>x.hm),ms=mae(x=>x.sl);
  const closer=L.filter(x=>Math.abs(x.a-x.hm)<Math.abs(x.a-x.sl)).length,rg=L.filter(x=>x.lo!=null&&x.hi!=null),inside=rg.filter(x=>x.a>=x.lo&&x.a<=x.hi).length;
  const dis=L.filter(x=>Math.abs(x.hm-x.sl)>=2).map(x=>({...x,right:Math.abs(x.a-x.hm)<Math.abs(x.a-x.sl)})).sort((a,b)=>Math.abs(b.hm-b.sl)-Math.abs(a.hm-a.sl));
  const disR=dis.filter(x=>x.right).length;const beat=[...L].sort((a,b)=>(b.a-b.hm)-(a.a-a.hm)).slice(0,4),miss=[...L].sort((a,b)=>(a.a-a.hm)-(b.a-b.hm)).slice(0,4);
  const won=mh<ms,nm=slotName(k);const R=(name,sub,num,lab)=>`<div class="rw"><div><b>${esc(name)}</b><small>${sub}</small></div><div class="n"><em>${num}</em><span>${lab}</span></div></div>`;
  const CSS=ROWCSS+`.rw small{display:block;max-width:700px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rw{height:76px}
   .kp{display:flex;justify-content:space-between;padding:10px 0 18px;border-bottom:1px solid #232429;margin-bottom:6px}.kp b{display:block;font-size:56px;font-weight:800;letter-spacing:-.03em}.kp b.g{color:#8E8E93}.kp small{font-size:21px;color:#8E8E93;font-weight:600}`;
  const cover=page(`<div class="ey">Week ${wk} · ${nm} slate · graded</div><h1>${won?'Closer than Sleeper':'Sleeper was closer'}<br><span>on the ${nm} slate.</span></h1>
   <div class="box" style="top:420px"><div class="kp"><div><b>${mh.toFixed(2)}</b><small>Hashmark avg miss</small></div><div><b class="g">${ms.toFixed(2)}</b><small>Sleeper avg miss</small></div><div><b>${closer}/${L.length}</b><small>players closer</small></div></div>
   ${rg.length?R('Inside the likely range',`${inside} of ${rg.length} players · the range is built to hold 8 in 10`,Math.round(100*inside/rg.length)+'%','inside'):''}
   ${dis.length?R('Where we disagreed by 2+',`Hashmark closer on ${disR} of ${dis.length}`,Math.round(100*disR/dis.length)+'%','right'):''}</div>
   <div class="foot">${L.length} players Sleeper projected 5+ in the ${g.map(x=>x.a+'-'+x.h).join(', ')} games. Half-PPR, live stats before NFL corrections. We post this every slate, good or bad. Swipe →</div>`,CSS);
  const s2=dis.length>=3?page(`<div class="ey">Week ${wk} · ${nm} slate · disagreements</div><h1>Hashmark vs Sleeper:<br><span>who was right?</span></h1>
   <div class="box" style="top:390px;padding:10px 36px">${dis.slice(0,8).map(x=>R(x.name,`${x.pos} · ${esc(x.team)} · Hashmark ${x.hm.toFixed(1)} · Sleeper ${x.sl.toFixed(1)}<br>${x.right?'Hashmark closer':'Sleeper closer'}`,x.a.toFixed(1),'scored')).join('')}</div>
   <div class="foot">The biggest gaps between the two projections before kickoff, and what each player really scored.</div>`,CSS):null;
  const s3=page(`<div class="ey">Week ${wk} · ${nm} slate · surprises</div><h1>Beat the projection,<br><span>and missed it.</span></h1>
   <div class="box" style="top:390px;padding:10px 36px"><div class="hd2 g">Beat it</div>${beat.map(x=>R(x.name,`${x.pos} · ${esc(x.team)} · projected ${x.hm.toFixed(1)}`,x.a.toFixed(1),'scored')).join('')}
   <div class="hd2 r" style="margin-top:12px">Missed it</div>${miss.map(x=>R(x.name,`${x.pos} · ${esc(x.team)} · projected ${x.hm.toFixed(1)}`,x.a.toFixed(1),'scored')).join('')}</div>
   <div class="foot">Real half-PPR points vs Hashmark’s projection before kickoff.</div>`,CSS);
  const ageM=lm?ageH(lm)*60:null;
  const checks=[C(true,`${g.length} ${nm} game(s) final (ESPN)`),C(!!SN[k],SN[k]?`projections saved before the ${nm} kickoffs (${snap.t})`:`no ${nm} snapshot: used an earlier one (${snap.t})`),
    C(L.length>=(k==="s1"?40:10),`${L.length} players graded (${drop} without a stat line)`),C(drop<=Math.max(3,L.length*.15),`${drop} projected players without a stat line`),
    C(ageM==null||ageM<30,`stat file updated ${ageM==null?'?':ageM.toFixed(0)} min ago`),C(L.every(x=>x.a>-6&&x.a<70),'points in range'),C(mh>0&&mh<15&&ms>0&&ms<15,`average misses ${mh.toFixed(2)} / ${ms.toFixed(2)}`),
    C(closer<=L.length&&inside<=rg.length,'counts recounted'),C(!posted(key),'not posted yet')];
  return {key,checks,title:`Week ${wk} ${nm} slate graded`,html:[cover,...(s2?[s2]:[]),s3],calls:dis.slice(0,12).map(x=>({wk,name:x.name,pos:x.pos,team:x.team,slate:`${nm} slate`,hm:x.hm,sl:x.sl,a:x.a,right:x.right})),
    caption:`Week ${wk}, ${nm} slate, graded: ${won?'Hashmark closer than Sleeper':'Sleeper closer than Hashmark this time'}.\n\nAverage miss per player: Hashmark ${mh.toFixed(2)}, Sleeper ${ms.toFixed(2)} (${L.length} players Sleeper projected 5+). Hashmark was closer on ${closer} of them.${rg.length?` ${inside} of ${rg.length} landed inside Hashmark's likely range (built to hold 8 in 10).`:''}${dis.length?`\n\nWhere the two disagreed by 2+ points, Hashmark was closer ${disR} of ${dis.length} times.`:''}\n\nBeat the projection: ${beat.map(x=>`${x.name} ${x.a.toFixed(1)} (proj ${x.hm.toFixed(1)})`).join(', ')}.\nMissed it: ${miss.map(x=>`${x.name} ${x.a.toFixed(1)} (proj ${x.hm.toFixed(1)})`).join(', ')}.\n\nHalf-PPR, live stats before NFL stat corrections. We grade every slate, good or bad. Link in bio.\n\n${TAGS} #fantasyfootballsunday`};}

module.exports={build,gate,sunday,slotOf};
if(require.main===module&&process.argv[2]==='gate')gate(process.argv[3]).then(ok=>{console.log('gate',process.argv[3],ok?'run':'skip');process.exit(ok?0:1);}).catch(e=>{console.error(e);process.exit(1);});
