// Pulls this week's numbers straight out of the live app (demo league on hashmarkff.com), so Instagram posts show exactly
// what the app shows: Hashmark vs Sleeper projections, Best edges, breakout odds, defenses by position.
// Usage: node scripts/ig/appdata.js /tmp/appdata.json
const {chromium}=require('playwright');const fs=require('fs');const OUT=process.argv[2]||'/tmp/appdata.json';
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage();
p.on('pageerror',e=>console.log('pageerror',e.message));
// IG_FRESH=1 (Sunday posts): serve the app a player list fetched from Sleeper right now (the shared copy refreshes every
// 6 h, too slow for game-day inactives); its injury statuses also go into the output for the inactives slide.
let FRESH=null;if(process.env.IG_FRESH==='1'){try{const r=await fetch('https://api.sleeper.app/v1/players/nfl',{signal:AbortSignal.timeout(90000)});if(r.ok)FRESH=await r.text();}catch(e){console.log('fresh players failed',e.message);}
  if(FRESH&&FRESH.length>1e6){await p.route(u=>/\/sleeper\/players-lite\.json$/.test(u.pathname),r=>r.fulfill({status:200,contentType:'application/json',body:'{"built":'+Math.floor(Date.now()/1000)+',"p":'+FRESH+'}',headers:{'access-control-allow-origin':'*','cache-control':'no-store'}}));/* v202: the app reads the slim list first */await p.route(u=>/\/(sleeper|v1)\/players\/nfl$/.test(u.pathname),r=>r.fulfill({status:200,contentType:'application/json',body:FRESH,
    headers:{'access-control-allow-origin':'*','cache-control':'no-store','last-modified':new Date().toUTCString(),'x-fetched':new Date().toISOString()}}));}else FRESH=null;}
// Posts look ahead: on Tuesdays Sleeper's display_week still shows the finished week while week has moved on, so the app
// would build streamers / this-or-that for games already played. Serve the app the upcoming week (owner 2026-12-08).
try{const st=await (await fetch('https://api.sleeper.app/v1/state/nfl',{signal:AbortSignal.timeout(20000)})).json();
  if(st&&st.week&&+st.week>+(st.display_week||0)&&st.season_type==='regular'){const fixed=JSON.stringify({...st,display_week:st.week});console.log('state: display_week',st.display_week,'->',st.week);
    await p.route(u=>/\/state\/nfl$/.test(u.pathname),r=>r.fulfill({status:200,contentType:'application/json',body:fixed,headers:{'access-control-allow-origin':'*','cache-control':'no-store','last-modified':new Date().toUTCString(),'x-fetched':new Date().toISOString()}}));}}catch(e){console.log('state check failed',e.message);}
await p.goto((process.env.IG_SITE||process.env.SITE||'https://hashmarkff.com/'),{waitUntil:'domcontentloaded'});await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
for(let i=0;i<60;i++){await p.waitForTimeout(3000);const ok=await p.evaluate(()=>typeof S!=='undefined'&&S.demo184&&S.mode==='live'&&!document.querySelector('#gate.on'));if(ok)break;if(i===59)throw new Error('demo did not open');}
await p.waitForTimeout(15000);
let RO=null;try{RO=JSON.parse(fs.readFileSync(require('path').join(__dirname,'..','..','data','rostered.json'),'utf8'));}catch(e){}
let TR=[];try{const r=await fetch('https://cdn.hashmarkff.com/sleeper/players/nfl/trending/add');if(r.ok)TR=await r.json();}catch(e){}
const D=await p.evaluate(async ([TR,RO])=>{const KO=x=>typeof kick199==='function'&&kick199(x);const nm=x=>x.name||((x.fn||'')+' '+(x.ln||'')).trim();const POS=['QB','RB','WR','TE'];const fin=v=>typeof v==='number'&&isFinite(v);
  const rec=S.L&&S.L.scoring?S.L.scoring.rec:null;const out={built:new Date().toISOString(),week:S.week,season:S.season,rec,slate:typeof slateIsCurrent==='function'?slateIsCurrent():null};
  // projections: Hashmark's weekly number vs Sleeper's for players Sleeper projects 8+
  out.proj=Object.values(PL).filter(x=>POS.includes(x.pos)&&fin(x.proj)&&x.proj>=8&&!KO(x)).map(x=>{const h=hmProj(x);const m=typeof matchup==='function'?matchup(x):null;
    return h&&!h.bye&&!h.out&&fin(h.m)?{id:x.id,name:nm(x),pos:x.pos,team:x.team,opp:m&&m.opp||'',hm:+h.m.toFixed(2),sl:+x.proj.toFixed(2),lo:fin(h.lo)?+h.lo.toFixed(1):null,hi:fin(h.hi)?+h.hi.toFixed(1):null}:null;}).filter(Boolean);
  // Best edges (Gameday): the app's own exploits() list
  out.edges=(typeof exploits==='function'?exploits():[]).slice(0,12).map(e=>({id:e.p.id,name:nm(e.p),pos:e.p.pos,team:e.p.team,opp:e.m.opp,home:!!e.m.home,score:e.score,exp:+e.exp.toFixed(1),why:e.R.filter(r=>r[0]==='good').map(r=>r[1]).slice(0,2)}));
  // breakout odds (v121 model), players who haven't broken out yet
  out.brkAll={};Object.values(PL).forEach(x=>{if(POS.includes(x.pos)&&!x.broke&&fin(x.brk)&&x.brk>=.05)out.brkAll[x.id]=+x.brk.toFixed(3);});
  out.brk=Object.values(PL).filter(x=>POS.includes(x.pos)&&!x.broke&&fin(x.brk)&&x.brk>=.1).sort((a,b)=>b.brk-a.brk).slice(0,10).map(x=>({id:x.id,name:nm(x),pos:x.pos,team:x.team,age:x.age,brk:+x.brk.toFixed(3),ppg:fin(x.ppg)?+x.ppg.toFixed(1):null,inj:x.inj||null}));
  // defenses by position this week: what each defense allows to the position, and who faces it
  const dv={};for(const x of Object.values(PL)){if(!POS.includes(x.pos)||!x.team)continue;const m=matchup(x);if(!m||m.bye||!fin(m.allowed))continue;const k=x.pos+'|'+m.opp;if(!dv[k])dv[k]={pos:x.pos,def:m.opp,off:x.team,allowed:+m.allowed.toFixed(1),rank:m.rank,avg:+(AVG[x.pos]||0).toFixed(1),home:!m.home,final:!!(m.g&&m.g.final)};}
  out.dvp=Object.values(dv);
  out.edgesAll=(typeof exploits==='function'?exploits():[]).slice(0,120).map(e=>({id:e.p.id,name:nm(e.p),pos:e.p.pos,team:e.p.team,opp:e.m.opp,home:!!e.m.home,score:e.score,why:e.R.filter(r=>r[0]==='good').map(r=>r[1]).slice(0,1)}));
  out.trend=(TR||[]).map(t=>({t,x:PL[t.player_id]})).filter(o=>o.x&&POS.includes(o.x.pos)).slice(0,15).map(({t,x})=>{const r=typeof rosPPG==='function'?rosPPG(x):null;return {id:x.id,name:nm(x),pos:x.pos,team:x.team,adds:t.count,ros:fin(r)?+r.toFixed(1):null};}).filter(o=>o.ros!=null);
  // streamers: low-rostered players in sampled Sleeper redraft leagues, scored like the app's Streamers card
  try{if(typeof TM!=='undefined'&&!TM&&typeof loadTeams==='function')await loadTeams();}catch(e){}
  const CUT={QB:.4,RB:.4,WR:.4,TE:.4,K:.5,DEF:.5},MIN={QB:12,RB:6,WR:6,TE:5,K:6,DEF:5}/* owner 2026-12-09: a 4.5-point RB is not a useful start: floors RB/WR 6, TE 5 */;out.stream=null;
  if(RO&&RO.pct&&typeof TM!=='undefined'&&TM){const st={week:S.week,cut:CUT,min:MIN,n:RO.n,built:RO.built,pos:{},pool:{}};
    for(const pos of ['QB','RB','WR','TE']){const xs=[];
      for(const x of Object.values(PL)){if(x.pos!==pos||!x.team||KO(x))continue;const pct=RO.pct[x.id]||0;if(pct>CUT[pos]-.01)continue;
        if(/^(IR|Out|Doubtful|PUP|Sus|NA)/i.test(x.injury_status||x.inj||''))continue;
        let m=null,lo=null,hi=null;if(pos==='K'||pos==='DEF'){m=fin(x.proj)?x.proj:null;}else{const h=hmProj(x);if(!h||h.bye||h.out)continue;m=h.m;lo=h.lo;hi=h.hi;}
        if(!fin(m)||m<MIN[pos])continue;const e=typeof tmEnv==='function'?tmEnv(x,3):[];
        const fs=e.map(z=>pos==='DEF'?(z.allowed?1+(21.5-z.allowed)/21.5*.6:1):pos==='K'?(z.imp?1+(z.imp/22-1)*.5:1):(z.f||1));
        const score=m*(.6+.4*(fs.length?fs.reduce((a,b)=>a+b,0)/fs.length:1));const mu=typeof matchup==='function'?matchup(x):null;const n0=e[0]||{};
        const why=pos==='DEF'?(fin(n0.allowed)?`opponent projected for ${n0.allowed.toFixed(1)} pts`:''):pos==='K'?(fin(n0.imp)?`team projected for ${n0.imp.toFixed(1)} pts`:''):
          (mu&&mu.rank&&mu.rank<=10&&fin(mu.allowed)?`${mu.opp} allows ${mu.allowed.toFixed(1)} a game to ${pos}s (#${mu.rank} most)`:n0.f&&n0.f>1.03?`good scoring outlook next 3 weeks`:'');
        xs.push({id:x.id,sl:fin(x.proj)?+x.proj.toFixed(2):null,name:pos==='DEF'?(x.name||x.team+' D/ST'):nm(x),pos,team:x.team,opp:(mu&&mu.opp)||n0.o||'',home:mu?!!mu.home:!!n0.home,m:+m.toFixed(2),lo:fin(lo)?+lo.toFixed(1):null,hi:fin(hi)?+hi.toFixed(1):null,pct,score:+score.toFixed(2),why});}
      xs.sort((a,b)=>b.score-a.score);st.pos[pos]=xs.slice(0,3);st.pool[pos]=xs.map(z=>z.id);}
    out.stream=st;}
  // rest-of-season points per game (playoff schedules post)
  out.ros=Object.values(PL).filter(x=>POS.includes(x.pos)&&x.team).map(x=>{const r=rosPPG(x);return {id:x.id,name:nm(x),pos:x.pos,team:x.team,ros:fin(r)?+r.toFixed(2):0,inj:x.inj||''};}).filter(x=>x.ros>=5);
  // every projected player (Sunday posts: movers, ceilings/floors, recaps); outs kept with out=1
  out.projAll=Object.values(PL).filter(x=>POS.includes(x.pos)&&x.team&&fin(x.proj)&&x.proj>=1).map(x=>{const h=hmProj(x);if(h&&h.bye)return null;const m=typeof matchup==='function'?matchup(x):null;const o=!h||!!h.out||!fin(h.m);
    return {id:x.id,name:nm(x),pos:x.pos,team:x.team,opp:m&&m.opp||'',home:m?!!m.home:null,hm:o?0:+h.m.toFixed(2),sl:+x.proj.toFixed(2),lo:!o&&fin(h.lo)?+h.lo.toFixed(1):null,hi:!o&&fin(h.hi)?+h.hi.toFixed(1):null,out:o,ko:KO(x)?1:0};}).filter(Boolean);
  return out;},[TR,RO]);
// IG_DEVY=1 (devy spotlight): load the college file the way the Devy Lab does and export every undrafted prospect with the
// app's own starter odds (dvOdds, DVM124 pwr + pwu), score, projected draft slot, key stat line and profile comps.
if(process.env.IG_DEVY==='1'){try{await p.evaluate(()=>{if(typeof loadCfb==='function')loadCfb();});for(let i=0;i<40;i++){await p.waitForTimeout(1500);if(await p.evaluate(()=>typeof CFBst!=='undefined'&&(CFBst==='ready'||CFBst==='error')))break;}
  D.devy=await p.evaluate(()=>{if(!CFB)return null;const fin=v=>typeof v==='number'&&isFinite(v);
    return {season:+CFB.season,asof:CFB.asof,p:Object.values(CFB.p).filter(x=>!x.drafted&&['QB','RB','WR','TE'].includes(x.pos)).map(x=>{let o=null;try{o=dvOdds(x);}catch(e){}
      return {id:x.id,n:x.n,pos:x.pos,school:x.school,conf:x.conf||'',cls:typeof CLS==='function'?CLS(x.cls):'',dclass:x.dclass,score:x.score,trend:x.trend,odds:fin(o)?+o.toFixed(3):null,
        txt:fin(o)?dvOddsTxt(o,true):null,proj:x.proj||null,key:typeof keyLine==='function'?keyLine(x):'',projTxt:typeof projLine==='function'?projLine(x):'',stars:x.rec&&x.rec.stars||null,
        use:x.use&&fin(x.use.overall)?x.use.overall:null,ppa:x.ppa&&fin(x.ppa.tot)?x.ppa.tot:null,ht:x.ht,wt:x.wt,comps:(x.comps||[]).slice(0,3),last:(x.seasons||[])[x.seasons.length-1]||null,m:x.m||null,bo:x.bo?{y:x.bo.y,txt:typeof CLS==='function'?CLS(x.bo.cls):''}:null,rec:x.rec?{stars:x.rec.stars||null,rank:x.rec.rank||null,cls:x.rec.cls||null}:null};})};});
}catch(e){console.log('devy failed',e.message);}}
if(FRESH){D.fresh=true;const J=JSON.parse(FRESH);D.status={};for(const [id,x] of Object.entries(J))if(x.team&&['QB','RB','WR','TE'].includes(x.position))D.status[id]=[x.injury_status||null,x.team,x.position,x.depth_chart_order||null,`${x.first_name} ${x.last_name}`,x.practice_participation||null,x.injury_body_part||null];}
// K and D/ST: the demo league has no K/DST slots, so score them here from Sleeper's projections (same formula as the
// app's Streamers card: projection x (.6 + .4 x average of the next 3 weeks' factor))
if(D.stream){try{const season=D.season,wk=D.week;const get=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw new Error(u+' '+r.status);return r.json();};
  const PJ=await get(`https://cdn.hashmarkff.com/sleeper/projections/nfl/regular/${season}/${wk}`).catch(()=>get(`https://api.sleeper.app/v1/projections/nfl/regular/${season}/${wk}`));
  const PLY=await get('https://cdn.hashmarkff.com/sleeper/players/nfl').catch(()=>get('https://api.sleeper.app/v1/players/nfl'));
  const TMS=JSON.parse(fs.readFileSync(require('path').join(__dirname,'..','..','data','teams.json'),'utf8'));
  const pjm={};if(Array.isArray(PJ))for(const o of PJ)pjm[o.player_id]=o.stats||{};else for(const [k,v] of Object.entries(PJ))pjm[k]=v;
  const key=D.rec===1?'pts_ppr':D.rec===0?'pts_std':'pts_half_ppr';
  for(const pos of ['K','DEF']){const xs=[];const cut=D.stream.cut[pos],min=D.stream.min[pos];
    for(const [id,pr] of Object.entries(pjm)){const pl=PLY[id];if(!pl||pl.position!==pos||!pl.team)continue;const m=pr[key];if(typeof m!=='number'||m<min)continue;
      const pct=(RO.pct[id]||0);if(pct>cut-.01)continue;if(/^(IR|Out|Doubtful|Sus)/i.test(pl.injury_status||''))continue;
      const T=TMS.teams[pl.team];if(!T)continue;const nx=(T.next||[]).slice(0,3);if(!nx.length||nx[0].wk!==wk)continue;
      const env=nx.map(z=>{const g=TMS.games.find(g=>g.wk===z.wk&&(g.h===pl.team||g.a===pl.team))||{};const allowed=pl.team===g.h?g.ia:g.ih;
        return {z,allowed,f:pos==='DEF'?(allowed?1+(21.5-allowed)/21.5*.6:1):(z.imp?1+(z.imp/22-1)*.5:1)};});
      const score=m*(.6+.4*env.reduce((a,b)=>a+b.f,0)/env.length);const e0=env[0];
      xs.push({id,name:pos==='DEF'?`${pl.first_name||pl.team} ${pl.last_name||''}`.trim()+' D/ST':`${pl.first_name} ${pl.last_name}`,pos,team:pl.team,opp:e0.z.o,home:!!e0.z.home,m:+m.toFixed(2),lo:null,hi:null,pct,score:+score.toFixed(2),
        why:pos==='DEF'?(e0.allowed?`opponent projected for ${e0.allowed.toFixed(1)} pts`:''):(e0.z.imp?`team projected for ${e0.z.imp.toFixed(1)} pts`:'')});}
    xs.sort((a,b)=>b.score-a.score);D.stream.pos[pos]=xs.slice(0,3);D.stream.pool[pos]=xs.map(z=>z.id);}
}catch(e){console.log('K/DST streamers unavailable:',e.message);}}
// every K and D/ST with a Sleeper projection this week (lineup posts): half-PPR / league scoring, rostered share, injury
if(process.env.IG_KD==='1'){try{const get=async u=>{const r=await fetch(u,{signal:AbortSignal.timeout(60000)});if(!r.ok)throw new Error(u+' '+r.status);return r.json();};
  const PJ=await get(`https://cdn.hashmarkff.com/sleeper/projections/nfl/regular/${D.season}/${D.week}`).catch(()=>get(`https://api.sleeper.app/v1/projections/nfl/regular/${D.season}/${D.week}`));
  const PLY=FRESH?JSON.parse(FRESH):await get('https://cdn.hashmarkff.com/sleeper/players/nfl').catch(()=>get('https://api.sleeper.app/v1/players/nfl'));
  const pjm={};if(Array.isArray(PJ))for(const o of PJ)pjm[o.player_id]=o.stats||{};else for(const [k,v] of Object.entries(PJ))pjm[k]=v;
  const key=D.rec===1?'pts_ppr':D.rec===0?'pts_std':'pts_half_ppr';D.kd=[];
  for(const [id,pr] of Object.entries(pjm)){const pl=PLY[id];if(!pl||!['K','DEF'].includes(pl.position)||!pl.team)continue;const m=pr[key];if(typeof m!=='number'||m<=0)continue;
    D.kd.push({id,name:pl.position==='DEF'?`${pl.first_name||pl.team} ${pl.last_name||''}`.trim()+' D/ST':`${pl.first_name} ${pl.last_name}`,pos:pl.position,team:pl.team,hm:+m.toFixed(2),sl:+m.toFixed(2),pct:RO.pct[id]||0,inj:pl.injury_status||null,prac:pl.practice_participation||null});}
}catch(e){console.log('K/DST list unavailable:',e.message);}}
console.log('kd',D.kd?D.kd.length:'-');
console.log('streamers',D.stream?Object.entries(D.stream.pos).map(([k,v])=>k+':'+v.map(z=>z.name+' '+Math.round(z.pct*100)+'% '+z.m).join(', ')).join(' | '):'none');
console.log('projAll',(D.projAll||[]).length,'status',D.status?Object.keys(D.status).length:'-','week',D.week,'rec',D.rec,'slate',D.slate,'proj',D.proj.length,'edges',D.edges.length,'brk',D.brk.length,'dvp',D.dvp.length);
fs.writeFileSync(OUT,JSON.stringify(D));await b.close();})().catch(e=>{console.error(e);process.exit(1);});
