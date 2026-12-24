// x36/p216b check on a real Sleeper user (numbers only): per league the scoring calibration, team totals and win chance.
// Usage: SITE=... HM_USER=<sleeper username> node scripts/qa/cal216.js
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';const U=process.env.HM_USER||'jackdixon';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844}});
 await ctx.addInitScript(u=>{try{localStorage.setItem('hm_user',u);}catch(e){}},U);const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(SITE);await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(25000);
 const o=await p.evaluate(async()=>{const out=[];for(const L of S.leagues){if(L.rip)continue;try{await lgCalLoad(L);}catch(e){}
   const M=withLeague(L,()=>myMatchup(L));const r={type:L.type,rec:(L.scoring||{}).rec,cal:L._cal!=null?+L._cal.toFixed(1):null,weeks:L._calW216||null};
   if(M)Object.assign(r,{projA:+M.A.proj.toFixed(1),projB:+M.B.proj.toFixed(1),calA:+(M.A.cal||0).toFixed(1),wp:+M.wpA.toFixed(3),live:M.A.live});
   // last 3 finished weeks: real points vs the app's archived-projection total for this league (for context)
   try{await loadSPA();const ws=[S.week-1,S.week-2,S.week-3].filter(w=>w>0&&SPA[S.season+"-"+w]);const g=[];
     for(const w of ws){const mu=await sj(`${API}/league/${L.id}/matchups/${w}`);for(const m of mu||[]){const st=(m.starters||[]).filter(x=>x&&x!=="0");const pj=spaTeam(S.season,w,st,L.scoring);if(pj!=null&&m.points)g.push(m.points-pj);}}
     r.recentGap=g.length?+(g.reduce((a,b)=>a+b,0)/g.length).toFixed(1):null;r.recentN=g.length;}catch(e){}
   out.push(r);}return out;});
 console.log('RESULT '+JSON.stringify(o));
 const t=await p.evaluate(()=>{location.hash='#matchup-'+S.leagues.findIndex(L=>!L.rip);return 1;});await p.waitForTimeout(3000);
 const note=await p.evaluate(()=>{const e=[...document.querySelectorAll('#view p.sub')].find(x=>/Totals include/.test(x.textContent));return e?e.textContent:null;});console.log('NOTE '+note);
 console.log('errors',JSON.stringify(errs.slice(0,4)));await b.close();})();
