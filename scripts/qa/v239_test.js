// v239: devy score = starter odds, board order, roster-aware draft plan (built-in demo). SITE default localhost.
const {chromium}=require('playwright');const SITE=process.env.SITE||'http://localhost:8765/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844},serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.text().startsWith('T '))console.log(m.text());if(m.type()==='error'&&/Error:/.test(m.text()))errs.push(m.text().slice(0,200));});
 await p.goto(SITE);await p.waitForTimeout(2500);await p.evaluate(()=>loadCfb());for(let i=0;i<40&&!(await p.evaluate(()=>!!CFB));i++)await p.waitForTimeout(500);
 const o=await p.evaluate(()=>{const R=[],ok=(n,c,x)=>R.push([c?'ok':'FAIL',n,x||'']);const P=Object.values(CFB.p).filter(p=>!p.drafted&&['QB','RB','WR','TE'].includes(p.pos));
  ok('every prospect has odds',P.every(p=>p.o239>0&&p.o239<1),P.length);ok('score follows odds',P.every(p=>p.score===Math.max(1,Math.round(100*Math.pow(p.o239,.2)))));
  const a=P.map(p=>dvOdds(p));prep239();ok('odds unchanged after prep and on repeat',P.every((p,i)=>Math.abs(p.o239-a[i])<1e-12&&Math.abs(dvOdds(p)-a[i])<1e-12));
  const f=S.fmt.qb,mix=k=>{const c={};P.filter(p=>p.dclass===2027).sort(dv225Cmp).slice(0,k).forEach(p=>c[p.pos]=(c[p.pos]||0)+1);return JSON.stringify(c);};
  const top=()=>P.filter(p=>p.dclass===2027).sort(dv225Cmp).slice(0,24).map((p,i)=>`${i+1} ${p.pos} ${p.n} ${Math.round(p.o239*100)}% (${p.score}, prod ${p.prod})`).join(' | ');
  S.fmt.qb='sf';ok('SF mix',1,mix(12)+mix(24));const t1=top();S.fmt.qb='1qb';ok('1QB mix',1,mix(12)+mix(24));S.fmt.qb=f;
  const L=wrLeagues()[0];if(L){selectLeague(L.id);const mi=mineIdx(L),pool=wrPool(L,'balanced'),B=wrBoard(L,pool);const sl=[3,9,15,27,33].map(o=>({y:2027,r:Math.ceil(o/12),s:(o-1)%12+1,o}));
   const save=L.teams[mi].players.slice();const mk=q=>{L._ctx=null;const n=need239(L,mi);return n;};
   for(const q of ['RB','WR','QB','TE']){L.teams[mi].players=save.filter(id=>!PL[id]||PL[id].pos!==q);const nd=need239(L,mi),pl=plan239(L,mi,B,sl);ok('no '+q+' on roster: biggest need',nd[0].pos===q,nd.map(x=>x.pos+' '+x.gap.toFixed(2)).join(' '));ok('  plan',new Set(pl.map(x=>x.t&&x.t.id)).size===pl.length,pl.map(x=>x.s.o+':'+(x.t?x.t.pos+' '+x.t.name:'-')+' ['+x.why+']').join(' / '));}
   L.teams[mi].players=save;}
  return {R,t1};});
 o.R.forEach(r=>console.log(r.join('  ')));console.log('TOP SF 2027',o.t1);
 for(const r of ['prep','devy','scout','home'].concat(await p.evaluate(()=>['cfb-'+Object.values(CFB.p).filter(p=>!p.drafted).sort(dv225Cmp)[0].id]))){await p.evaluate(r=>{location.hash='#'+r;render();},r);await p.waitForTimeout(700);const q=await p.evaluate(()=>{document.querySelectorAll('.gate,#gate').forEach(e=>e.remove());const v=document.querySelector('#view');if(route().startsWith('cfb-')||route()==='home')console.log('T '+route()+' '+v.innerText.slice(0,120).replace(/\n/g,' / '));return [v.innerText.length,/NaN|undefined|\bnull\b/.test(v.innerText),document.documentElement.scrollWidth];});console.log(q[1]||q[2]>390?'FAIL':'ok','page',r,q.join(' '));await p.screenshot({path:'/tmp/s239-'+r.slice(0,4)+'.png'}).catch(()=>{});}
 console.log(errs.length?'FAIL':'ok','errors',errs.slice(0,3).join(' | '));await b.close();})();
