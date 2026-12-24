// v217/p217 check on the live demo: headline factor gone (news.m == 1, no _up), Sleeper "Out" players get x.87 on rest of
// season, Edge list = Hashmark projection vs PPG with boom/bust odds; Edges/Gameday/Home pages render without NaN.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({bypassCSP:true});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(25000);
 const o=await p.evaluate(()=>{const has=typeof OUT217!=='undefined';const ns=Object.values(PL).filter(p=>p.news);
  const outs=Object.values(PL).filter(p=>/^out/i.test(String(p.inj||""))).slice(0,6).map(p=>({n:p.name,inj:String(p.inj).slice(0,20),ros:+(rosPPG(p)||0).toFixed(2)}));
  const ex=exploits();return {v217:has,news:ns.length,mNot1:ns.filter(p=>p.news.m!==1).length,up:Object.values(PL).filter(p=>p._up).length,outs,
   edges:ex.length,withBB:ex.filter(e=>e.bb217).length,top:ex.slice(0,10).map(e=>({n:e.p.name,pos:e.p.pos,sc:e.score,exp:+e.exp.toFixed(1),hm:+(hmProj(e.p).m).toFixed(1),ppg:+(e.p.ppg??e.p.proj).toFixed(1),boom:e.ceil!=null?+e.ceil.toFixed(2):null,bust:e.dud!=null?+e.dud.toFixed(2):null,inj:e.p.inj||null,c:e.R.slice(0,2).map(r=>r[1])})),
   sorted:ex.every((e,i)=>!i||ex[i-1].e>=e.e)};});
 console.log(JSON.stringify(o,null,1));
 for(const r of ['gameday','home','edges']){await p.evaluate(r=>{location.hash=r},r);await p.waitForTimeout(2500);const t=await p.evaluate(()=>document.querySelector('#view').innerText);
  console.log('PAGE',r,t.length,'bad',/NaN|undefined|\+-/.test(t),(t.match(/.{0,60}(Boom odds|Bust odds|boom|How the score works|Best edges).{0,160}/g)||[]).slice(0,5));}
 console.log('ERR',errs.length,errs.slice(0,5));await b.close();})();
