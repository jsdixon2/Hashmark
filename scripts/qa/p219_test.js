// p219 check on the live demo: questionable play rates (table vs body part / missed-last-week model), offseason value
// shading forced on for a few players (values unchanged in season), pages render; numbers only.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({bypassCSP:true});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(25000);
 const o=await p.evaluate(()=>{const q=Object.values(PL).filter(p=>/quest/i.test(String(p.inj||""))&&["QB","RB","WR","TE"].includes(p.pos)).slice(0,25).map(p=>{const r=q127Pct(p);return {n:p.name,pos:p.pos,inj:String(p.inj).slice(0,26),pr:r&&r.pr,b:r&&r.b219,missed:q219Missed(p),v:r&&r.v,txt:q127Txt(p)};});
  const off=inj219On();const ps=Object.values(PL).filter(p=>V219[p.pos]).sort((a,b)=>(b.val||0)-(a.val||0)).slice(0,60).filter((x,i)=>i%15===0);
  const f=ps.map(p=>{const v0=VAL.v[p.id]=VAL.v[p.id]||{};const keep=v0.injs,on=inj219On;v0.injs=[17,10,1];inj219On=()=>true;const r=[p.name,p.pos,p._mr,+inj219(p).toFixed(3)];inj219On=on;if(keep)v0.injs=keep;else delete v0.injs;return r;});
  return {q,offseasonNow:off,factors:f};});
 console.log(JSON.stringify(o,null,1));
 for(const r of ['home','roster','matchup','gameday','trade','waivers']){await p.evaluate(r=>{location.hash=r},r);await p.waitForTimeout(2000);const t=await p.evaluate(()=>document.querySelector('#view').innerText);console.log('PAGE',r,t.length,'bad',/NaN|undefined/.test(t),(t.match(/Plays about[^\n]{0,60}/g)||[]).slice(0,3));}
 console.log('ERR',errs.length,errs.slice(0,5));await b.close();})();
