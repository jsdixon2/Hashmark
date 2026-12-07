// Content added 2026-12-06 (owner "lets go with your suggestions"):
//   history  weekly story (Wed 9 pm ET): "This week in fantasy history" from data/history.json (scripts/build_history.py)
//   twins    monthly carousel (2nd Monday): this season's top per-game lines matched to the closest seasons since 1999
//            (data/tm.json), and what those twins scored the next year
//   redraft  monthly carousel (3rd Monday): a past rookie class re-drafted by today's dynasty market vs where it went in
//            real Sleeper superflex rookie drafts (bt/leagues.json.gz)
//   race     weekly reel (Tuesday): cumulative PPR leaders racing week by week (Sleeper stat lines), video + cover
// Each builder returns {key,html[],checks,title,caption} like make.js (race returns {reel:true,...}).
const fs=require('fs'),path=require('path'),zlib=require('zlib');const ROOT=path.join(__dirname,'..','..');
const ord=n=>{const s=['th','st','nd','rd'],v=n%100;return n+(s[(v-20)%10]||s[v]||s[0]);};
const ET=()=>new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).reduce((o,p)=>(o[p.type]=p.value,o),{});
const rj=f=>JSON.parse(fs.readFileSync(path.join(ROOT,f),'utf8'));
const POS4=['QB','RB','WR','TE'];
async function seasonStats(stats,season,lastW){const W=[];for(let w=1;w<=lastW;w++){const M=await stats(season,w);if(!M)return null;W.push(M);}return W;}

/* ---------- history (story) ---------- */
function history({page,C,esc,STATE,wk,season,DATE}){if(!wk)return null;let H;try{H=rj('data/history.json');}catch(e){return null;}
  const L=H.weeks[String(wk)];if(!L||!L.length)return null;const col=k=>H.cols.indexOf(k),used=new Set(STATE.hist||[]);
  const id=g=>`${g[0]}|${wk}|${g[1]}`;const i=L.findIndex(g=>!used.has(id(g)));if(i<0)return null;const g=L[i],v=k=>g[col(k)];
  const recs=Object.entries(H.records).filter(([k,r])=>k!=='fantasy_points_ppr'&&r.season===g[0]&&r.week===wk&&r.names.includes(g[1])&&v(k)===r.v);
  const recLine=recs.length?`The most ${recs[0][1].label} in any regular-season game since ${H.first}${recs[0][1].names.length>1?' (tied)':''}.`:`Week ${wk}’s ${i===0?'biggest':ord(i+1)+'-biggest'} fantasy game since ${H.first}, out of every QB, RB, WR and TE game that week.`;
  const lines=g[2]==='QB'?[['Passing yards',v('passing_yards')],['Passing TDs',v('passing_tds')],['Rushing yards',v('rushing_yards')],['Rushing TDs',v('rushing_tds')]]:
    g[2]==='RB'?[['Carries',v('carries')],['Rushing yards',v('rushing_yards')],['Total TDs',v('rushing_tds')+v('receiving_tds')],['Catches',v('receptions')]]:[['Catches',v('receptions')],['Yards',v('receiving_yards')],['Touchdowns',v('receiving_tds')]];
  const head=recs.length&&recs[0][0]==='receptions'?`catches ${v('receptions')} passes.`:recs.length&&/yards/.test(recs[0][1].label)?`${v(recs[0][0])} ${recs[0][1].label}.`:(g[2]==='QB'?`${v('passing_yards')} pass yds, ${v('passing_tds')+v('rushing_tds')} TD.`:g[2]==='RB'?`${v('rushing_yards')+v('receiving_yards')} yards, ${v('rushing_tds')+v('receiving_tds')} TD.`:`${v('receptions')} catches, ${v('receiving_yards')} yds.`);
  const others=L.filter((x,j)=>j!==i).slice(0,2);
  const html=page(`<div class="ey">This week in fantasy history · Week ${wk}</div><h1>${g[0]}: ${esc(g[1])}<br><span>${esc(head)}</span></h1>
   <div class="box" style="top:720px;padding:44px 56px"><div class="hb">${g[5].toFixed(1)}</div><div class="hs">PPR points · ${esc(g[2])}, ${esc(g[3])} vs ${esc(g[4])}</div>
   <div style="margin-top:26px">${lines.filter(x=>x[1]>0||x[0]==='Touchdowns').slice(0,3).map(([a,b])=>`<div class="ln"><span>${a}</span><b>${b}</b></div>`).join('')}</div></div>
   <div class="note2">${esc(recLine)}</div>
   <div class="box" style="top:1470px;padding:8px 56px">${others.map(x=>`<div class="ln"><span>${x[0]} · ${esc(x[1])} (${x[2]})</span><b>${x[5].toFixed(1)}</b></div>`).join('')}</div>`,
   `.hb{font-size:200px;font-weight:850;letter-spacing:-.05em;line-height:1;color:#FF7A2E}.hs{font-size:32px;font-weight:650;color:#C7C7CC;margin-top:8px}
    .ln{display:flex;justify-content:space-between;font-size:32px;font-weight:600;padding:18px 0;border-bottom:1px solid #232429}.ln:last-child{border:0}.ln span{color:#8E8E93}
    .note2{position:absolute;left:96px;right:96px;top:1330px;font-size:30px;line-height:1.35;font-weight:650;color:#D1D1D6}`);
  return {type:'history',key:`story-history-${season}-w${wk}`,hist:[id(g)],html,title:`Story: this week in history, week ${wk} (${g[0]} ${g[1]})`,
    checks:[C(g[5]>20&&g[5]<80,`${g[5]} PPR points`),C(H.games>100000,`${H.games} games in the history file (${H.first}-${H.last})`),C(!used.has(id(g)),'not used before')]};}

/* ---------- history as a reel (owner 2026-12-07: content that can be a reel is a reel; replaces the Wednesday story) ---------- */
async function histreel({C,STATE,wk,season,OUT,TAGS,posted}){if(!wk)return null;let H;try{H=rj('data/history.json');}catch(e){return null;}
  const key=`histreel-${season}-w${wk}`;if(posted(key)&&!process.env.IG_TEST)return null;
  const L=H.weeks[String(wk)];if(!L||!L.length)return null;const col=k=>H.cols.indexOf(k),used=new Set(STATE.hist||[]);
  const id=g=>`${g[0]}|${wk}|${g[1]}`;const i=L.findIndex(g=>!used.has(id(g)));if(i<0)return null;const g=L[i],v=k=>g[col(k)];
  const recs=Object.entries(H.records).filter(([k,r])=>k!=='fantasy_points_ppr'&&r.season===g[0]&&r.week===wk&&r.names.includes(g[1])&&v(k)===r.v);
  const pos=g[2];let big,bigLabel,rows;
  if(pos==='QB'){big=v('passing_tds')+v('rushing_tds');bigLabel='touchdowns';rows=[['Passing yards',v('passing_yards'),0],['Rushing yards',v('rushing_yards'),0],['PPR points',g[5],1]];}
  else if(pos==='RB'){big=v('rushing_yards')+v('receiving_yards');bigLabel='yards from scrimmage';rows=[['Carries',v('carries'),0],['Touchdowns',v('rushing_tds')+v('receiving_tds'),0],['PPR points',g[5],1]];}
  else{big=v('receptions');bigLabel='catches';rows=[['Receiving yards',v('receiving_yards'),0],['Touchdowns',v('receiving_tds'),0],['PPR points',g[5],1]];}
  if(recs.length&&recs[0][0]==='receiving_yards'){big=v('receiving_yards');bigLabel='receiving yards';rows=[['Catches',v('receptions'),0],['Touchdowns',v('receiving_tds'),0],['PPR points',g[5],1]];}
  if(recs.length&&recs[0][0]==='rushing_yards'){big=v('rushing_yards');bigLabel='rushing yards';rows=[['Carries',v('carries'),0],['Touchdowns',v('rushing_tds')+v('receiving_tds'),0],['PPR points',g[5],1]];}
  const fact=recs.length?`The most ${recs[0][1].label} in any regular-season game since ${H.first}${recs[0][1].names.length>1?' (tied)':''}.`:`Week ${wk}’s ${i===0?'biggest':ord(i+1)+'-biggest'} fantasy game since ${H.first}.`;
  const d={wk,year:g[0],name:g[1],pos,team:g[3],opp:g[4],big,bigLabel,rows,fact};const r=await require('./reels2.js').render('history',d,OUT);
  const checks=[C(g[5]>20&&g[5]<80,`${g[5]} PPR points`),C(H.games>100000,`${H.games} games in the history file`),C(!used.has(id(g)),'game not used before'),C(!r.over.length,`layout fits (${r.over.join(',')||'ok'})`)];
  return {key,reel:true,hist:[id(g)],checks,html:[],title:`This week in fantasy history: week ${wk}, ${g[0]} ${g[1]}`,
    caption:`This week in fantasy history: Week ${wk}, ${g[0]}. ${g[1]} (${pos}, ${g[3]}) vs ${g[4]}: ${big} ${bigLabel}, ${rows.map(r=>`${r[2]?(+r[1]).toFixed(1):r[1]} ${r[0].replace(/^PPR/,'PPR').toLowerCase().replace('ppr','PPR')}`).join(', ')}.\n\n${fact}\n\nStats: nflverse (CC-BY 4.0), every regular-season game since ${H.first}.\n\n${TAGS}`};}

/* ---------- the one big call (Mondays, from Sunday's recap disagreements saved in state.calls) ---------- */
async function call({C,STATE,OUT,TAGS,posted}){const et=ET();const y=new Date(Date.UTC(+et.year,+et.month-1,+et.day)-864e5).toISOString().slice(0,10);
  const day=process.env.IG_CALLDAY||y,rows=((STATE.calls||{})[day])||[];const key=`call-${day}`;if(posted(key)&&!process.env.IG_TEST)return null;if(!rows.length)return null;
  const x=rows.slice().sort((a,b)=>Math.abs(b.hm-b.sl)-Math.abs(a.hm-a.sl))[0];const R=rows.filter(r=>r.right).length;
  const d={wk:x.wk,name:x.name,pos:x.pos,team:x.team,slate:x.slate,hm:x.hm,sl:x.sl,a:x.a,right:Math.abs(x.a-x.hm)<Math.abs(x.a-x.sl),
    foot:`Across Sunday’s 2+ point disagreements we were closer on ${R} of ${rows.length}.`};
  const r=await require('./reels2.js').render('call',d,OUT);
  const checks=[C(Math.abs(x.hm-x.sl)>=2,`gap ${Math.abs(x.hm-x.sl).toFixed(1)} pts`),C(x.a>-6&&x.a<70,`scored ${x.a}`),C(d.right===!!x.right,'verdict matches the recap'),C(!r.over.length,`layout fits (${r.over.join(',')||'ok'})`)];
  return {key,reel:true,checks,html:[],title:`The one big call: ${x.name}, week ${x.wk}`,
    caption:`The one big call from Sunday: ${x.name} (${x.pos}, ${x.team}).\n\nSleeper projected ${x.sl.toFixed(1)}. Hashmark projected ${x.hm.toFixed(1)}. He scored ${x.a.toFixed(1)} (half-PPR).\n\n${d.right?'Hashmark was closer.':'Sleeper was closer this time.'} Across Sunday’s 2+ point disagreements, Hashmark was closer on ${R} of ${rows.length}. We post every one, wins and losses.\n\n${TAGS}`};}

/* ---------- twins ---------- */
async function twins({page,C,esc,TAGS,ROWCSS,posted,players,stats,season,wk,STATE}){const et=ET(),d=+et.day;if(!process.env.IG_TEST&&(d<8||d>14))return null;
  const key=`twins-${et.year}-${et.month}`;if(posted(key)&&!process.env.IG_TEST)return null;if(!wk||wk<7)return null;
  const P=await players(),Wk=await seasonStats(stats,season,wk-1);if(!Wk)return null;const T=rj('data/tm.json'),cols=T.cols;
  const mp={rec_tgt:'tgt',rec:'rec',rec_yd:'wyd',rec_td:'wtd',rush_att:'car',rush_yd:'ryd',rush_td:'rtd',pass_yd:'pyd',pass_td:'ptd',pass_int:'int'};
  const cur={};Wk.forEach(M=>{for(const [id,v] of Object.entries(M)){if(!v||!v.gp||!P[id]||!POS4.includes(P[id].position))continue;const c=cur[id]=cur[id]||{g:0,pts:0};c.g++;c.pts+=v.pts_ppr||0;for(const [a,b] of Object.entries(mp))c[b]=(c[b]||0)+(v[a]||0);}});
  const H={};for(const [k,rows] of Object.entries(T.T)){const y=+k.split('|')[1];for(const r of rows){const o=H[r[0]+'|'+y]=H[r[0]+'|'+y]||{p:r[0],y,g:0,pts:0};cols.forEach((c,i)=>{if(i===0)return;if(c==='pts10')o.pts+=r[i]/10;else o[c]=(o[c]||0)+r[i];});}}
  const per=(o,f)=>(o[f]||0)/Math.max(1,o.g),F={QB:['pyd','ptd','int','car','ryd','rtd','pts'],RB:['car','ryd','rtd','tgt','rec','wyd','wtd','pts'],WR:['tgt','rec','wyd','wtd','pts'],TE:['tgt','rec','wyd','wtd','pts']};
  const rank={};for(const pos of POS4){const by={};for(const o of Object.values(H))if(T.P[o.p][1]===pos)(by[o.y]=by[o.y]||[]).push(o);for(const L of Object.values(by))L.sort((a,b)=>b.pts-a.pts).forEach((o,i)=>rank[o.p+'|'+o.y]=i+1);}
  const nm=id=>`${P[id].first_name} ${P[id].last_name}`;const done=new Set(STATE.twins||[]);
  const cand=Object.entries(cur).filter(([id,c])=>c.g>=6&&!done.has(id)).map(([id,c])=>({id,c,pos:P[id].position,ppg:c.pts/c.g})).sort((a,b)=>b.ppg-a.ppg);
  const pick=[];for(const x of cand){if(pick.length<2&&!pick.some(p=>p.pos===x.pos))pick.push(x);}if(pick.length<2)return null;
  const match=x=>{const fs_=F[x.pos],pool=Object.values(H).filter(o=>T.P[o.p][1]===x.pos&&o.g>=8&&o.y<T.last&&T.P[o.p][0]!==nm(x.id));
    const mu={},sd={};for(const f of fs_){const v=pool.map(o=>per(o,f));mu[f]=v.reduce((a,b)=>a+b,0)/v.length;sd[f]=Math.sqrt(v.reduce((a,b)=>a+(b-mu[f])**2,0)/v.length)||1;}
    const q={};for(const f of fs_)q[f]=f==='pts'?x.ppg:per(x.c,f);
    const dist=o=>fs_.reduce((s,f)=>s+(f==='pts'?2:1)*((per(o,f)-q[f])/sd[f])**2,0);
    return pool.map(o=>({o,d:dist(o)})).sort((a,b)=>a.d-b.d).slice(0,4).map(({o})=>{const nx=H[o.p+'|'+(o.y+1)];return {name:T.P[o.p][0],y:o.y,ppg:o.pts/o.g,rk:rank[o.p+'|'+o.y],nppg:nx&&nx.g>=4?nx.pts/nx.g:null,nrk:nx&&nx.g>=4?rank[o.p+'|'+(o.y+1)]:null};});};
  const line=(x)=>{const c=x.c,g=c.g,f=(k,d=1)=>((c[k]||0)/g).toFixed(d);return x.pos==='QB'?[`${Math.round(c.pyd/g)} pass yds`,`${f('ptd')} pass TD`,`${Math.round(c.ryd/g)} rush yds`]:x.pos==='RB'?[`${f('car')} carries`,`${Math.round(c.ryd/g)} rush yds`,`${f('rec')} catches`,`${Math.round(c.wyd/g)} rec yds`,`${(((c.rtd||0)+(c.wtd||0))/g).toFixed(1)} TD`]:[`${f('tgt')} targets`,`${f('rec')} catches`,`${Math.round(c.wyd/g)} yds`,`${f('wtd')} TD`];};
  const CSS=ROWCSS+`.big{font-size:120px;font-weight:850;letter-spacing:-.05em;line-height:1;color:#FF7A2E}.sl{display:flex;gap:14px;flex-wrap:wrap;margin-top:18px}.sl span{background:#1C1D21;border-radius:14px;padding:8px 14px;font-size:24px;font-weight:650;color:#D1D1D6}
   .rw{height:auto;padding:14px 0}.rw b{font-size:32px}.nx{display:flex;justify-content:space-between;align-items:center;margin-top:8px}.nx div{font-size:28px;line-height:1.35;font-weight:600;color:#D1D1D6}.nx em{font-style:normal;font-size:60px;font-weight:850;color:#FF7A2E}`;
  const S=pick.map(x=>({...x,tw:match(x)}));const avgN=x=>{const n=x.tw.filter(t=>t.nppg!=null);return n.length?n.reduce((s,t)=>s+t.nppg,0)/n.length:null;};
  const slide=x=>{const a=avgN(x),t0=x.tw[0];return page(`<div class="ey">Historical twins · ${x.pos} · ${esc(P[x.id].team||'')}</div><h1 style="font-size:64px">${esc(nm(x.id))}’s ${season}<br><span>looks like ${esc(t0.name)}, ${t0.y}.</span></h1>
   <div class="box" style="top:400px;padding:28px 40px"><div class="hd2 g">${season} per game (${x.c.g} games)</div><div style="display:flex;align-items:baseline;gap:18px"><div class="big">${x.ppg.toFixed(1)}</div><div style="font-size:30px;color:#8E8E93;font-weight:650">PPR points</div></div><div class="sl">${line(x).map(s=>`<span>${s}</span>`).join('')}</div></div>
   <div class="box" style="top:735px;padding:10px 40px"><div class="hd2 r" style="margin-top:8px">Closest seasons since ${T.first} · that year → next year</div>${x.tw.map(t=>`<div class="rw"><div><b>${esc(t.name)} ${t.y}</b><small>${t.ppg.toFixed(1)} PPG · ${x.pos}${t.rk}</small></div><div class="n"><em>${t.nppg!=null?t.nppg.toFixed(1):'–'}</em><span>${t.nrk?`${x.pos}${t.nrk} next year`:'did not play'}</span></div></div>`).join('')}
   ${a!=null?`<div class="nx" style="border-top:1px solid #232429;padding-top:16px"><div>His twins’ next season,<br>on average</div><em>${a.toFixed(1)} PPG</em></div>`:''}</div>`,CSS);};
  const nSeas=Object.values(H).filter(o=>o.g>=8).length;
  const html=[page(`<div class="ey">Historical twins</div><h1>Every great season<br><span>has a twin.</span></h1><div class="box" style="top:470px;padding:50px 56px"><div style="font-size:36px;line-height:1.45;font-weight:600;color:#D1D1D6">We matched ${season}’s best per-game lines to ${(Math.floor(nSeas/1000)*1000).toLocaleString('en-US')}+ player-seasons since ${T.first}, stat by stat.<br><br>Then we checked what those twins did <b style="color:#FF7A2E">the next year.</b></div></div><div class="foot">Swipe →</div>`,CSS),
    ...S.map(slide),
    page(`<div class="ey">Historical twins</div><h1>How we<br><span>match them.</span></h1><div class="box" style="top:420px;padding:44px 48px"><div style="font-size:30px;line-height:1.5;color:#D1D1D6;font-weight:500">Every QB, RB, WR and TE season since ${T.first} with 8+ games (nflverse stats). We compare per-game numbers: targets, catches, yards and TDs for pass catchers, carries and rushing too for backs, passing for QBs, plus PPR points (counted double). Each stat is scaled to how much it varies at that position, and the closest seasons win.<br><br>Twins aren’t a forecast: they show the range of what came next for players who produced like this.</div></div><div class="foot">Stats: nflverse (CC-BY 4.0); ${season} through week ${wk-1} from Sleeper stat lines.</div>`,CSS)];
  const checks=[C(Wk.length===wk-1,`${Wk.length} weeks of ${season} stats`),C(S.every(x=>x.tw.length===4),'4 twins each'),C(S.every(x=>x.ppg>8&&x.ppg<45),'per-game points in range'),C(nSeas>8000,`${nSeas} historical seasons`)];
  const cap=`Every great season has a twin.\n\n${S.map(x=>{const a=avgN(x);return `${nm(x.id)} (${x.ppg.toFixed(1)} PPR a game) looks most like ${x.tw[0].name}, ${x.tw[0].y}.${a!=null?` His closest twins averaged ${a.toFixed(1)} the next season.`:''}`;}).join('\n\n')}\n\nWe match per-game stat lines to every QB, RB, WR and TE season since ${T.first}. Twins show what came next for players who produced like this; they aren’t a forecast.\n\n${TAGS}`;
  return {key,checks,title:`Historical twins: ${S.map(x=>nm(x.id)).join(', ')}`,html,caption:cap,twins:S.map(x=>x.id)};}

/* ---------- rookie re-draft ---------- */
async function redraft({page,C,esc,TAGS,ROWCSS,posted,data,season}){const et=ET(),d=+et.day;if(!process.env.IG_TEST&&(d<15||d>21))return null;
  const classes=[season-2,season-3,season-1].filter(y=>y>=2020),cls=+(process.env.IG_CLASS||classes[(+et.month)%classes.length]);
  const key=`redraft-${cls}-${et.year}-${et.month}`;if(posted(key)&&!process.env.IG_TEST)return null;
  const L=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT,'bt/leagues.json.gz')))).leagues;
  let csv;try{csv=await (await fetch('https://raw.githubusercontent.com/dynastyprocess/data/master/files/db_playerids.csv',{signal:AbortSignal.timeout(60000)})).text();}catch(e){return null;}
  const lines=csv.split('\n'),hd=lines[0].split(','),ix=k=>hd.indexOf(k);const DY={},NM={},PS={};
  for(const l of lines.slice(1)){const c=l.split(',');const s=(c[ix('sleeper_id')]||'').replace(/"/g,'').split('.')[0];if(!s||s==='NA')continue;DY[s]=(c[ix('draft_year')]||'').replace(/"/g,'');NM[s]=(c[ix('name')]||'').replace(/"/g,'');PS[s]=(c[ix('position')]||'').replace(/"/g,'');}
  const ds=[];for(const l of Object.values(L)){const dr=l.draft;if(!dr||+l.season!==cls||String(l.type)!=='2'||!(l.pos||[]).includes('SUPER_FLEX'))continue;const pk=dr.picks.filter(p=>p[2]);if(pk.length>=10&&pk.every(p=>DY[p[2]]===String(cls)))ds.push(pk);}
  if(ds.length<40)return null;const V=(await data('values.json')).v,SRC=['dd','fc_sf','ra_sf','dp_sf'];
  const mk=id=>{const x=V[id]||{};const v=SRC.map(s=>x[s]).filter(n=>typeof n==='number');return v.length>=2?v.reduce((a,b)=>a+b,0)/v.length:0;};
  const picks={};for(const pk of ds)for(const p of pk)(picks[p[2]]=picks[p[2]]||[]).push(p[1]);
  const R=Object.entries(picks).filter(([,v])=>v.length>=.25*ds.length).map(([id,v])=>({id,name:NM[id],pos:PS[id],adp:v.reduce((a,b)=>a+b,0)/v.length,m:mk(id)})).sort((a,b)=>a.adp-b.adp);
  R.forEach((r,i)=>r.adp_rk=i+1);R.slice().sort((a,b)=>b.m-a.m).forEach((r,i)=>r.now_rk=i+1);
  const CSS=ROWCSS+`.rw{height:64px}.rw b{font-size:28px}.rk{display:inline-block;width:50px;color:#FF7A2E;font-weight:850}.mv{font-size:26px;font-weight:800}.mv.u{color:#3DDBB4}.mv.d{color:#FF5470}`;
  const top=R.slice().sort((a,b)=>a.now_rk-b.now_rk).slice(0,12);const mv=r=>{const x=r.adp_rk-r.now_rk;return x>0?`<span class="mv u">▲${x}</span>`:x<0?`<span class="mv d">▼${-x}</span>`:`<span class="mv" style="color:#8E8E93">=</span>`;};
  const st=R.slice().sort((a,b)=>(b.adp_rk-b.now_rk)-(a.adp_rk-a.now_rk)).slice(0,5),fl=R.slice().sort((a,b)=>(a.adp_rk-a.now_rk)-(b.adp_rk-b.now_rk)||a.adp_rk-b.adp_rk).slice(0,5);
  const ln=(r,ex)=>`<div class="rw" style="height:auto;padding:16px 0"><div><b>${esc(r.name)}</b><small>${r.pos} · went ${ord(r.adp_rk)} on average (pick ${r.adp.toFixed(1)})</small></div><div class="n"><em>#${r.now_rk}</em><span>${ex}</span></div></div>`;
  const html=[page(`<div class="ey">Rookie re-draft · class of ${cls}</div><h1>If your league redrafted<br><span>the ${cls} rookies today.</span></h1><div class="box" style="top:470px;padding:50px 56px"><div style="font-size:36px;line-height:1.45;font-weight:600;color:#D1D1D6">${ds.length} real Sleeper superflex rookie drafts from ${cls}.<br><br>Where each player went then, vs where the dynasty market has him now.</div></div><div class="foot">Swipe →</div>`,CSS),
    page(`<div class="ey">Rookie re-draft · class of ${cls}</div><h1 style="font-size:62px">The redo:<br><span>top 12 today.</span></h1><div class="box" style="top:400px;padding:10px 40px">${top.map(r=>`<div class="rw"><div><b><span class="rk">${r.now_rk}</span>${esc(r.name)}</b></div><div class="n" style="display:flex;gap:18px;align-items:center"><span style="font-size:22px">${r.pos} · went ${r.adp_rk}</span>${mv(r)}</div></div>`).join('')}</div><div class="foot">Today’s order: average of four dynasty market values (superflex). ▲ = higher than he went.</div>`,CSS),
    page(`<div class="ey">Rookie re-draft · class of ${cls}</div><h1>The steals.</h1><div class="box" style="top:340px;padding:10px 40px">${st.map(r=>ln(r,`now · up ${r.adp_rk-r.now_rk} spots`)).join('')}</div><div class="foot">Players picked in at least a quarter of the drafts (${R.length} players).</div>`,CSS),
    page(`<div class="ey">Rookie re-draft · class of ${cls}</div><h1>The ones<br><span>that slipped.</span></h1><div class="box" style="top:420px;padding:10px 40px">${fl.map(r=>ln(r,`now · down ${r.now_rk-r.adp_rk} spots`)).join('')}</div><div class="foot">Market value today: Dynasty Daddy, FantasyCalc, RosterAudit and DynastyProcess, superflex.</div>`,CSS)];
  const checks=[C(ds.length>=40,`${ds.length} rookie drafts`),C(R.length>=30,`${R.length} players picked in 25%+ of drafts`),C(R.filter(r=>r.m>0).length>=R.length*.6,'most players have a market value'),C(R.every(r=>r.name&&r.pos),'names and positions')];
  const cap=`If your league redrafted the ${cls} rookie class today.\n\nFrom ${ds.length} real Sleeper superflex rookie drafts in ${cls}: where each player went, vs where the dynasty market ranks him now.\n\nBiggest steals: ${st.slice(0,3).map(r=>`${r.name} (went ${ord(r.adp_rk)}, now #${r.now_rk})`).join(', ')}.\nSlipped most: ${fl.slice(0,3).map(r=>`${r.name} (went ${ord(r.adp_rk)}, now #${r.now_rk})`).join(', ')}.\n\nToday’s order: average of four dynasty market values (Dynasty Daddy, FantasyCalc, RosterAudit, DynastyProcess).\n\n${TAGS} #dynastyrookies`;
  return {key,checks,title:`Rookie re-draft: class of ${cls}`,html,caption:cap};}

/* ---------- race (reel only) ---------- */
async function race({C,esc,TAGS,posted,players,stats,season,wk,OUT}){if(!wk||wk<4)return null;const last=wk-1,key=`race-${season}-w${last}`;if(posted(key)&&!process.env.IG_TEST)return null;
  const P=await players(),Wk=await seasonStats(stats,season,last);if(!Wk)return null;
  const cum={},W=[];for(const M of Wk){for(const [id,v] of Object.entries(M)){if(!v||!P[id]||!POS4.includes(P[id].position))continue;cum[id]=(cum[id]||0)+(v.pts_ppr||0);}W.push({...cum});}
  const keep=new Set();for(const c of W)Object.entries(c).sort((a,b)=>b[1]-a[1]).slice(0,14).forEach(([id])=>keep.add(id));
  const D={P:{},W:W.map(c=>Object.fromEntries([...keep].map(id=>[id,+(c[id]||0).toFixed(2)])))};for(const id of keep)D.P[id]=[`${P[id].first_name} ${P[id].last_name}`,P[id].position,P[id].team||'FA'];
  const {build}=require('./race.js');const r=await build(D,season,OUT);const fin=W[W.length-1],ld=Object.keys(fin).sort((a,b)=>fin[b]-fin[a]);
  const checks=[C(Wk.length===last,`${last} weeks of stats`),C(fin[ld[0]]>20*last&&fin[ld[0]]<45*last,`leader ${D.P[ld[0]]?.[0]} ${fin[ld[0]].toFixed(1)}`),C(r.frames>300,`${r.frames} frames`)];
  const cap=`${season} fantasy points leaders, week by week, through week ${last}.\n\n${ld.slice(0,5).map((id,i)=>`${i+1}. ${P[id].first_name} ${P[id].last_name} (${P[id].position}) ${fin[id].toFixed(1)}`).join('\n')}\n\nFull PPR, QB/RB/WR/TE, total points. Source: Sleeper stat lines.\n\n${TAGS}`;
  return {key,reel:true,checks,title:`Season race through week ${last}`,caption:cap,html:[]};}
module.exports={history,histreel,call,twins,redraft,race};
