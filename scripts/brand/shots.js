// Real app screens from the live demo league (hashmarkff.com), for Instagram posts. Runs in GitHub Actions.
const {chromium}=require('playwright');const fs=require('fs');const OUT=process.argv[2]||'shots';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,colorScheme:'dark'});
const p=await ctx.newPage();p.on('pageerror',e=>console.log('pageerror',e.message));
await p.goto('https://hashmarkff.com/',{waitUntil:'domcontentloaded'});await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
await p.waitForFunction(()=>window.S&&S.demo184&&S.mode==='live'&&!document.querySelector('#gate.on'),null,{timeout:120000});
await p.waitForTimeout(12000);
const clean=async()=>{await p.evaluate(()=>{document.querySelectorAll('.dm184,.snapbar').forEach(e=>e.remove());window.scrollTo(0,0);});await p.waitForTimeout(400);};
const shot=async(route,name,scroll=0)=>{await p.evaluate(r=>location.hash=r,route);await p.waitForTimeout(3500);await clean();if(scroll)await p.evaluate(y=>window.scrollTo(0,y),scroll);await p.waitForTimeout(500);
  await p.screenshot({path:`${OUT}/${name}.png`});console.log('shot',name,await p.evaluate(()=>document.querySelector('#view').innerText.slice(0,120).replace(/\n/g,' | ')));};
await shot('home','huddle');
const li=await p.evaluate(()=>S.L.id);await shot('matchup-'+li,'matchup');
await shot('trade','tradelab');
await shot('roster','roster');
await shot('wire','wire');
await shot('report','report');
const best=await p.evaluate(()=>{const t=S.L.teams.find(t=>t.mine);return t.players.map(i=>PL[i]).filter(Boolean).sort((a,b)=>(b.val||0)-(a.val||0))[0].id;});await shot('player-'+best,'player');
await b.close();})();
