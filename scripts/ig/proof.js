// Accountability posts (owner 2026-12-06 "numbers don't lie, we need to prove it"):
//   receipts   Tuesday carousel: the week's projections RECORDED BEFORE KICKOFF (bt/proj_log, frozen per game by
//              snapshot.yml) graded against Sleeper's final stat lines: Hashmark vs Sleeper average miss (season and week),
//              share of players inside Hashmark's 80% range, and every 2+ point disagreement with Sleeper (who was closer).
//   misses     Tuesday evening story: our 5 biggest misses of that week and what happened (snaps, touchdowns, yards).
//   reportcard first Monday of the month: report.json in one carousel (projections, win-odds calibration, positions with
//              the honest ties, playoff odds, breakout calls, waivers, trade grades).
// All PPR, the scoring the frozen log and the report card grade in. Numbers only; nothing is estimated in prose.
const fs=require('fs'),path=require('path'),zlib=require('zlib');const ROOT=path.join(__dirname,'..','..');
const LOGDIR=process.env.HM_PROJ_LOG||path.join(ROOT,'bt','proj_log');
async function data(n){try{const r=await fetch('https://hashmarkff.com/data/'+n,{signal:AbortSignal.timeout(15000)});if(r.ok)return await r.json();}catch(e){}
  return JSON.parse(fs.readFileSync(path.join(ROOT,'data',n),'utf8'));}
const gz=f=>JSON.parse(zlib.gunzipSync(fs.readFileSync(f)).toString());
let REPO=null;const repoStats=()=>{if(REPO)return REPO;try{REPO=gz(path.join(ROOT,'bt','sleeper_stats.json.gz')).w;}catch(e){REPO={};}return REPO;};
const SCACHE={};
async function stats(season,w,full){const k=`${season}-${w}`;if(!full){const R=repoStats()[k];if(R&&Object.keys(R).length>200)return R;}
  if(SCACHE[k])return SCACHE[k];
  for(const u of [`https://cdn.hashmarkff.com/sleeper/stats/nfl/regular/${season}/${w}`,`https://api.sleeper.app/v1/stats/nfl/regular/${season}/${w}`]){
    try{const r=await fetch(u,{signal:AbortSignal.timeout(60000),cache:'no-store'});if(!r.ok)continue;const j=await r.json();const M={};
      if(Array.isArray(j))for(const o of j)M[o.player_id]=o.stats||o;else Object.assign(M,j);if(Object.keys(M).length>200)return SCACHE[k]=M;}catch(e){}}
  return null;}
// Hashmark's 80% range (index.html E30 + v129 QB top x1.03)
function ev(c,k,m){let s=1;if(m>=k[k.length-1]){s=m/k[k.length-1];m=k[k.length-1];}else if(m<k[0]){s=m/k[0];m=k[0];}
  let j=0;while(j<k.length-2&&m>=k[j+1])j++;const t=(m-k[j])/(k[j+1]-k[j]);return s*((1-t)*c[j]+t*c[j+1]);}
function range(R,pos,m){const e=R.ranges&&R.ranges.model&&R.ranges.model[pos];if(!e||!(m>0))return null;let hi=Math.max(ev(e.q90,e.k,m),m);if(pos==='QB')hi=Math.max(hi*1.03,m);return [ev(e.q10,e.k,m),hi];}
// every frozen week whose games are all final, graded
async function graded(R,season){const SC=await data('sched.json');const fin=w=>{const g=SC.games.filter(x=>x.wk===w);return g.length&&g.every(x=>x.final);};
  const files=fs.existsSync(LOGDIR)?fs.readdirSync(LOGDIR).filter(f=>f.startsWith(season+'-')&&f.endsWith('.json.gz')):[];const W=[];
  for(const f of files.sort((a,b)=>parseInt(a.split('-')[1])-parseInt(b.split('-')[1]))){let d;try{d=gz(path.join(LOGDIR,f));}catch(e){continue;}
    if(!d.p||!fin(d.w))continue;const S=await stats(season,d.w,false);if(!S)continue;const P=await players();const rows=[];
    for(const [id,[hm,sl,fl]] of Object.entries(d.p)){const s=S[id];if(!s||!s.gp)continue;const a=s.pts_ppr||0,p=P&&P[id],pos=(p&&p.position)||null;
      if(!['QB','RB','WR','TE'].includes(pos))continue;const rg=range(R,pos,hm);
      rows.push({id,pos,name:p?`${p.first_name} ${p.last_name}`:id,team:(p&&p.team)||'',hm,sl,a,fl,lo:rg&&rg[0],hi:rg&&rg[1]});}
    if(rows.length<100)continue;const mae=k=>rows.reduce((s,r)=>s+Math.abs(r.a-r[k]),0)/rows.length;
    const dis=rows.filter(r=>Math.abs(r.hm-r.sl)>=2&&Math.abs(r.a-r.hm)!==Math.abs(r.a-r.sl));
    W.push({w:d.w,n:rows.length,hm:mae('hm'),sl:mae('sl'),rows,closer:rows.filter(r=>Math.abs(r.a-r.hm)<Math.abs(r.a-r.sl)).length,
      worse:rows.filter(r=>Math.abs(r.a-r.hm)>Math.abs(r.a-r.sl)).length,inside:rows.filter(r=>r.lo!=null&&r.a>=r.lo&&r.a<=r.hi).length,
      below:rows.filter(r=>r.lo!=null&&r.a<r.lo).length,above:rows.filter(r=>r.lo!=null&&r.a>r.hi).length,ranged:rows.filter(r=>r.lo!=null).length,
      dis,disW:dis.filter(r=>Math.abs(r.a-r.hm)<Math.abs(r.a-r.sl)).length});}
  return W;}
let PL=null;async function players(){if(PL)return PL;for(const u of['https://cdn.hashmarkff.com/sleeper/players/nfl','https://api.sleeper.app/v1/players/nfl']){
  try{const r=await fetch(u,{signal:AbortSignal.timeout(90000)});if(r.ok){PL=await r.json();return PL;}}catch(e){}}
  // offline test only: names/positions from the DynastyProcess id file
  try{const L=fs.readFileSync(path.join(ROOT,'backtest','dl','ids.csv'),'utf8').split('\n');const h=L[0].split(',');const I=k=>h.indexOf(k);PL={};
    for(const l of L.slice(1)){const c=l.split(',');const s=(c[I('sleeper_id')]||'').split('.')[0];if(!s||s==='NA')continue;const n=(c[I('name')]||'').replace(/"/g,'').split(' ');PL[s]={first_name:n[0],last_name:n.slice(1).join(' '),position:c[I('position')],team:c[I('team')]};}
    if(!process.env.IG_TEST)PL=null;return PL;}catch(e){}return null;}
const f2=x=>x.toFixed(2),f1=x=>x.toFixed(1),pct=x=>Math.round(x*100)+'%';
const short=n=>{const p=String(n).split(' ');return p.length>1?p[0][0]+'. '+p.slice(1).join(' '):n;};

async function receipts({page,C,esc,TAGS,ROWCSS,posted,season,wk}){const R=await data('report.json');const W=await graded(R,season);if(!W.length)return null;
  const L=W[W.length-1],key=`receipts-${season}-${L.w}`;if(posted(key)&&!process.env.IG_TEST)return null;
  const N=W.reduce((s,w)=>s+w.n,0),mh=W.reduce((s,w)=>s+w.hm*w.n,0)/N,ms=W.reduce((s,w)=>s+w.sl*w.n,0)/N,won=W.filter(w=>w.hm<w.sl).length;
  const DW=W.reduce((s,w)=>s+w.disW,0),DL=W.reduce((s,w)=>s+w.dis.length-w.disW,0),ins=W.reduce((s,w)=>s+w.inside,0)/W.reduce((s,w)=>s+w.ranged,0);
  const weekWon=L.hm<L.sl,lead=((1-L.hm/L.sl)*100);
  const CSS=ROWCSS+`.rw{height:88px}.rw small{display:block}.rw em{font-style:normal;font-size:40px;font-weight:800}.rw em.g{color:#8E8E93}.rw em.o{color:#FF7A2E}
   .kp{display:flex;justify-content:space-between;padding:8px 0 22px;border-bottom:1px solid #232429;margin-bottom:6px}.kp b{display:block;font-size:62px;font-weight:800;letter-spacing:-.03em}.kp b.g{color:#8E8E93}.kp small{font-size:22px;color:#8E8E93;font-weight:600}
   .hd2{display:flex;justify-content:space-between;font-size:20px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8E8E93;padding:10px 0}`;
  const s1=page(`<div class="ey">Week ${L.w} receipts · recorded before kickoff</div><h1>${weekWon?`Closer than Sleeper<br><span>again.</span>`:`Sleeper won<br><span>week ${L.w}.</span>`}</h1>
   <div class="box" style="top:420px"><div class="kp"><div><b>${f2(L.hm)}</b><small>Hashmark avg miss</small></div><div><b class="g">${f2(L.sl)}</b><small>Sleeper avg miss</small></div><div><b>${pct(L.closer/(L.closer+L.worse))}</b><small>players we were closer on</small></div></div>
   ${[['Season, weeks closer than Sleeper',`since week ${W[0].w} · ${N.toLocaleString('en-US')} players graded`,`${won} of ${W.length}`],
      ['Season average miss',`Hashmark vs Sleeper, points per player`,`${f2(mh)} / ${f2(ms)}`],
      ['Inside our 80% range',`we say 8 in 10; this season`,pct(ins)],
      ['When we disagreed by 2+ pts',`who was closer, this season`,`${DW}-${DL}`]].map(r=>`<div class="rw"><div><b>${r[0]}</b><small>${r[1]}</small></div><em class="o">${r[2]}</em></div>`).join('')}</div>
   <div class="foot">Every projection is saved the moment its game kicks off and never touched again. PPR, players who played. Swipe →</div>`,CSS);
  const s2=page(`<div class="ey">Week by week · recorded before kickoff</div><h1>The full<br><span>record.</span></h1>
   <div class="box" style="top:400px;padding:10px 36px"><div class="hd2"><span>Week</span><span>Hashmark · Sleeper avg miss</span></div>${W.map(w=>`<div class="rw"><div><b>Week ${w.w}</b><small>${w.n} players · ${w.hm<w.sl?'Hashmark closer':'Sleeper closer'}</small></div><em class="${w.hm<w.sl?'o':'g'}">${f2(w.hm)} · ${f2(w.sl)}</em></div>`).join('')}</div>
   <div class="foot">Average miss = points between a player's projection and his real score. Bad weeks stay on the list. The full report card is in the app.</div>`,CSS);
  const pos=['QB','RB','WR','TE'].map(p=>{const r=L.rows.filter(x=>x.pos===p&&x.lo!=null);return {p,n:r.length,i:r.filter(x=>x.a>=x.lo&&x.a<=x.hi).length,b:r.filter(x=>x.a<x.lo).length,h:r.filter(x=>x.a>x.hi).length};});
  const s3=page(`<div class="ey">Week ${L.w} · range check</div><h1>We said 8 in 10.<br><span>It was ${Math.round(L.inside/L.ranged*10*10)/10} in 10.</span></h1>
   <div class="box" style="top:420px;padding:10px 36px"><div class="hd2"><span>Position</span><span>inside · below · above</span></div>${pos.map(x=>`<div class="rw"><div><b>${x.p}</b><small>${x.n} players</small></div><em class="o">${pct(x.i/x.n)} <span style="font-size:26px;color:#8E8E93">· ${x.b} · ${x.h}</span></em></div>`).join('')}
   <div class="rw"><div><b>Season</b><small>${W.reduce((s,w)=>s+w.ranged,0).toLocaleString('en-US')} players since week ${W[0].w}</small></div><em class="o">${pct(ins)}</em></div></div>
   <div class="foot">Every player card in the app shows a likely range. It's built to hold the real score 8 times in 10: a range that held every time would be too wide to help.</div>`,CSS);
  const D=[...L.dis].sort((a,b)=>Math.abs(b.hm-b.sl)-Math.abs(a.hm-a.sl)).slice(0,6);
  const s4=page(`<div class="ey">Week ${L.w} · where we disagreed with Sleeper</div><h1>2+ points apart:<br><span>${L.disW}-${L.dis.length-L.disW} this week.</span></h1>
   <div class="box" style="top:420px;padding:10px 36px"><div class="hd2"><span>Biggest gaps</span><span>Hashmark · Sleeper → real</span></div>${D.map(r=>{const w=Math.abs(r.a-r.hm)<Math.abs(r.a-r.sl);return `<div class="rw"><div><b>${esc(short(r.name))}</b><small>${r.pos} · ${esc(r.team)} · ${w?'Hashmark closer':'Sleeper closer'}</small></div><em class="${w?'o':'g'}">${f1(r.hm)} · ${f1(r.sl)} → ${f1(r.a)}</em></div>`;}).join('')}</div>
   <div class="foot">Season: ${DW}-${DL} when we were 2+ points apart (${pct(DW/Math.max(1,DW+DL))}). Same-number projections prove nothing, so this is the test that counts.</div>`,CSS);
  const checks=[C(L.w>=wk-1||!wk,`graded week ${L.w}, this week ${wk}`),C(L.n>=150,`${L.n} players graded`),C(L.hm>2&&L.hm<9&&L.sl>2&&L.sl<9,`average misses ${f2(L.hm)} / ${f2(L.sl)}`),
    C(L.ranged/L.n>.9,`${L.ranged} of ${L.n} with a range`),C(L.inside+L.below+L.above===L.ranged,'range counts add up'),C(D.length>=3,`${L.dis.length} disagreements`),
    C(won<=W.length&&W.every(w=>w.n>=100),'season tally recounted'),C(Math.abs(mh-ms)<1.5,'season gap plausible')];
  return {key,checks,title:`Week ${L.w} receipts`,html:[s1,s2,s3,s4],weekly:{w:L.w,hm:L.hm,sl:L.sl},
    caption:`Week ${L.w} receipts. ${weekWon?`Hashmark's projections were closer to real scores than Sleeper's again: ${f2(L.hm)} points average miss vs ${f2(L.sl)} (${f1(lead)}% smaller).`:`Sleeper won this one: ${f2(L.sl)} points average miss vs our ${f2(L.hm)}. It stays on the record.`}\n\nSeason since week ${W[0].w}: closer than Sleeper in ${won} of ${W.length} weeks, ${f2(mh)} vs ${f2(ms)}. ${pct(ins)} of players landed inside our 80% range. When we disagreed with Sleeper by 2+ points we were closer ${DW} times, Sleeper ${DL}.\n\nHow this is graded: every projection is saved when its game kicks off and never edited, then compared with Sleeper's own final stat line (PPR, players who played). We post it every Tuesday, good weeks and bad.\n\nFree for your Sleeper leagues. Link in bio.\n\n${TAGS} #fantasyfootballstats`};}

// story: our biggest misses of the latest graded week, with what happened
async function misses({page,C,esc,season,posted,DATE,SLOT}){const R=await data('report.json');const W=await graded(R,season);if(!W.length)return null;const L=W[W.length-1];
  const S=await stats(season,L.w,true);if(!S)return null;const prev=[];for(const w of [L.w-1,L.w-2,L.w-3])if(w>0){const x=await stats(season,w,true);if(x)prev.push(x);}
  const share=(s)=>s&&s.off_snp&&s.tm_off_snp?s.off_snp/s.tm_off_snp:null;
  const M=[...L.rows].filter(r=>r.hm>=8||r.a>=15).sort((a,b)=>Math.abs(b.a-b.hm)-Math.abs(a.a-a.hm)).slice(0,5).map(r=>{const s=S[r.id]||{};const sh=share(s);
    const ps=prev.map(p=>share(p[r.id])).filter(x=>x!=null);const us=ps.length?ps.reduce((a,b)=>a+b,0)/ps.length:null;const td=(s.rush_td||0)+(s.rec_td||0);
    let why;if(r.a<r.hm&&sh!=null&&us!=null&&sh<us-.2)why=`played ${pct(sh)} of snaps (usually ${pct(us)})`;
    else if(r.a>r.hm&&(td>=2||(s.pass_td||0)>=4))why=r.pos==='QB'?`${s.pass_td||0} passing TDs${s.rush_td?`, ${s.rush_td} rushing`:''}`:`${td} touchdowns`;
    else if(r.pos==='QB')why=`${Math.round(s.pass_yd||0)} pass yds, ${s.pass_td||0} TD${s.pass_int?`, ${s.pass_int} INT`:''}${(s.rush_yd||0)>=20?`, ${Math.round(s.rush_yd)} rush yds`:''}`;
    else{const y=Math.round((s.rush_yd||0)+(s.rec_yd||0));why=`${y} yards${s.rec?` on ${s.rec} catch${s.rec>1?'es':''}`:''}${td?`, ${td} TD`:', no TD'}${sh!=null&&us!=null&&Math.abs(sh-us)>=.15?` · ${pct(sh)} of snaps (usually ${pct(us)})`:''}`;}
    return {...r,why,sl:r.sl};});
  if(M.length<5)return null;
  const html=page(`<div class="ey">Week ${L.w} · owning it</div><h1>Our 5 biggest<br><span>misses.</span></h1>
   <div class="box" style="top:640px">${M.map(r=>`<div class="rw" style="height:150px"><div><b>${esc(short(r.name))} <span style="font-size:24px">${r.pos}</span></b><small>${esc(r.why)}</small><small>we said ${f1(r.hm)} · Sleeper ${f1(r.sl)}</small></div><div class="n"><em style="color:${r.a>r.hm?'#FF7A2E':'#8E8E93'}">${f1(r.a)}</em><span>${r.a>r.hm?'+':'−'}${f1(Math.abs(r.a-r.hm))}</span></div></div>`).join('')}</div>
   <div class="note">Week ${L.w}: Hashmark ${f2(L.hm)} vs Sleeper ${f2(L.sl)} average miss. PPR, recorded before kickoff.</div><div class="cta">Full receipts every Tuesday · link in bio</div>`,
   `.rw small{font-size:24px}.box .rw{border-bottom:1px solid #232429}`);
  return {type:'misses',key:`story-${DATE}-${SLOT}`,html,title:`Story: week ${L.w} biggest misses`,checks:[C(M.every(r=>r.why&&!/NaN|undefined/.test(r.why)),'every miss explained from the stat line'),C(Object.keys(S).length>300,'full stat file'),
    C(M.every(r=>Math.abs(r.a-r.hm)>=5),'all five missed by 5+ pts')]};}

// monthly report card (first Monday of the month)
async function reportcard({page,C,esc,TAGS,ROWCSS,posted,season}){const R=await data('report.json');const et=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'long',day:'numeric'}).formatToParts(new Date()).reduce((o,p)=>(o[p.type]=p.value,o),{});
  if(+et.day>7&&!process.env.IG_TEST)return null;const key=`reportcard-${et.year}-${et.month}`;if(posted(key)&&!process.env.IG_TEST)return null;
  const p=R.projections,wo=R.win_odds,rg=R.ranges.coverage,po=R.playoff_odds,bk=((R.signals||{}).breakout_next||{}).new||{},wv=((R.tested||{}).waivers||{}).by_fmt||{},tg=(R.tested||{}).trade_grades||{},lv=R.projections_live||{};
  const W=await graded(R,season);const LN=W.reduce((s,w)=>s+w.n,0),LH=LN?W.reduce((s,w)=>s+w.hm*w.n,0)/LN:null,LS=LN?W.reduce((s,w)=>s+w.sl*w.n,0)/LN:null,LW=W.filter(w=>w.hm<w.sl).length;
  const near=wo.calib.reduce((a,b)=>Math.abs(b.said-.75)<Math.abs(a.said-.75)?b:a);
  const CSS=ROWCSS+`.rw{height:96px}.rw small{display:block}.rw em{font-style:normal;font-size:40px;font-weight:800;color:#FF7A2E}.rw em.g{color:#8E8E93}
   .hd2{display:flex;justify-content:space-between;font-size:20px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#8E8E93;padding:10px 0}`;
  const rows=[['Projections vs Sleeper',`closer in ${p.weeks_beat} of ${p.n_weeks} weeks this season`,`${f2(p.mae_hm)} / ${f2(p.mae_sleeper)}`],
    LN?['Recorded before kickoff',`closer in ${LW} of ${W.length} weeks since week ${W[0].w}`,`${f2(LH)} / ${f2(LS)}`]:null,
    ['Matchup win odds',`games we called at ${pct(near.said)} were won`,pct(near.won),`games we called at ${pct(near.said)} were won ${pct(near.won)} of the time`],
    ['Projection ranges',`built to hold 8 in 10 · ${rg.all.n.toLocaleString('en-US')} players`,pct(rg.all.inside)],
    ['Breakout calls (30%+)',`came true · next-season breakouts, held-out seasons`,pct(bk.calls30_hit||0)],
    ['Waiver adds',`real pts over 3 weeks vs managers' own claims ${f1((wv.redraft||{}).managers_pts||0)}`,`+${f1((wv.redraft||{}).pts||0)}`]].filter(Boolean);
  const s1=page(`<div class="ey">${et.month} report card</div><h1>We grade<br><span>ourselves.</span></h1><div class="box" style="top:400px;padding:10px 36px">${rows.map(r=>`<div class="rw"><div><b>${r[0]}</b><small>${r[1]}</small></div><em>${r[2]}</em></div>`).join('')}</div>
   <div class="foot">Every number is graded on real results, never on games the model was fitted to. Average misses are points per player, Hashmark / Sleeper, PPR. Swipe →</div>`,CSS);
  const H=560,bw=78;const bars=wo.calib.map(c=>`<div class="cb"><div class="cc"><i class="s" style="height:${c.said*H}px"></i><i class="w" style="height:${c.won*H}px"></i></div><span>${Math.round(c.said*100)}</span></div>`).join('');
  const s2=page(`<div class="ey">Matchup win odds · ${wo.n.toLocaleString('en-US')} Sleeper matchups</div><h1>When we say ${pct(near.said)},<br><span>it happens ${pct(near.won)}.</span></h1>
   <div class="box" style="top:420px"><div class="lg"><i class="s"></i>we said<i class="w"></i>it happened</div><div class="ch">${bars}</div><div class="ax">win chance we gave (%)</div></div>
   <div class="foot">Every real Sleeper league matchup this season, grouped by the win chance Hashmark gave before kickoff. Matching bars = honest odds. Picked the favorite ${pct(wo.acc)} of the time.</div>`,
   CSS+`.lg{display:flex;align-items:center;gap:12px;font-size:23px;color:#A1A1A6;font-weight:600}.lg i{width:22px;height:22px;border-radius:6px;margin-left:14px}.lg i:first-child{margin-left:0}i.s{background:#3A3A3F}i.w{background:linear-gradient(0deg,#B8430A,#FF7A2E)}
   .ch{display:flex;justify-content:space-between;align-items:flex-end;height:${H+50}px;margin-top:20px}.cb{display:flex;flex-direction:column;align-items:center;width:${bw}px}.cc{display:flex;gap:6px;align-items:flex-end;height:${H}px}.cc i{width:30px;border-radius:6px 6px 0 0;display:block}
   .cb span{margin-top:12px;font-size:21px;color:#8E8E93;font-weight:700}.ax{text-align:center;font-size:21px;color:#636366;font-weight:600;margin-top:6px}`);
  const BP=p.by_pos||{};const prow=k=>{const b=BP[k],c=rg[k];const g=(1-b.hm/b.sl)*100;return `<div class="rw"><div><b>${k}</b><small>${b.n.toLocaleString('en-US')} player-weeks · ${g<1.5?'basically a tie':`${f1(g)}% smaller misses`} · range held ${pct(c.inside)}</small></div><em class="${g<1.5?'g':''}">${f2(b.hm)} · ${f2(b.sl)}</em></div>`;};
  const weak=Object.keys(BP).filter(k=>(1-BP[k].hm/BP[k].sl)*100<1.5);
  const s3=page(`<div class="ey">By position · this season</div><h1>Where we win.<br><span>Where we don't.</span></h1><div class="box" style="top:420px;padding:10px 36px"><div class="hd2"><span>Position</span><span>Hashmark · Sleeper avg miss</span></div>${['QB','RB','WR','TE'].map(prow).join('')}</div>
   <div class="foot">${weak.length?`${weak.join(' and ')}: we're even with Sleeper, not ahead. We'd rather tell you than hide it.`:'Ahead of Sleeper at every position this season.'} Ranges are built to hold 80%.</div>`,CSS);
  const pcal=((po.playoffs||{}).calibration||[]).filter(x=>['40%-60%','60%-75%','75%-90%'].includes(x.bin)&&x.n>=100);
  const s4=page(`<div class="ey">Everything else we predict</div><h1>The rest of<br><span>the report card.</span></h1><div class="box" style="top:400px;padding:10px 36px">${[
    ...pcal.map(c=>[`Playoff odds ${c.bin.replace('%-','–')}`,`teams we gave ~${pct(c.said)} made the playoffs`,pct(c.made)]),
    tg.said70_won?['Trade grades',`sides we gave ~70% came out ahead · ${(tg.n||0).toLocaleString('en-US')} real trades`,pct(tg.said70_won)]:null,
    ['Waivers, keeper / dynasty',`real pts per add over 3 weeks`,`+${f1((wv.keeper||{}).pts||0)} / +${f1((wv.dynasty||{}).pts||0)}`],
    ['Breakouts called (30%+)',`${(bk.calls30_n||0).toLocaleString('en-US')} calls · base rate ${pct(R.signals.breakout_next.base_rate)}`,pct(bk.calls30_hit||0)]].filter(Boolean).map(r=>`<div class="rw"><div><b>${r[0]}</b><small>${r[1]}</small></div><em>${r[2]}</em></div>`).join('')}</div>
   <div class="foot">Playoff odds: ${(po.leagues_tested||0).toLocaleString('en-US')} real leagues from ${po.seasons_tested}. Trades: real Sleeper trades, held-out season. Full method for every line is in the app's report card.</div>`,CSS);
  const checks=[C(ageH(R.built)<72,'report fresh'),C(p.weeks_beat<=p.n_weeks,'weeks recounted'),C(Math.abs(near.said-.75)<.05&&near.n>=500,`calibration bin ${near.said} n ${near.n}`),C(rg.all.inside>.7&&rg.all.inside<.9,'range coverage plausible'),C(['QB','RB','WR','TE'].every(k=>BP[k]&&rg[k]),'every position graded'),C(pcal.length===3,'playoff calibration bins')];
  return {key,checks,title:`${et.month} report card`,html:[s1,s2,s3,s4],
    caption:`${et.month} report card. Hashmark grades every prediction it makes on real results, and posts the bad with the good.\n\n${rows.map(r=>r[3]?`${r[0]}: ${r[3]}`:`${r[0]}: ${r[2]} (${r[1]})`).join('\n')}\n\nWin odds: across ${wo.n.toLocaleString('en-US')} real Sleeper matchups this season, teams we gave about ${pct(near.said)} won ${pct(near.won)}.\n\nBy position: ${['QB','RB','WR','TE'].map(k=>`${k} ${f2(BP[k].hm)} vs ${f2(BP[k].sl)}`).join(', ')} average miss (Hashmark vs Sleeper, PPR).${weak.length?` ${weak.join(' and ')}: even with Sleeper, not ahead.`:''}\n\nThe full report card, with the method behind every line, is in the app. Free for your Sleeper leagues, link in bio.\n\n${TAGS} #fantasyfootballstats`};}
const ageH=t=>(Date.now()-new Date(t).getTime())/36e5;
module.exports={receipts,misses,reportcard,graded,stats};
