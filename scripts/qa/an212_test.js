// v212 check: anonymous usage events. Records every beacon/fetch to /_p, walks the demo and (USER env) a real sign-in,
// then prints the events and fails loudly if any payload contains the username, a league id or a team/league name.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';const USER=process.env.HM_USER||'jackdixon';
async function run(b,label,fn){const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844}});
 await ctx.addInitScript(()=>{try{localStorage.setItem('hm_an_test','1');}catch(e){}window.__an=[];const sb=navigator.sendBeacon.bind(navigator);
  navigator.sendBeacon=(u,d)=>{if(String(u).includes('/_p')){d.text().then(t=>window.__an.push(t));}return sb(u,d);};
  const f=window.fetch;window.fetch=function(u,o){if(String(u).includes('/_p')&&o&&o.body)window.__an.push(String(o.body));return f.apply(this,arguments);};});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(String(e).slice(0,200)));
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.waitForTimeout(2500);
 const extra=await fn(p);await p.evaluate(()=>an212Flush(true));await p.waitForTimeout(800);
 const raw=await p.evaluate(()=>window.__an);const ev=[];for(const t of raw){try{for(const x of JSON.parse(t).b)ev.push(x);}catch(e){}}
 const leak=[];const ls=await p.evaluate(()=>{try{return (S.leagues||[]).flatMap(L=>[L.id,L.name,...(L.teams||[]).map(t=>t.name),...(L.teams||[]).map(t=>t.owner)]).filter(x=>x&&String(x).length>3).map(String);}catch(e){return [];}});
 const all=JSON.stringify(ev);for(const s of [USER,...ls])if(s&&all.toLowerCase().includes(s.toLowerCase()))leak.push(s.slice(0,3)+'…');
 console.log(`== ${label}: ${ev.length} events, leaks ${leak.length}${leak.length?' '+leak.join(','):''}, errors ${errs.length}`);
 for(const x of ev){const q={...x.p};delete q.distinct_id;delete q.$session_id;delete q.build;console.log(x.e,JSON.stringify(q));}
 if(extra)console.log('extra',JSON.stringify(extra));if(errs.length)console.log('errors',errs);await ctx.close();return leak.length;}
(async()=>{const b=await chromium.launch();let bad=0;
 bad+=await run(b,'demo',async p=>{await p.click('#gDemo');await p.waitForFunction(()=>S.mode==='live',null,{timeout:120000});await p.waitForTimeout(4000);
  for(const r of ['matchup','roster','gameday','wire']){await p.evaluate(r=>{location.hash=r;},r);await p.waitForTimeout(1500);}
  await p.evaluate(()=>{const id=Object.keys(PL)[0];openPS('player-'+id);});await p.waitForTimeout(800);
  await p.evaluate(()=>{location.hash='legal';});await p.waitForTimeout(1500);
  const txt=await p.evaluate(()=>{const h=[...document.querySelectorAll('#view h3')].map(x=>x.textContent);const btn=document.querySelector('[data-an212]');return {h,btn:btn&&btn.textContent};});
  await p.click('[data-an212]');await p.waitForTimeout(600);const off=await p.evaluate(()=>({noan:localStorage.getItem('hm_noan'),on:an212On(),btn:(document.querySelector('[data-an212]')||{}).textContent}));
  await p.evaluate(()=>{location.hash='home';});await p.waitForTimeout(1200);return {legal:txt,afterOff:off};});
 bad+=await run(b,'signin',async p=>{await p.fill('#gU',USER);await p.press('#gU','Enter');await p.waitForFunction(()=>S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:150000});await p.waitForTimeout(5000);
  await p.evaluate(()=>{location.hash='stats';});await p.waitForTimeout(1500);return null;});
 await b.close();if(bad){console.log('LEAK FOUND');process.exit(1);}})();
