// Which players the headline rules (applyNews) are adjusting right now, vs Sleeper's own status and projection.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({bypassCSP:true});await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(25000);
 const o=await p.evaluate(()=>{const out=[];for(const p of Object.values(PL)){if(!p.news)continue;const lp=LIVE.players&&LIVE.players[p.id]||{},pr=LIVE.proj&&LIVE.proj[p.id];
   out.push({n:p.name,pos:p.pos,m:+p.news.m.toFixed(3),out:p.news.out,st:lp.injury_status||null,slp:pr?+(pr.pts_half_ppr||0).toFixed(1):null,wk:+(wkProj(p)||0).toFixed(1),ros:+(rosPPG(p)||0).toFixed(1),
     h:p.news.why?p.news.why.t.slice(0,110):null,tags:p.news.why&&p.news.why._p?p.news.why._p.length:null});}
  return out.sort((a,b)=>(b.slp||0)-(a.slp||0));});
 console.log('N',o.length);o.forEach(x=>console.log(JSON.stringify(x)));await b.close();})();
