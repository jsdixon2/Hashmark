// More real app screens from the live demo league for feature posts (Locker, edges, Devy Lab, War Room, value over time,
// Time Machine Draft, Moves, report card). Runs in GitHub Actions (brand-features.yml).
const {chromium}=require('playwright');const fs=require('fs');const OUT=process.argv[2]||'shots2';fs.mkdirSync(OUT,{recursive:true});
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},deviceScaleFactor:3,colorScheme:'dark'});
const p=await ctx.newPage();p.on('pageerror',e=>console.log('pageerror',e.message));
await p.goto('https://hashmarkff.com/',{waitUntil:'domcontentloaded'});await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
for(let i=0;i<60;i++){await p.waitForTimeout(3000);const st=await p.evaluate(()=>[typeof S!=='undefined'&&S.demo184,typeof S!=='undefined'&&S.mode,!!document.querySelector('#gate.on')]);
  if(st[0]&&st[1]==='live'&&!st[2])break;if(i===59)throw new Error('demo did not open');}
await p.waitForTimeout(25000);  // history (Locker) loads after launch
const clean=async()=>{await p.evaluate(()=>{document.querySelectorAll('.dm184,.snapbar').forEach(e=>e.remove());window.scrollTo(0,0);});await p.waitForTimeout(400);};
const txt=()=>p.evaluate(()=>document.querySelector('#view').innerText.slice(0,160).replace(/\n/g,' | '));
const shot=async(route,name,{scroll=0,wait=4000,before=null}={})=>{await p.evaluate(r=>location.hash=r,route);await p.waitForTimeout(wait);await clean();
  if(before)await before();if(scroll)await p.evaluate(y=>window.scrollTo(0,y),scroll);await p.waitForTimeout(600);
  await p.screenshot({path:`${OUT}/${name}.png`});console.log('shot',name,await txt());};
await shot('stats','locker',{wait:6000});
await shot('edges','edges');
await shot('devy','devy',{wait:9000});
await shot('prep','warroom',{wait:6000});
await p.evaluate(()=>location.hash='tm');await p.waitForTimeout(6000);
for(let k=0;k<7;k++){const r=await p.$('[data-tm177roll]');if(r){await r.click().catch(()=>{});await p.waitForTimeout(900);}const pk=await p.$('[data-tm177p]');if(!pk)break;await pk.click().catch(()=>{});await p.waitForTimeout(900);}
await p.waitForTimeout(3000);await clean();await p.waitForTimeout(500);await p.screenshot({path:`${OUT}/timemachine.png`});console.log('shot timemachine',await txt());
await shot('moves','moves');
await shot('report','report');
// value over time: open the best deal from the Trade Lab hub in the calculator, scroll to the chart
await p.evaluate(()=>location.hash='trade');await p.waitForTimeout(5000);
const bt=await p.$('#view button:has-text("Build trade"), #view [data-d171]');if(bt){await bt.click();await p.waitForTimeout(6000);}
await clean();const y=await p.evaluate(()=>{const h=document.querySelector('#view .vp143');return h?h.getBoundingClientRect().top+scrollY-110:0;});
await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(800);await p.screenshot({path:`${OUT}/valuetime.png`});console.log('shot valuetime',y,await txt());
await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(500);await p.screenshot({path:`${OUT}/calc.png`});console.log('shot calc');
await b.close();})();
