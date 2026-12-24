// v213/p213 check: matchup team range = middle half ("usually X-Y", no "likely" left), weather text without repeats.
// Usage: SITE=... node scripts/qa/v213_test.js
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 if(process.env.PRE||process.env.NAMES==="pre"){const z=o=>{if(Array.isArray(o))return o.map(z);if(o&&typeof o==='object'){for(const k in o){if(k==='players_points'&&o[k]&&typeof o[k]==='object'){for(const q in o[k])o[k][q]=0;}else if(k==='points'&&typeof o[k]==='number')o[k]=0;else o[k]=z(o[k]);}}return o;};
  await p.route(/demo\/demo\.json/,async r=>{const res=await r.fetch();const j=z(await res.json());await r.fulfill({response:res,body:JSON.stringify(j)});});
  await p.route(/sleeper\/stats\/nfl\/regular\/\d+\/\d+|api\.sleeper\.app\/v1\/stats\/nfl\/regular\/\d+\/\d+/,r=>r.fulfill({status:200,contentType:'application/json',body:'{}'}));}
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(20000);
 for(let i=0;i<Math.min(3,await p.evaluate(()=>S.leagues.length));i++){await p.evaluate(i=>{location.hash='#matchup-'+i;},i);await p.waitForTimeout(2500);
  const o=await p.evaluate(()=>{const L=S.leagues[S.li!=null?S.li:0];const M=myMatchup(S.L||L);const R=M?[M.A,M.B].map(W=>e30Team(S.L||L,W)):[];
   return {ranges:[...document.querySelectorAll('#view .e8tr')].map(e=>e.textContent),likely:/likely \d/.test(document.querySelector('#view').innerText),
    proj:M?[M.A.proj,M.B.proj].map(x=>+x.toFixed(1)):null,model:R.map(r=>r&&{mu:+r.mu.toFixed(1),sd:+r.sd.toFixed(1),lo80:Math.round(r.lo),hi80:Math.round(r.hi)})};});
  console.log('matchup',i,JSON.stringify(o));}
 const w=await p.evaluate(()=>GAMES.map(g=>`${g.a}@${g.h}: ${wx213(g)}  [wx "${g.wx}"]`));console.log(w.join('\n'));
 const dup=w.filter(x=>((x.split('[')[0].match(/°F/g)||[]).length>1)||((x.split('[')[0].match(/wind/gi)||[]).length>1));console.log('repeats',dup.length);
 await p.evaluate(()=>{location.hash='#matchup-0';});await p.waitForTimeout(2000);
 console.log('SHOTB64 '+(await p.screenshot({type:'jpeg',quality:60})).toString('base64'));
 console.log('errors',JSON.stringify(errs.slice(0,5)));await b.close();})();
