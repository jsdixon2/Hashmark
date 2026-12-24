// v221: record + standing under each team on Matchup and a League > Matchups game view (live demo league, real records).
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({bypassCSP:true,viewport:{width:390,height:844}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(15000);
 await p.evaluate(()=>{location.hash='matchup'});await p.waitForTimeout(3000);
 console.log('MATCHUP',await p.evaluate(()=>[...document.querySelectorAll('.mhd h2')].map(h=>h.innerText+' -> '+((h.nextElementSibling&&h.nextElementSibling.classList.contains('mh221'))?h.nextElementSibling.innerText:'(none)')).join(' | ')));
 console.log('STANDINGS',await p.evaluate(()=>{const L=S.L;return L.teams.map((t,i)=>({i,n:t.name,r:t.w+'-'+t.l,s:standing(L,i).r})).sort((a,b)=>a.s-b.s).map(x=>x.s+'. '+x.r).join(', ');}));
 const ti=await p.evaluate(()=>{const L=S.L,me=mineIdx(L);return L.teams.findIndex((_,i)=>i!==me);});
 await p.evaluate(t=>{location.hash='matchup-vs-'+S.leagues.indexOf(S.L)+'-'+t},ti);await p.waitForTimeout(3000);
 console.log('VS',await p.evaluate(()=>[...document.querySelectorAll('.mhd .mh221')].map(e=>e.innerText).join(' | ')));
 console.log('ERR',errs.length,errs.slice(0,3));await b.close();})();
