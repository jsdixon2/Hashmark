// Game-clock state on the demo league (anonymised): S.week, Sleeper week, what gameState says for a few teams.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844},serviceWorkers:'block'});const p=await ctx.newPage();
 await p.goto(SITE);await p.waitForTimeout(3000);await p.click('text=Preview with a demo league').catch(()=>{});
 for(let i=0;i<60;i++){const ok=await p.evaluate(()=>typeof S!=='undefined'&&S.leagues&&S.leagues.length&&!WARM202).catch(()=>false);if(ok)break;await p.waitForTimeout(1000);}
 await p.waitForTimeout(8000);
 const o=await p.evaluate(()=>{const tm=['KC','DAL','CAR','ATL','MIN','GB'];const out={week:S.week,nfl:S.nfl&&{week:S.nfl.week,dw:S.nfl.display_week,_wk200:S.nfl._wk200},gclk:{ok:GCLK.ok,n:Object.keys(GCLK.m||{}).length,url:typeof GCLK_URL==='function'?GCLK_URL():String(GCLK_URL)}};
  out.teams=tm.map(t=>{const g=(GCLK.m||{})[t];let gs=null;try{gs=gameState(t);}catch(e){gs='ERR '+e.message;}return [t,g&&{st:g.st,wk:g.wk,opp:g.opp,date:g.date||g.d,pf:g.pf,pa:g.pa},gs&&{st:gs.st,left:gs.left}];});
  try{const sc=(typeof SCHALL!=='undefined'&&SCHALL)||null;out.sched=sc?Object.keys(sc).slice(-3):null;}catch(e){}
  return out;});
 console.log(JSON.stringify(o));await b.close();})();
