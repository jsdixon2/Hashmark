// Visit every page of the live app in the demo league (real data, anonymised) and report broken-looking output:
// NaN/undefined/null text, impossible numbers, horizontal overflow, empty cards, script errors, slow pages.
// Usage: SITE=https://hashmarkff.com/ node scripts/qa/crawl_live.js   (Actions only: needs Sleeper/cdn)
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';const W=+(process.env.W||390);
const waitFn=async(p,f,o)=>{const end=Date.now()+((o&&o.timeout)||30000);for(;;){if(await p.evaluate(f).catch(()=>false))return;if(Date.now()>end)throw new Error('waitFn timeout');await p.waitForTimeout(250);}}; // polls with evaluate: works under the site's CSP (old Playwright's waitForFunction needs eval)
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:W,height:844},isMobile:W<700,hasTouch:W<700});
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push('pageerror: '+e.message.slice(0,200)+' @ '+String(e.stack||'').split('\n').slice(1,5).map(x=>x.trim()).join(' < ').slice(0,400)));p.on('console',m=>{if(m.type()==='error'&&!/Failed to load resource/.test(m.text()))errs.push('console: '+m.text().slice(0,200));});
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await waitFn(p,()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,{timeout:120000});await p.waitForTimeout(25000);
 const info=await p.evaluate(()=>({nl:S.leagues.length,week:S.week,ids:Object.values(PL).filter(x=>['QB','RB','WR','TE'].includes(x.pos)&&x.team&&x.team!=='FA').sort((a,b)=>(b.val||0)-(a.val||0)).slice(0,4).map(x=>x.id),
   game:(typeof GAMES!=='undefined'&&GAMES[0])?GAMES[0].a+'-'+GAMES[0].h:null,team:(typeof GAMES!=='undefined'&&GAMES[0])?GAMES[0].a:'KC'}));
 console.log('demo: week',info.week,'leagues',info.nl);
 const routes=["home","devy","edges","gameday","gm","league","legal","matchup","moves","mymatch","myteam","news","nfl","players","prep","report","roster","rules","scout","stats","team","tm","trade","trade-calc","trade-finder","trends","tupd","tx","waivers","week","wire","wrapped","nfl-"+info.team,"team-0","team-1","matchup-0"].concat(info.ids.map(i=>'player-'+i));
 let nIss=0;
 for(const r of routes){errs.length=0;const t0=Date.now();
  await p.evaluate(r=>{location.hash='#'+r;},r);await p.waitForTimeout(r==='home'?2500:1200);
  const res=await p.evaluate(()=>{const sh=document.querySelector('#sheet:not([hidden]) #sheetB');const v=document.querySelector('#view');const root=(sh&&sh.innerText.trim())?sh:v;const t=(root&&root.innerText)||'';
    const bad=[];const re=/(NaN|undefined|\bnull\b|\[object Object\]|Infinity|\+-\d|−-\d|\$-\d)/gm;let m;while((m=re.exec(t))&&bad.length<5)bad.push(t.slice(Math.max(0,m.index-60),m.index+30).replace(/\n/g,' ⏎ '));
    const big=[];const re2=/(\d{3,}\.\d) (?:proj|projected|pts\b|points\b)/g;while((m=re2.exec(t))&&big.length<3){if(+m[1]>90&&!/team|lineup|total|vs/i.test(t.slice(Math.max(0,m.index-40),m.index)))big.push(t.slice(Math.max(0,m.index-50),m.index+20).replace(/\n/g,' ⏎ '));}
    const over=[];for(const el of (root?root.querySelectorAll('*'):[])){const rc=el.getBoundingClientRect();if(!rc.width||rc.right<=innerWidth+2)continue;let q=el.parentElement,ok=false;while(q&&q!==document.body){const cs=getComputedStyle(q);if(/(auto|scroll|hidden)/.test(cs.overflowX)){ok=true;break;}q=q.parentElement;}if(!ok){over.push((el.tagName+'.'+String(el.className).split(' ')[0]).slice(0,30)+' "'+(el.innerText||'').trim().slice(0,30)+'"');if(over.length>2)break;}}
    const empty=[...(root?root.querySelectorAll('section.pan'):[])].filter(s=>s.offsetHeight>0&&!s.closest('details:not([open])')&&s.innerText.trim().split('\n').filter(Boolean).length<=1&&!s.querySelector('canvas,svg,img')).map(s=>s.innerText.trim().slice(0,40)).slice(0,3);
    const hh=root?root.innerHTML:'';const j=hh.search(/\+-\d|\+−\d|>\+<\/?\w*>?-/);const ctx=j>=0?hh.slice(Math.max(0,j-260),j+60):null;return {bad,big,over,empty,len:t.length,nf:/Page not found/.test(t),ctx};});
  const ms=Date.now()-t0;const iss=[];
  if(res.bad.length)iss.push('text: '+res.bad.join(' || '));if(res.ctx)iss.push('html near +-: '+res.ctx.replace(/\s+/g,' '));if(res.big.length)iss.push('big number: '+res.big.join(' || '));if(res.over.length)iss.push('wider than the screen: '+res.over.join(', '));
  if(res.empty.length)iss.push('empty card: '+res.empty.join(' | '));if(res.nf)iss.push('PAGE NOT FOUND');if(res.len<60)iss.push(`almost empty (${res.len} chars)`);if(errs.length)iss.push(errs.join(' || '));
  if((process.env.SHOTS||'').split(',').includes(r)){const buf=await p.screenshot({type:'jpeg',quality:45,fullPage:false});console.log('SHOTB64 '+r+' '+buf.toString('base64'));}
  if(iss.length){nIss++;console.log(`#${r}\n   `+iss.join('\n   '));}}
 console.log(`pages checked: ${routes.length}, with issues: ${nIss}`);await b.close();})();
