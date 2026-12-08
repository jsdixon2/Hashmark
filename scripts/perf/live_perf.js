// Real-world launch measurement against the live site (owner 2026-12-07: "extremely slow and laggy" after signing in and
// opening the Locker). Runs in Actions (the cloud sessions can't reach Sleeper). Prints timings, long tasks, request counts
// by endpoint (numbers only, ids masked) and the top CPU functions. Usage: node live_perf.js <sleeper username> [cpu x]
const {chromium}=require('playwright');
const USER=process.argv[2],THR=+(process.argv[3]||4),SITE=process.env.SITE||'https://hashmarkff.com/';
const mask=u=>{try{const x=new URL(u);return x.host+x.pathname.replace(/\d{6,}/g,'#').replace(/\/user\/[^/]+/,'/user/U').replace(/\/\d{4}\b/g,'/Y').replace(/\/\d{1,2}$/,'/W');}catch(e){return u.slice(0,60);}};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,isMobile:true,hasTouch:true});
 await ctx.addInitScript(u=>{try{if(!localStorage.getItem('hm_user'))localStorage.setItem('hm_user',u);}catch(e){}
   window.__m={lt:[],marks:[]};try{new PerformanceObserver(l=>{for(const e of l.getEntries())__m.lt.push([Math.round(e.startTime),Math.round(e.duration)]);}).observe({type:'longtask',buffered:true});}catch(e){}},USER);
 for(const run of ['first launch','reopen']){
  const p=await ctx.newPage();const cdp=await ctx.newCDPSession(p);await cdp.send('Emulation.setCPUThrottlingRate',{rate:THR});
  const req={},bytes={};let nreq=0,inflight=0,maxin=0;
  p.on('request',r=>{nreq++;inflight++;maxin=Math.max(maxin,inflight);const k=mask(r.url());req[k]=(req[k]||0)+1;});
  p.on('requestfinished',async r=>{inflight--;try{const s=await r.sizes();const k=mask(r.url());bytes[k]=(bytes[k]||0)+s.responseBodySize;}catch(e){}});
  p.on('requestfailed',()=>inflight--);
  await cdp.send('Profiler.enable');await cdp.send('Profiler.setSamplingInterval',{interval:2000});await cdp.send('Profiler.start');
  const t0=Date.now();await p.goto(SITE,{waitUntil:'commit'});
  // time until live mode and leagues loaded
  let live=null;for(let i=0;i<240;i++){await p.waitForTimeout(250);const st=await p.evaluate(()=>({m:typeof S!=='undefined'&&S.mode,n:typeof S!=='undefined'&&(S.leagues||[]).length,hx:typeof HX!=='undefined'&&!!HX&&Object.keys(HX||{}).length})).catch(()=>({}));
    if(st.m==='live'&&st.n&&live==null){live=Date.now()-t0;console.log(run,'live with',st.n,'leagues at',live,'ms');}
    if(live!=null&&Date.now()-t0>live+20000)break;}
  // tap probes: how long does a dock tap take to show a new page
  const taps=[];for(const h of ['team','gm','home']){const tt=Date.now();await p.evaluate(h=>{const e=document.querySelector(`.dock [data-hub="${h}"]`);e&&e.click();},h);await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));taps.push([h,Date.now()-tt]);await p.waitForTimeout(1500);}
  // Locker (stats page)
  const tl=Date.now();await p.evaluate(()=>{location.hash='#stats';});
  let lock=null;for(let i=0;i<240;i++){await p.waitForTimeout(250);const ok=await p.evaluate(()=>/Sleeper-wide|SLEEPER-WIDE/i.test(document.querySelector('#view')?.innerText||'')).catch(()=>false);if(ok){lock=Date.now()-tl;break;}}
  console.log(run,'Locker content after',lock,'ms');
  await p.waitForTimeout(8000);
  const lt=await p.evaluate(()=>__m.lt);const tot=lt.reduce((a,x)=>a+x[1],0);
  console.log(run,`CPU ${THR}x · requests ${nreq} (max in flight ${maxin}) · long tasks ${lt.length}, ${tot} ms total, longest ${Math.max(0,...lt.map(x=>x[1]))} ms · taps ${JSON.stringify(taps)}`);
  console.log(' long tasks over 300 ms (start, ms):',JSON.stringify(lt.filter(x=>x[1]>300)));
  const rq=Object.entries(req).sort((a,b)=>b[1]-a[1]);console.log(' requests by endpoint:');rq.slice(0,30).forEach(([k,v])=>console.log(`  ${String(v).padStart(5)}  ${Math.round((bytes[k]||0)/1024)} KB  ${k}`));
  const {profile}=await cdp.send('Profiler.stop');const self={},tot2={},byId={};for(const n of profile.nodes)byId[n.id]=n;
  profile.samples.forEach((id,i)=>{const n=byId[id];const f=n.callFrame;const k=(f.functionName||'(anon)')+(/index\.html|\/$/.test(f.url)?':'+f.lineNumber:' '+(f.url.split('/').pop()||f.url).slice(0,30));self[k]=(self[k]||0)+(profile.timeDeltas[i]||0)/1000;});
  // inclusive time per function (named, app code)
  const par={};for(const n of profile.nodes)for(const c of (n.children||[]))par[c]=n.id;
  profile.samples.forEach((id,i)=>{const seen=new Set();let x=id;while(x){const f=byId[x].callFrame;if(f.functionName&&/index\.html|\/$/.test(f.url)){const k=f.functionName+':'+f.lineNumber;if(!seen.has(k)){seen.add(k);tot2[k]=(tot2[k]||0)+(profile.timeDeltas[i]||0)/1000;}}x=par[x];}});
  console.log(' top self time (ms):');Object.entries(self).filter(([k])=>!/\(idle\)|\(program\)/.test(k)).sort((a,b)=>b[1]-a[1]).slice(0,25).forEach(([k,v])=>console.log(`  ${String(Math.round(v)).padStart(6)}  ${k}`));
  console.log(' top inclusive app functions (ms):');Object.entries(tot2).sort((a,b)=>b[1]-a[1]).slice(0,30).forEach(([k,v])=>console.log(`  ${String(Math.round(v)).padStart(6)}  ${k}`));
  await p.close();}
 await b.close();})();
