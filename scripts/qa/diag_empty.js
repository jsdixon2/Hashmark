// Print the HTML of cards (section.pan) that render with no text on given routes of the live demo.
// Usage: SITE=... ROUTES=myteam,roster node scripts/qa/diag_empty.js
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';const RT=(process.env.ROUTES||'myteam,roster').split(',');
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(25000);
 for(const r of RT){await p.evaluate(r=>{location.hash='#'+r;},r);await p.waitForTimeout(1500);
  const o=await p.evaluate(()=>[...document.querySelectorAll('#view section.pan')].filter(s=>s.offsetHeight>0&&!s.closest('details:not([open])')&&s.innerText.trim().split('\n').filter(Boolean).length<=1&&!s.querySelector('canvas,svg,img')).map(s=>({h:s.offsetHeight,cls:s.className,prev:(s.previousElementSibling&&s.previousElementSibling.outerHTML||'').slice(0,200),html:s.outerHTML.slice(0,600)})));
  console.log('== '+r+'\n'+JSON.stringify(o,null,1));}
 await b.close();})();
