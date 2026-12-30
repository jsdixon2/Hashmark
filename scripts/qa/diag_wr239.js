// War Room draft plan on a real user's dynasty / keeper leagues. Public log: no league, team or user names (college and NFL players only).
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';const U=process.env.HM_USER||'jackdixon';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844},serviceWorkers:'block'});await ctx.addInitScript(u=>{localStorage.setItem('hm_user',u);},U);
 const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));await p.goto(SITE);
 for(let i=0;i<180;i++){if(await p.evaluate(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues.length&&!WARM202).catch(()=>false))break;await p.waitForTimeout(1000);}
 await p.evaluate(()=>{location.hash='#prep';});for(let i=0;i<40;i++){if(await p.evaluate(()=>!!CFB))break;await p.waitForTimeout(500);}await p.evaluate(()=>loadCfb());for(let i=0;i<60;i++){if(await p.evaluate(()=>!!CFB))break;await p.waitForTimeout(500);}console.log('CFB',await p.evaluate(()=>CFBst+' '+(CFB?Object.keys(CFB.p).length:0)));await p.waitForTimeout(1500);
 const o=await p.evaluate(()=>{const out=[];for(const L of wrLeagues()){selectLeague(L.id);const mi=mineIdx(L),SN=wrStance(L),pool=wrPool(L,SN.cur),B=wrBoard(L,pool),t=L.teams[mi],C=leagueCtx(L)[mi];
  const cnt=a=>{const c={};a.forEach(x=>c[x.pos]=(c[x.pos]||0)+1);return c;};
  const d=document.createElement('div');d.innerHTML=vWarRoom();const plan=[...d.querySelectorAll('.wrp')].map(x=>x.textContent.replace(/\s+/g,' ').trim());
  out.push({type:L.type,sf:S.fmt.qb,slots:L.slots.length+' '+L.slots.join(','),stance:SN.cur,auto:SN.auto,need:[...pool.need],nd:C.nd,n239:typeof need239==='function'?need239(L,mi):null,plan,
   roster:['QB','RB','WR','TE'].map(q=>q+': '+t.players.map(id=>PL[id]).filter(x=>x&&x.pos===q).sort((a,b)=>b.val-a.val).slice(0,8).map(x=>`${x.name} ${Math.round(x.age||0)}y ${Math.round(x.val)} ${rosPPG(x).toFixed(1)}`).join('; ')),
   picks:wrSlots(L,mi).map(s=>s.r+'.'+s.s+(s.from?'*':'')),saved:Object.keys(wrLoad(L)),mix12:cnt(B.rows.slice(0,12)),mix24:cnt(B.rows.slice(0,24)),top:B.rows.slice(0,24).map(x=>`${x.br} ${x.pos} ${x.name} T${x.t} ${x.k==='rook'?(o=>o==null?'':Math.round(o*100)+'%')(dvOdds(CFB.p[x.id.slice(2)])):''}`)});}return out;});
 for(const l of o){console.log('LEAGUE',JSON.stringify({...l,plan:0,roster:0,top:0}));l.roster.forEach(r=>console.log('  R',r));l.plan.forEach(r=>console.log('  PLAN',r));console.log('  TOP',l.top.join(' | '));}
 console.log('ERRORS',errs.length,errs.slice(0,3).join(' | '));await b.close();})();
