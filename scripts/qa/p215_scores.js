// p215: every team "score vs score" pair on the main pages, with its label line, live (default) or pregame (NAMES=pre).
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 if(process.env.NAMES==="pre"){const z=o=>{if(Array.isArray(o))return o.map(z);if(o&&typeof o==='object'){for(const k in o){if(k==='players_points'&&o[k]&&typeof o[k]==='object'){for(const q in o[k])o[k][q]=0;}else if(k==='points'&&typeof o[k]==='number')o[k]=0;else o[k]=z(o[k]);}}return o;};
  await p.route(/demo\/demo\.json/,async r=>{const res=await r.fetch();const j=z(await res.json());await r.fulfill({response:res,body:JSON.stringify(j)});});
  await p.route(/sleeper\/stats\/nfl\/regular\/\d+\/\d+|api\.sleeper\.app\/v1\/stats\/nfl\/regular\/\d+\/\d+/,r=>r.fulfill({status:200,contentType:'application/json',body:'{}'}));}
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(20000);
 const d=await p.evaluate(()=>{const x=leagueSummary(S.leagues[0]);return {live:x.live,la:x.la,lb:x.lb,ap:+x.ap.toFixed(1),bp:+x.bp.toFixed(1)};});console.log('summary',JSON.stringify(d));
 for(const r of ['home','myteam','team','roster','league','matchup-0','stats']){await p.evaluate(r=>{location.hash='#'+r;},r);await p.waitForTimeout(2500);
  const o=await p.evaluate(()=>{const t=(document.querySelector('#view')||document.body).innerText.split('\n').map(s=>s.trim()).filter(Boolean);const out=[];
   t.forEach((s,i)=>{if(/\b\d{1,3}\.\d\s*(vs|–|-)\s*\d{1,3}\.\d\b/.test(s)||/^(Live points|Projected points|Proj \d)/.test(s))out.push([t[i-1]||'',s,t[i+1]||''].join(' ¦ '));});return out.slice(0,12);});
  console.log('== '+r);o.forEach(x=>console.log('  '+x));}
 console.log('errors',JSON.stringify(errs.slice(0,5)));await b.close();})();
