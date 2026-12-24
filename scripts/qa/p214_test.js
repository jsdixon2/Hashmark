// p214 check: Huddle matchup rows show live points for BOTH teams once a matchup is live, with the projection on its own line.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(20000);
 await p.evaluate(()=>{location.hash='#home';});await p.waitForTimeout(2500);
 const o=await p.evaluate(()=>({rows:[...document.querySelectorAll('.hdm .hdrow')].map(e=>e.innerText.replace(/\n/g,' | ')),
   sum:S.leagues.map(L=>{const d=leagueSummary(L);return d&&{live:d.live,as:d.as,bs:d.bs,la:d.la,lb:d.lb,ap:d.ap,bp:d.bp};})}));
 console.log(JSON.stringify(o));
 const el=await p.$('.hdm');if(el){await el.scrollIntoViewIfNeeded();console.log('SHOTB64 '+(await el.screenshot({type:'jpeg',quality:70})).toString('base64'));}
 console.log('errors',JSON.stringify(errs.slice(0,5)));await b.close();})();
