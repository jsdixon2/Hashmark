// Lists RBs the v208 next-man-up rule boosts this week (live demo, fresh Sleeper player list) with the out lead back.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext();const p=await ctx.newPage();
 await p.route('**/players-lite.json',r=>r.abort());
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(25000);
 const o=await p.evaluate(()=>{if(typeof nm208Team!=='function')return {missing:true};const teams=[...new Set(Object.values(ADV.p).filter(a=>a.pos==='RB').map(a=>a.team))];const out=[];
  for(const t of teams){const T=nm208Team(t);if(T.next){const pl=LIVE.players[T.next]||{};const h=hmProj({id:T.next,pos:'RB',team:t,name:pl.full_name});
   const outs=Object.entries(ADV.p).filter(([id,a])=>a.pos==='RB'&&(LIVE.players[id]||{}).team===t&&/^(out|ir|doubtful|pup|sus|na)/i.test((LIVE.players[id]||{}).injury_status||'')).map(([id,a])=>(LIVE.players[id]||{}).full_name+' '+(LIVE.players[id]||{}).injury_status+' cs3 '+a.cs3);
   out.push({team:t,next:pl.full_name,share:T.share,vac:T.vac,proj:h&&h.m,f:h&&h.nm208&&h.nm208.f,sleeper:(LIVE.proj[T.next]||{}).pts_ppr,outs});}}return {week:S.week,out};});
 console.log(JSON.stringify(o,null,1));await b.close();})();
