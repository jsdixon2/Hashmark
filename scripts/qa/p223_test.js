// p223: the update check reads /v.json (not the whole page). Prints the stamped build id, v.json, and requests to "/" and
// /v.json during the first 40 s; then simulates a new deploy (v.json changed) and checks the "New version ready" pill.
const {chromium}=require('playwright');const SITE=(process.env.SITE||'https://hashmarkff.com/').replace(/\/$/,'')+'/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 const hits={root:0,v:0};p.on('request',r=>{const u=r.url();if(u===SITE)hits.root++;if(u.endsWith('/v.json'))hits.v++;});
 await p.goto(SITE);await p.waitForTimeout(40000);
 const st=await p.evaluate(async()=>({build:BUILD223,ok:B223OK,base:UP211.base,v:await (await fetch('/v.json',{cache:'no-cache'})).text()}));
 console.log('STATE',JSON.stringify(st),'requests / =',hits.root,'v.json =',hits.v);
 await p.route('**/v.json',r=>r.fulfill({status:200,contentType:'application/json',body:'{"h":"changed000000000"}'}));
 await p.evaluate(()=>{UP211.last=0;return up211Check("timer");});await p.waitForTimeout(1500);
 console.log('PILL',await p.evaluate(()=>!!document.getElementById('up211')),'ready',await p.evaluate(()=>UP211.ready),'requests / =',hits.root);
 console.log('ERR',errs.length,errs.slice(0,3));await b.close();})();
