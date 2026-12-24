// Locker consistency check on the live demo: titles / finals / playoff record from the history analysis (top card) vs
// the Sleeper-wide panel (mrSeasons), per season, numbers only (the demo is anonymised). Usage: node diag_locker.js
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({bypassCSP:true,viewport:{width:390,height:844}})).newPage();
 p.on('pageerror',e=>console.log('pageerror',e.message.slice(0,200)));
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&!document.querySelector('#gate.on'),null,{timeout:120000});
 await p.evaluate(()=>{location.hash='#stats';});
 await p.waitForFunction(()=>typeof HX!=='undefined'&&HX.st==='ready',null,{timeout:180000}).catch(()=>console.log('HX not ready'));await p.waitForTimeout(3000);
 const r=await p.evaluate(()=>{const G=HX.data,uid=HXUID||S.uid||'demo-me';const M=(G.M||{})[uid]||{};
   const top={titles:M.titles,runner:M.runner,po:M.po,seasons:(M.seasons||[]).map(s=>({s:s.s,lg:s.lg,ch:s.ch,ru:s.ru,po:s.po,fin:s.fin,place:s.place}))};
   let rows=[];try{rows=mrSeasons(G,uid).map(x=>({s:x.s,skip:x.skip||null,place:x.place,champ:x.champ,pw:x.pw,pl:x.pl,po:x.po,complete:!x.live}));}catch(e){rows=String(e);}
   const ls=(G.LS||[]).map(x=>({s:x.season,complete:x.complete,size:x.size,pws:x.pws,prt:x.prt,bracket:(x.bracket||[]).map(q=>[q.r,q.m,q.t1,q.t2,q.w,q.l,q.p]),mine:x.rosters.filter(r=>r.uid===uid||(r.co||[]).includes(uid)).map(r=>r.rid)}));
   const line=[...document.querySelectorAll('#view p.sub')].map(x=>x.innerText).filter(t=>/titles/.test(t));const tops=[...document.querySelectorAll('#view .hxk')].slice(0,1).map(k=>k.innerText.replace(/\n/g,' | '));
   return {uid,line,tops,top,rows:rows.length,ls:ls.length};});
 console.log(JSON.stringify(r,null,1).slice(0,12000));await b.close();})();
