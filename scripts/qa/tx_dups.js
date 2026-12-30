// Demo league: are repeated headings on the Transactions page different transactions? (anonymised data only)
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,serviceWorkers:'block'});const p=await ctx.newPage();
 await p.goto(SITE);await p.waitForTimeout(3000);await p.click('#gDemo').catch(()=>{});
 for(let i=0;i<60;i++){if(await p.evaluate(()=>typeof S!=='undefined'&&S.leagues&&S.leagues.length&&!WARM202&&S.demo184).catch(()=>false))break;await p.waitForTimeout(1000);}
 await p.evaluate(()=>go('tx'));await p.waitForTimeout(6000);
 const o=await p.evaluate(()=>{const L=S.L,t=(L.tx||[]);const ids=t.map(x=>x.transaction_id||x.id);const sig=x=>[x.type,x.status,(x.roster_ids||[]).slice().sort().join('+'),Object.keys(x.adds||{}).sort().join(','),x.created||x.status_updated].join('|');
  const tr=t.filter(x=>x.type==='trade');return {n:t.length,uniqueIds:new Set(ids).size,uniqueContent:new Set(t.map(sig)).size,trades:tr.map(x=>[x.leg,(x.roster_ids||[]).join('+'),Object.keys(x.adds||{}).length+' players',new Date(x.created||0).toISOString().slice(0,10)].join(' '))};});
 console.log('TXD '+JSON.stringify(o));
 const txt=await p.evaluate(()=>document.querySelector('#view').innerText);for(const k of ['Fourth & Forever and Snap Count Syndicate','Snap Count Syndicate and Your team','Garbage Time Heroes'])for(const m of [...txt.matchAll(new RegExp(k.replace(/[&]/g,'\\&'),'gi'))].slice(0,4))console.log('TXC '+k+' :: '+txt.slice(m.index,m.index+170).replace(/\n/g,' / '));
 await b.close();})();
