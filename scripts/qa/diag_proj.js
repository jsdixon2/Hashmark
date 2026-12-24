// Why does a player's Hashmark projection differ from Sleeper's? Live demo, names in NAMES (comma list).
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';const NAMES=(process.env.NAMES||'Malik Willis,Tyrone Tracy').split(',');
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({bypassCSP:true,viewport:{width:390,height:844}})).newPage();
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&!document.querySelector('#gate.on'),null,{timeout:120000});await p.waitForTimeout(8000);
 const r=await p.evaluate(N=>Object.values(PL).filter(x=>N.some(n=>(x.name||'').startsWith(n))).map(x=>{const row=LIVE.proj[x.id]||null;let h=null;try{h=hmProj(x);}catch(e){h=String(e);}
   return {name:x.name,team:x.team,pos:x.pos,inj:x.inj||null,proj:x.proj,ros:x.ros,ppg:x.ppg,wk:wkProj(x),h:h&&{m:h.m,out:h.out,bye:h.bye,nosl:h.nosl204},ns:typeof ns204==='function'?ns204(x):null,
     row:row&&Object.fromEntries(Object.entries(row).filter(([k])=>/^pts|gp|pass_att|rush_att|rec$/.test(k))),news:x.news?{out:x.news.out,rep:x.news.rep}:null,g:(()=>{try{const g=gameOf(x);return g?{bye:g.bye,final:g.final}:null;}catch(e){return null;}})()};}),NAMES);
 console.log(JSON.stringify(r,null,1));await b.close();})();
