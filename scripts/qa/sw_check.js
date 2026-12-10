// App-shell check: after the first visit, launches come from the service worker; an unchanged site never signals an
// update. Usage: SITE=... node scripts/qa/sw_check.js
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844}});
 await ctx.addInitScript(()=>{window.__upd=0;try{navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.t==='hm-update')window.__upd++;});}catch(e){}});
 for(let i=0;i<4;i++){const p=await ctx.newPage();const cdp=await ctx.newCDPSession(p);await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1.2e6,uploadThroughput:4e5});
  let sw=null;p.on('response',r=>{if(r.request().resourceType()==='document')sw=r.fromServiceWorker();});
  await p.goto(SITE,{waitUntil:'load'});await p.waitForTimeout(8000);
  const o=await p.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0],f=performance.getEntriesByName('first-contentful-paint')[0];return {ctl:!!navigator.serviceWorker.controller,resp:Math.round(n.responseEnd),fcp:f?Math.round(f.startTime):null,upd:window.__upd,gate:!!document.querySelector('#gU')};});
  console.log('visit',i+1,'fromSW',sw,JSON.stringify(o));await p.close();}
 await b.close();})();
