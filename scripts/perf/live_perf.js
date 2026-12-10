// Real-world launch measurement against the live site (owner 2026-12-07: "extremely slow and laggy" after signing in and
// opening the Locker). Runs in Actions (the cloud sessions can't reach Sleeper). Every page call has a time limit, so a
// frozen page still gives numbers: responsiveness pings, request counts by endpoint (ids masked) and a CPU profile.
// Usage: node live_perf.js <sleeper username> [cpu x] [seconds]
const {chromium}=require('playwright');
const USER=process.argv[2],THR=+(process.argv[3]||1),SECS=+(process.argv[4]||90),SITE=process.env.SITE||'https://hashmarkff.com/';
const mask=u=>{try{const x=new URL(u);return x.host+x.pathname.replace(/\d{6,}/g,'#').replace(/\/user\/[^/]+/,'/user/U').replace(/\/\d{4}\b/g,'/Y').replace(/\/\d{1,2}$/,'/W');}catch(e){return u.slice(0,60);}};
const race=(pr,ms)=>Promise.race([pr,new Promise(r=>setTimeout(()=>r('TIMEOUT'),ms))]);
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
 if(!process.env.NEWUSER)await ctx.addInitScript(u=>{try{if(!localStorage.getItem('hm_user'))localStorage.setItem('hm_user',u);}catch(e){}},USER);
 await ctx.addInitScript(()=>{window.__h=null;setInterval(()=>{try{if(window.__h==null&&typeof S!=='undefined'&&S.mode==='live'){const v=document.querySelector('#view'),g=document.querySelector('#gate');if(v&&/Week \d+/.test(v.innerText||'')&&!(g&&g.classList.contains('on')))window.__h=Math.round(performance.now());}}catch(e){}},100);});
 for(const run of ['first launch','reopen']){
  const p=await ctx.newPage();const cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:THR});if(process.env.NET==='4g'){await cdp.send('Network.enable');await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:150,downloadThroughput:1.2e6,uploadThroughput:4e5});}
  const req={},bytes={},tl=[];let nreq=0;const t0=Date.now();
  p.on('request',r=>{nreq++;const k=mask(r.url());req[k]=(req[k]||0)+1;tl.push([Date.now()-t0,k]);});
  const bad={};p.on('response',r=>{if(r.status()>=400){const k=r.status()+' '+mask(r.url());bad[k]=(bad[k]||0)+1;}});p.on('requestfailed',r=>{const k='FAILED '+(r.failure()||{}).errorText+' '+mask(r.url());bad[k]=(bad[k]||0)+1;});
  p.on('requestfinished',async r=>{try{const s=await r.sizes();const k=mask(r.url());bytes[k]=(bytes[k]||0)+s.responseBodySize;}catch(e){}});
  await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:4000});await cdp.send('Profiler.start');
  await p.goto(SITE,{waitUntil:'commit'});
  let tSub=null;if(process.env.NEWUSER&&run==='first launch'){try{await p.waitForSelector('#gU',{timeout:30000});const tf=await p.evaluate(()=>Math.round(performance.now()));await p.waitForTimeout(600);await p.tap('#gU').catch(()=>p.click('#gU'));
    await p.keyboard.type(USER,{delay:140});await p.keyboard.press('Enter');tSub=await p.evaluate(()=>Math.round(performance.now()));console.log(run,'sign-in form ready at',tf,'ms, submitted at',tSub,'ms');}catch(e){console.log('new-user flow failed',e.message);}}
  const pings=[];let live=null,stuck=0,locker=null;
  for(let s=1;s<=SECS;s++){await new Promise(r=>setTimeout(r,1000));const ts=Date.now();
    const st=await race(p.evaluate(()=>({m:typeof S!=='undefined'&&S.mode,n:typeof S!=='undefined'&&(S.leagues||[]).length,r:location.hash,h:typeof HX!=='undefined'&&HX&&HX.data?1:0,txt:(document.querySelector('#view')||{}).innerText?.slice(0,0)})),4000);
    const dt=Date.now()-ts;pings.push(st==='TIMEOUT'?'X':dt);
    if(st!=='TIMEOUT'){if(st.m==='live'&&live==null){live=Date.now()-t0;console.log(run,'live with',st.n,'leagues at',live,'ms');await race(p.evaluate(()=>{window.__k={};const stk=()=>(new Error().stack||'').split('\n').slice(3,6).map(x=>x.trim().replace(/^at /,'').replace(/ \(.*:(\d+):\d+\)/,':$1')).join('<');
      for(const f of ['rebuildLive','computeAll','wl165Warm','withLeague','hxLoad','render']){const o=window[f];if(typeof o!=='function')continue;window[f]=function(){const k=f+' '+stk();__k[k]=(__k[k]||0)+1;return o.apply(this,arguments);};}}),4000);}
      if(live!=null&&s===Math.ceil(live/1000)+15){await race(p.evaluate(()=>{location.hash='#stats';}),3000);locker=Date.now();}
      if(locker&&typeof locker==='number'&&st.r==='#stats'){const ok=await race(p.evaluate(()=>/Sleeper-wide/i.test(document.querySelector('#view')?.innerText||'')),3000);if(ok===true){console.log(run,'Locker shows Sleeper-wide after',Date.now()-locker,'ms');locker='done';}}}
  }
  try{const fcp=await race(p.evaluate(()=>{const e=performance.getEntriesByName('first-contentful-paint')[0];const n=performance.getEntriesByType('navigation')[0];return {fcp:e?Math.round(e.startTime):null,dom:n?Math.round(n.domContentLoadedEventEnd):null,load:n?Math.round(n.loadEventEnd):null};}),3000);console.log(run,'paint',JSON.stringify(fcp),'· total',Math.round(Object.values(bytes).reduce((a,b)=>a+b,0)/1024),'KB transferred (bodies)',process.env.NET==='4g'?'· 4G throttle':'');}catch(e){}
  try{const hh=await race(p.evaluate(()=>window.__h),3000);if(hh&&hh!=='TIMEOUT')console.log(run,'Huddle on screen at',hh,'ms',tSub?`(${hh-tSub} ms after submit)`:'');}catch(e){}
  try{const nums=await race(p.evaluate(()=>(S.leagues||[]).map((L,i)=>{let d=null,g=null;try{d=leagueSummary(L);}catch(e){}try{g=leagueDigest(L);}catch(e){}return [i,d&&d.wp!=null?+(+d.wp).toFixed(4):null,d&&d.as!=null?+(+d.as).toFixed(1):null,d&&d.bs!=null?+(+d.bs).toFixed(1):null,g&&g.mv?g.mv.length:null,g&&g.tr?g.tr.length:null];})),20000);console.log(run,'numbers [league, win chance, proj, opp proj, moves, trade ideas]:',JSON.stringify(nums));}catch(e){}
  console.log(run,'failed or error responses:',JSON.stringify(bad));
  console.log(run,`CPU ${THR}x · ${nreq} requests · pings (ms per 1 s check, X = page frozen 4 s+):`,pings.join(' '));
  const kk=await race(p.evaluate(()=>window.__k),5000);if(kk&&kk!=='TIMEOUT'){console.log(' calls after live (fn caller chain: count):');Object.entries(kk).sort((a,b)=>b[1]-a[1]).slice(0,25).forEach(([k,v])=>console.log(`  ${String(v).padStart(5)}  ${k.slice(0,160)}`));}
  const rq=Object.entries(req).sort((a,b)=>b[1]-a[1]);console.log(' requests by endpoint:');rq.slice(0,35).forEach(([k,v])=>console.log(`  ${String(v).padStart(5)}  ${String(Math.round((bytes[k]||0)/1024)).padStart(6)} KB  ${k}`));
  const per10={};tl.forEach(([t])=>{const k=Math.floor(t/10000)*10;per10[k]=(per10[k]||0)+1;});console.log(' requests per 10 s:',JSON.stringify(per10));
  const prof=await race(cdp.send('Profiler.stop'),30000);
  if(prof==='TIMEOUT'){console.log(' profiler stop timed out');}else{const {profile}=prof;const self={},tot2={},byId={},par={};for(const n of profile.nodes){byId[n.id]=n;for(const c of (n.children||[]))par[c]=n.id;}
   const app=f=>/hashmarkff|index\.html|\/$/.test(f.url)&&!/\.js$/.test(f.url);
   profile.samples.forEach((id,i)=>{const d=(profile.timeDeltas[i]||0)/1000;const f=byId[id].callFrame;const k=(f.functionName||'(anon)')+(app(f)?':'+f.lineNumber:' '+(f.url.split('/').pop()||f.url).slice(0,30));self[k]=(self[k]||0)+d;
     const seen=new Set();let x=id;while(x){const g=byId[x].callFrame;if(g.functionName&&app(g)){const kk=g.functionName+':'+g.lineNumber;if(!seen.has(kk)){seen.add(kk);tot2[kk]=(tot2[kk]||0)+d;}}x=par[x];}});
   console.log(' top self time (ms):');Object.entries(self).filter(([k])=>!/\(idle\)|\(program\)/.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,25).forEach(([k,v])=>console.log(`  ${String(Math.round(v)).padStart(7)}  ${k}`));
   console.log(' top inclusive app functions (ms):');Object.entries(tot2).sort((a,b)=>b[1]-a[1]).slice(0,40).forEach(([k,v])=>console.log(`  ${String(Math.round(v)).padStart(7)}  ${k}`));}
  await race(p.close(),10000);}
 await b.close();process.exit(0);})();
