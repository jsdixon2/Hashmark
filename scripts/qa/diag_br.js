// Playoff view health for a real user on a site (numbers/labels only, no names): per league gl, bracket, my game, two-week carry, win chance.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';const U=process.env.HM_USER||'jackdixon';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844},serviceWorkers:'block'});
 await ctx.addInitScript(u=>{try{localStorage.setItem('hm_user',u);}catch(e){}},U);const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(SITE);for(let i=0;i<120;i++){const ok=await p.evaluate(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length&&!WARM202).catch(()=>false);if(ok)break;await p.waitForTimeout(1000);}
 await p.waitForTimeout(15000);
 const o=await p.evaluate(()=>({week:S.week,lg:S.leagues.map((L,i)=>{const B=L.br234,r={i,type:L.type,gl:!!L.gl,rip:!!L.rip,mu:(L.matchups||[]).length};
   if(B){r.rt=B.rt;r.pt=B.pt;r.W=B.W.map(x=>`r${x.r}m${x.m}[${x.weeks}]${x.done?'done':''}${x.p?'p'+x.p:''}`).join(' ');r.L=B.L.map(x=>`r${x.r}m${x.m}[${x.weeks}]${x.done?'done':''}${x.p?'p'+x.p:''}`).join(' ');
     const x=br234Mine(L);r.mine=x?br234Lab(B,x)+' wk '+x.weeks:null;r.finish=br234Finish(L);const me=(L.teams.find(t=>t.mine)||{}).id;r.myGames=[...B.W,...B.L].filter(y=>y.t1===me||y.t2===me).map(y=>y.side+'r'+y.r+(y.p?'p'+y.p:'')+':'+(y.t1===me?y.s1:y.s2)+'-'+(y.t1===me?y.s2:y.s1)+(y.done?(y.w===me?' W':' L'):''));}
   try{const M=withLeague(L,()=>myMatchup(L));r.mx=M?{a:+(M.A.proj||0).toFixed(1),b:+(M.B.proj||0).toFixed(1),wp:+(M.wpA||0).toFixed(3),carry:M.carry234?+M.carry234.lead.toFixed(2):null}:null;}catch(e){r.mx='ERR '+e.message;}
   try{S.L=L;r.html=/Playoff bracket/.test(vLeague())?'bracket shown':'no bracket';}catch(e){r.html='ERR '+e.message;}
   return r;})}));
 console.log(JSON.stringify(o));console.log('ERRORS',errs.length,errs.slice(0,3).join(' | '));await b.close();})();
