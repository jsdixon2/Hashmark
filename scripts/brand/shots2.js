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
const tmWins=()=>p.evaluate(()=>{const t=document.querySelector('#view').innerText;const m=t.match(/computer-drafted lineups\s*(\d{1,2})\s*[–-]\s*(\d{1,2})/);return m?+m[1]:-1;});
let best=-1;for(let g=0;g<30;g++){if(g){const n=await p.$('[data-tm177new]');if(n){await n.click().catch(()=>{});await p.waitForTimeout(1200);}}
  for(let k=0;k<7;k++){const r=await p.$('[data-tm177roll]');if(r){await r.click().catch(()=>{});await p.waitForTimeout(700);}
    // pick the highest-scoring player shown in this roll
    const pk=await p.evaluateHandle(()=>{const bs=[...document.querySelectorAll('[data-tm177p]')];let top=null,tv=-1;for(const b of bs){const m=(b.closest('div,li,button')||b).innerText.match(/(\d+\.\d)\s*(PPR|ppg|PPR\/g)?/i);const v=m?+m[1]:0;if(v>tv){tv=v;top=b;}}return top;});
    const el=pk.asElement();if(!el)break;await el.click().catch(()=>{});await p.waitForTimeout(700);}
  await p.waitForTimeout(1500);best=await tmWins();console.log('tm game',g,'wins',best);if(best>=13)break;}
await p.evaluate(()=>scrollTo(0,0));await clean();await p.waitForTimeout(500);await p.screenshot({path:`${OUT}/timemachine.png`});console.log('shot timemachine',best,await txt());
await shot('moves','moves');
await shot('report','report');
// value over time: open the best deal from the Trade Lab hub in the calculator, scroll to the chart
await p.evaluate(()=>location.hash='trade');await p.waitForTimeout(5000);
const bt=await p.$('#view button:has-text("Build trade"), #view [data-d171]');if(bt){await bt.click();await p.waitForTimeout(6000);}
await clean();const y=await p.evaluate(()=>{const h=document.querySelector('#view .vp143');return h?h.getBoundingClientRect().top+scrollY-110:0;});
await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(800);await p.screenshot({path:`${OUT}/valuetime.png`});console.log('shot valuetime',y,await txt());
await p.evaluate(()=>scrollTo(0,0));await p.waitForTimeout(500);await p.screenshot({path:`${OUT}/calc.png`});console.log('shot calc');
await b.close();})();
