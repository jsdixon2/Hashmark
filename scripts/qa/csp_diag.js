// Diagnose a site's start-up under its Content-Security-Policy: opens SITE, starts the demo, and prints console
// errors/warnings, CSP violations, failed requests and the app's mode every 5 s for 90 s. Usage: SITE=... node csp_diag.js
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();console.log('chromium',b.version());
  const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();
  p.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('CONSOLE',m.type(),m.text().slice(0,220));});
  p.on('pageerror',e=>console.log('PAGEERROR',e.message.slice(0,220)));
  p.on('requestfailed',r=>console.log('REQFAIL',r.url().slice(0,120),(r.failure()||{}).errorText));
  await ctx.exposeFunction('__v',v=>console.log('CSP',v));
  await ctx.addInitScript(()=>document.addEventListener('securitypolicyviolation',e=>window.__v&&window.__v(e.violatedDirective+' '+(e.blockedURI||'inline')+' '+(e.sample||'').slice(0,80))));
  const r=await p.goto(SITE);console.log('status',r.status(),'csp',(r.headers()['content-security-policy']||'none').slice(0,80));
  await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
  for(let i=0;i<18;i++){await p.waitForTimeout(5000);const st=await p.evaluate(()=>({mode:typeof S!=='undefined'?S.mode:'no S',n:typeof S!=='undefined'&&S.leagues?S.leagues.length:0,route:location.hash}));
    console.log('t+'+(5*(i+1))+'s',JSON.stringify(st));if(st.mode==='live'&&st.n)break;}
  await b.close();})();
