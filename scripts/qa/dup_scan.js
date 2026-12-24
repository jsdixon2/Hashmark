// Duplicate-information scan (owner 2026-12-11 after "54°F, 54°F"): every page of the demo + player cards + game sheets.
// Flags: a piece repeated inside one line (split on · , | ;), the same line twice in a row, doubled words,
// the same sentence twice inside one card. Prints each finding with its page. SITE env.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
const ROUTES=["home","myteam","matchup-0","roster","team","league","wire","tx","rules","gm","moves","waivers","trade","trade-calc","trade-finder","trends","players","edges","gameday","news","scout","devy","nfl","tm","stats","report","week","prep","legal"];
const waitFn=async(p,f,o)=>{const end=Date.now()+((o&&o.timeout)||30000);for(;;){if(await p.evaluate(f).catch(()=>false))return;if(Date.now()>end)throw new Error('waitFn timeout');await p.waitForTimeout(250);}}; // polls with evaluate: works under the site's CSP (old Playwright's waitForFunction needs eval)
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();
 const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await waitFn(p,()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,{timeout:120000});await p.waitForTimeout(20000);
 const scan=async(where,sel)=>p.evaluate(([where,sel])=>{const out=[];const root=document.querySelector(sel);if(!root)return out;
   root.querySelectorAll('details').forEach(d=>d.open=true);
   const norm=s=>s.toLowerCase().replace(/\s+/g,' ').trim();
   const lines=root.innerText.split('\n').map(s=>s.trim()).filter(Boolean);
   lines.forEach((l,i)=>{
     const parts=l.split(/\s+·\s+|,\s+|\s+\|\s+|;\s+/).map(norm).filter(x=>x.length>=3&&!/^\d+(\.\d+)?%?$/.test(x)&&!/^(vs|proj|live|final|bye|out|q|ir)$/.test(x));
     const seen={};parts.forEach(x=>{if(seen[x])out.push(['repeat in line',x,l]);seen[x]=1;});
     const w=l.match(/\b([A-Za-z]{2,})\s+\1\b/i);if(w&&!/^(no|ha|so|go|bye)$/i.test(w[1]))out.push(['doubled word',w[0],l]);
     if(i&&norm(l)===norm(lines[i-1])&&l.length>3&&!/^\d/.test(l))out.push(['same line twice',l,'']);
   });
   root.querySelectorAll('.card,.pan,section,.sheet,.hdm,.wst').forEach(c=>{const ss=(c.innerText||'').split(/(?<=[.!?])\s+|\n/).map(norm).filter(x=>x.length>=25);const seen={};
     ss.forEach(x=>{if(seen[x]===1)out.push(['sentence twice in a card',x,'']);seen[x]=(seen[x]||0)+1;});});
   return out.map(o=>[where,...o]);},[where,sel]);
 const all=[];
 for(const r of ROUTES){try{await p.evaluate(r=>{location.hash='#'+r;},r);await p.waitForTimeout(2200);all.push(...await scan(r,'#view'));}catch(e){all.push([r,'scan error',e.message,'']);}}
 // player cards: starters on my roster + a few others
 const ids=await p.evaluate(()=>{const L=S.L||S.leagues[0];const t=L.teams[mineIdx(L)];return (t.players||t.roster||[]).map(x=>x.id||x).slice(0,10);});
 for(const id of ids){try{await p.evaluate(id=>openPS(id),id);await p.waitForTimeout(1500);
   for(const tab of await p.$$eval('.ptabs [data-ptab]',els=>els.map(e=>e.getAttribute('data-ptab')))){await p.evaluate(t=>{const b=document.querySelector(`.ptabs [data-ptab="${t}"]`);b&&b.click();},tab);await p.waitForTimeout(500);all.push(...await scan('player '+id+' '+tab,'#psheet, .psheet, .sheet'));}
   await p.keyboard.press('Escape');await p.evaluate(()=>{try{closePS&&closePS()}catch(e){}});await p.waitForTimeout(300);}catch(e){all.push(['player '+id,'scan error',e.message,'']);}}
 // game sheets
 const keys=await p.evaluate(()=>{try{return GAMES.slice(0,6).map(g=>g.a);}catch(e){return [];}});
 for(const k of keys){try{await p.evaluate(k=>gameSheet(k),k);await p.waitForTimeout(1200);all.push(...await scan('game '+k,'#psheet, .psheet, .sheet'));await p.evaluate(()=>{try{closePS&&closePS()}catch(e){}});}catch(e){all.push(['game '+k,'scan error',e.message,'']);}}
 const uniq=[...new Map(all.map(x=>[x.slice(1,3).join('|'),x])).values()];
 console.log('FINDINGS',uniq.length);uniq.forEach(x=>console.log(' - ['+x[0]+'] '+x[1]+': '+String(x[2]).slice(0,140)+(x[3]?'   <<'+String(x[3]).slice(0,160)+'>>':'')));
 console.log('errors',JSON.stringify(errs.slice(0,5)));await b.close();})();
