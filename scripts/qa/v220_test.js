// v220 check on a site: injprof.json loads, player cards for injured / healthy players show the Injury history panel, no
// NaN or script errors. Prints panel text for a few players (public injury history only).
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({bypassCSP:true,viewport:{width:390,height:844}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(20000);
 const ids=await p.evaluate(()=>{const all=Object.values(PL).filter(x=>/^(QB|RB|WR|TE)$/.test(x.pos)&&x.val>2000);const inj=all.filter(x=>/^(out|ir|quest|doubt)/i.test(String(x.inj||""))).slice(0,4);return inj.concat(all.slice(0,2)).map(x=>x.id);});
 for(const id of ids){await p.evaluate(i=>{location.hash='player-'+i},id);await p.waitForTimeout(2200);await p.evaluate(()=>{location.hash='home'});await p.waitForTimeout(400);await p.evaluate(i=>{location.hash='player-'+i},id);await p.waitForTimeout(2200);
  const t=await p.evaluate(()=>{const s=document.querySelector('.ip220');return s?s.innerText.replace(/\n+/g,' | '):'(no panel)';});console.log('CARD',id,/NaN|undefined/.test(t)?'BAD':'',t.slice(0,700));}
 console.log('STATE',await p.evaluate(()=>IP220st+' players '+(IP220&&Object.keys(IP220.p||{}).length)));console.log('ERR',errs.length,errs.slice(0,5));await b.close();})();
