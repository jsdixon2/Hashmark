// v211 check: update pill appears when the served page changes; next-man-up line on the boosted RB's card; no script errors.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844},serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];
 p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&!document.querySelector('#gate.on'),null,{timeout:120000});
 await p.waitForFunction(()=>typeof UP211!=='undefined'&&UP211.base,null,{timeout:60000}).catch(()=>{});
 const r={base:await p.evaluate(()=>UP211.base)};
 await p.evaluate(()=>up211Check("timer"));r.sameNoPill=await p.evaluate(()=>!document.getElementById('up211')&&!UP211.ready);
 await p.route(u=>new URL(u).pathname==='/',async rt=>{const res=await rt.fetch();let t=await res.text();t=t.replace('</body>','<!-- new build --></body>');await rt.fulfill({response:res,body:t});});
await p.evaluate(()=>{UP211.last=0;return up211Check("timer");});await p.waitForTimeout(1500);
 r.pillShown=await p.evaluate(()=>{const e=document.getElementById('up211');if(!e)return false;const b=e.getBoundingClientRect();return {text:e.innerText.replace(/\n/g,' '),x:Math.round(b.x),y:Math.round(b.y),w:Math.round(b.width),h:Math.round(b.height),vw:innerWidth,vh:innerHeight};});
 r.card=await p.evaluate(()=>{const out=[];for(const id in PL){const x=PL[id];if(x.pos!=='RB')continue;let h=null;try{h=hmProj(x);}catch(e){}if(h&&h.nm208){const html=e8PlayerSec(x);const m=html.match(/<p class="sub nm211">(.*?)<\/p>/);out.push({n:x.name,m:h.m,line:m&&m[1].replace(/<[^>]+>/g,'')});}}return out;});
 if(process.env.SHOT){await p.screenshot({path:'/tmp/s.jpg',type:'jpeg',quality:60});console.log('SHOTB64 '+require('fs').readFileSync('/tmp/s.jpg').toString('base64'));}
 r.errs=errs;console.log(JSON.stringify(r,null,1));await b.close();})();
