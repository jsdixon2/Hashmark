// Pulls this week's numbers straight out of the live app (demo league on hashmarkff.com), so Instagram posts show exactly
// what the app shows: Hashmark vs Sleeper projections, Best edges, breakout odds, defenses by position.
// Usage: node scripts/ig/appdata.js /tmp/appdata.json
const {chromium}=require('playwright');const fs=require('fs');const OUT=process.argv[2]||'/tmp/appdata.json';
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({viewport:{width:390,height:844}})).newPage();
p.on('pageerror',e=>console.log('pageerror',e.message));
await p.goto('https://hashmarkff.com/',{waitUntil:'domcontentloaded'});await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
for(let i=0;i<60;i++){await p.waitForTimeout(3000);const ok=await p.evaluate(()=>typeof S!=='undefined'&&S.demo184&&S.mode==='live'&&!document.querySelector('#gate.on'));if(ok)break;if(i===59)throw new Error('demo did not open');}
await p.waitForTimeout(15000);
let TR=[];try{const r=await fetch('https://cdn.hashmarkff.com/sleeper/players/nfl/trending/add');if(r.ok)TR=await r.json();}catch(e){}
const D=await p.evaluate((TR)=>{const nm=x=>x.name||((x.fn||'')+' '+(x.ln||'')).trim();const POS=['QB','RB','WR','TE'];const fin=v=>typeof v==='number'&&isFinite(v);
  const rec=S.L&&S.L.scoring?S.L.scoring.rec:null;const out={built:new Date().toISOString(),week:S.week,season:S.season,rec,slate:typeof slateIsCurrent==='function'?slateIsCurrent():null};
  // projections: Hashmark's weekly number vs Sleeper's for players Sleeper projects 8+
  out.proj=Object.values(PL).filter(x=>POS.includes(x.pos)&&fin(x.proj)&&x.proj>=8).map(x=>{const h=hmProj(x);const m=typeof matchup==='function'?matchup(x):null;
    return h&&!h.bye&&!h.out&&fin(h.m)?{id:x.id,name:nm(x),pos:x.pos,team:x.team,opp:m&&m.opp||'',hm:+h.m.toFixed(2),sl:+x.proj.toFixed(2),lo:fin(h.lo)?+h.lo.toFixed(1):null,hi:fin(h.hi)?+h.hi.toFixed(1):null}:null;}).filter(Boolean);
  // Best edges (Gameday): the app's own exploits() list
  out.edges=(typeof exploits==='function'?exploits():[]).slice(0,12).map(e=>({id:e.p.id,name:nm(e.p),pos:e.p.pos,team:e.p.team,opp:e.m.opp,home:!!e.m.home,score:e.score,exp:+e.exp.toFixed(1),why:e.R.filter(r=>r[0]==='good').map(r=>r[1]).slice(0,2)}));
  // breakout odds (v121 model), players who haven't broken out yet
  out.brk=Object.values(PL).filter(x=>POS.includes(x.pos)&&!x.broke&&fin(x.brk)&&x.brk>=.1).sort((a,b)=>b.brk-a.brk).slice(0,10).map(x=>({id:x.id,name:nm(x),pos:x.pos,team:x.team,age:x.age,brk:+x.brk.toFixed(3),ppg:fin(x.ppg)?+x.ppg.toFixed(1):null}));
  // defenses by position this week: what each defense allows to the position, and who faces it
  const dv={};for(const x of Object.values(PL)){if(!POS.includes(x.pos)||!x.team)continue;const m=matchup(x);if(!m||m.bye||!fin(m.allowed))continue;const k=x.pos+'|'+m.opp;if(!dv[k])dv[k]={pos:x.pos,def:m.opp,off:x.team,allowed:+m.allowed.toFixed(1),rank:m.rank,avg:+(AVG[x.pos]||0).toFixed(1),home:!m.home,final:!!(m.g&&m.g.final)};}
  out.dvp=Object.values(dv);
  out.edgesAll=(typeof exploits==='function'?exploits():[]).slice(0,120).map(e=>({id:e.p.id,name:nm(e.p),pos:e.p.pos,team:e.p.team,opp:e.m.opp,home:!!e.m.home,score:e.score,why:e.R.filter(r=>r[0]==='good').map(r=>r[1]).slice(0,1)}));
  out.trend=(TR||[]).map(t=>({t,x:PL[t.player_id]})).filter(o=>o.x&&POS.includes(o.x.pos)).slice(0,8).map(({t,x})=>{const r=typeof rosPPG==='function'?rosPPG(x):null;return {id:x.id,name:nm(x),pos:x.pos,team:x.team,adds:t.count,ros:fin(r)?+r.toFixed(1):null};}).filter(o=>o.ros!=null);
  return out;},TR);
console.log('week',D.week,'rec',D.rec,'slate',D.slate,'proj',D.proj.length,'edges',D.edges.length,'brk',D.brk.length,'dvp',D.dvp.length);
fs.writeFileSync(OUT,JSON.stringify(D));await b.close();})().catch(e=>{console.error(e);process.exit(1);});
