// p218 check on the live demo: IR/PUP/NFI players' rest-of-season (healthy x games-left share), Out players' 4-week
// vector (body-part availability curve), player cards for them render; no NaN; numbers only.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({bypassCSP:true});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(25000);
 const o=await p.evaluate(()=>{const has=typeof IR218!=='undefined';const all=Object.values(PL).filter(p=>/^(QB|RB|WR|TE)$/.test(p.pos));
  const ir=all.filter(p=>/^(IR|PUP|NFI)\b/i.test(String(p.inj||""))&&p.ppg>=6).slice(0,10).map(p=>{const s=p.inj;p.inj=null;const h=rosPPG(p);p.inj=s;return {n:p.name,inj:String(s).slice(0,18),ppg:+(p.ppg||0).toFixed(1),healthy:+h.toFixed(2),ros:+rosPPG(p).toFixed(2),left:ir218Left(p)};});
  const out=all.filter(p=>wvOut(p)&&!/^(ir|pup|nfi|sus)/i.test(String(p.inj||""))&&p.ppg>=6).slice(0,8).map(p=>({n:p.name,inj:String(p.inj).slice(0,22),body:ow218Body(p),vec:wvVec(p,S.L).map(x=>+x.toFixed(1)),rate:+(wvRate(p)||0).toFixed(1)}));
  return {p218:has,ir,out,irN:all.filter(p=>/^(IR|PUP|NFI)\b/i.test(String(p.inj||""))).length};});
 console.log(JSON.stringify(o,null,1));
 const ids=await p.evaluate(()=>Object.values(PL).filter(p=>/^(IR|PUP|NFI|Out)/i.test(String(p.inj||""))&&p.ppg>=6).slice(0,4).map(p=>p.id));
 for(const id of ids){await p.evaluate(i=>{location.hash='player-'+i},id);await p.waitForTimeout(1800);const t=await p.evaluate(()=>document.body.innerText);
  console.log('CARD',id,t.length,'bad',/NaN|undefined/.test(t),(t.match(/.{0,50}(Running hot|Partly real|some of it is real|Against tough defenses|Sell high|Rest of season).{0,90}/g)||[]).slice(0,3));}
 for(const r of ['home','team','roster','trade','waivers']){await p.evaluate(r=>{location.hash=r},r);await p.waitForTimeout(2000);const t=await p.evaluate(()=>document.querySelector('#view').innerText);console.log('PAGE',r,t.length,'bad',/NaN|undefined/.test(t));}
 console.log('ERR',errs.length,errs.slice(0,5));await b.close();})();
