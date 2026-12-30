// Independent check of the awards: recomputes every number from raw Sleeper data (no app code) and compares. Numbers and roster ids only.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/',U=process.env.HM_USER||'jackdixon',API='https://api.sleeper.app/v1';
const get=async u=>{for(let i=0;i<4;i++){try{const r=await fetch(API+u);if(r.ok)return await r.json();}catch(e){}await new Promise(r=>setTimeout(r,1500));}throw new Error(u);};
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,serviceWorkers:'block'});await ctx.addInitScript(u=>{localStorage.setItem('hm_user',u);},U);const p=await ctx.newPage();await p.goto(SITE);
 for(let i=0;i<180;i++){if(await p.evaluate(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues.length&&!WARM202&&HX.st==='ready').catch(()=>false))break;await p.waitForTimeout(1000);}await p.waitForTimeout(3000);
 const D=await p.evaluate(()=>S.leagues.map((L,i)=>{const x=HX.data.LS.find(z=>z.id===L.id),A=awData(x),B=L.br234;return {i,id:L.id,gl:!!L.gl,A:{po:A.po,w:A.w,over:A.over,team:A.team.map(a=>({k:a.k,rid:a.rid,val:a.val})),szn:(A.szn||[]).map(a=>({k:a.k,rid:a.rid,val:a.val,sub:a.sub}))},fin:B?br234Finish(L):null,me:A.myRid,B:B?[...B.W,...B.L].map(g=>({side:g.side,r:g.r,p:g.p,t1:g.t1,t2:g.t2,w:g.w,s1:g.s1,s2:g.s2,weeks:g.weeks,done:g.done})):null,last:(()=>{const v=pv237(x,L);return v?v.text.replace(/ (to|over|against) .*?([.] |[.]$| after)/,' $1 #$2'):null;})(),names:x.rosters.map(r=>awTeamName(x,r.rid))};}));
 let bad=0,n=0;const f1=x=>(+x).toFixed(1),num=v=>+String(v).replace('−','-').replace(/[^0-9.-]/g,'');
 for(const d of D){const lg=await get('/league/'+d.id),ros=await get('/league/'+d.id+'/rosters'),ps=lg.settings.playoff_week_start||15,W={};for(let w=1;w<=17;w++)W[w]=await get(`/league/${d.id}/matchups/${w}`);
  const e=[],ck=(c,m)=>{n++;if(!c)e.push(m);},pt=(w,r)=>((W[w]||[]).find(m=>m.roster_id===r)||{}).points||0;
  if(d.gl){for(const a of d.A.szn){if(a.k==='Week of the Year'){let mx=0;for(let w=1;w<=d.A.w;w++)for(const m of W[w])mx=Math.max(mx,m.points||0);ck(f1(mx)===a.val,'gl max '+mx+' '+a.val);}if(a.k==='First on the Chopping Block'){const lo=Math.min(...W[1].filter(m=>m.points>0).map(m=>m.points));ck(f1(lo)===a.val,'gl first '+lo);}}}
  else{const reg=Math.min(ps-1,17),T={};for(const r of ros)T[r.roster_id]={v:[],w:0,l:0,pa:0,ex:0,cl:0,cw:0,run:0,st:0,tr:0};
   for(let w=1;w<=reg;w++){const s=W[w].filter(m=>m.points>0);for(const m of s){const t=T[m.roster_id];t.v.push(m.points);t.ex+=s.filter(o=>o.points<m.points).length/(s.length-1);const o=s.find(o=>o.matchup_id===m.matchup_id&&o!==m);if(o){t.pa+=o.points;const win=m.points>o.points;win?t.w++:t.l++;if(Math.abs(m.points-o.points)<7){t.cl++;if(win)t.cw++;}t.run=win?t.run+1:0;t.st=Math.max(t.st,t.run);}}}
   for(let w=1;w<=17;w++)for(const t of await get(`/league/${d.id}/transactions/${w}`))if(t.type==='trade'&&t.status==='complete')for(const r of new Set(t.roster_ids))T[r].tr++;
   const mean=a=>a.reduce((x,y)=>x+y,0)/a.length,sd=a=>Math.sqrt(mean(a.map(v=>(v-mean(a))**2)));
   /* Sleeper's own record agrees with the matchups */
   if(!lg.settings.league_average_match)for(const r of ros)ck(r.settings.wins===T[r.roster_id].w,'record T'+r.roster_id+' sleeper '+r.settings.wins+' matchups '+T[r.roster_id].w);
   const C={'Points Machine':t=>f1(mean(t.v)),'Week of the Year':t=>f1(Math.max(...t.v)),'Robbed by the Schedule':t=>String(t.w),'Horseshoe Award':t=>String(t.w),'Wheeler Dealer':t=>String(t.tr),'Hot Streak':t=>String(t.st),'Punching Bag':t=>f1(t.pa/(t.w+t.l)),'Old Faithful':t=>f1(sd(t.v)),'Roller Coaster':t=>f1(sd(t.v)),'Peaked in December':t=>f1(mean(t.v.slice(-4))-mean(t.v)),'Fifteen Minutes of Fame':t=>f1(Math.max(...t.v))};
   for(const a of d.A.szn){const c=C[a.k],t=T[a.rid];if(c)ck(Math.abs(num(c(t))-num(a.val))<=.11,`${a.k} T${a.rid} app ${a.val} raw ${c(t)}`);if(a.k==='Cardiac Kids')ck(`${t.cw}–${t.cl-t.cw}`===a.val,'cardiac '+a.val);const m=/earned about ([\d.]+)/.exec(a.sub);if(m)ck(Math.abs(+m[1]-t.ex)<=.11,'expected T'+a.rid+' '+m[1]+' raw '+t.ex.toFixed(2));}
   ck(new Set(d.A.szn.map(a=>a.rid)).size===d.A.szn.length,'one season award per team');
   /* bracket: scores, winners, and Sleeper's own winners when it has them */
   const sb=[...(await get(`/league/${d.id}/winners_bracket`)).map(g=>({...g,side:'W'})),...(await get(`/league/${d.id}/losers_bracket`)).map(g=>({...g,side:'L'}))];
   for(const g of d.B){if(g.t1==null||g.t2==null)continue;const ks=g.weeks.filter(k=>k<=17),a=ks.reduce((s,k)=>s+pt(k,g.t1),0),c=ks.reduce((s,k)=>s+pt(k,g.t2),0);ck(Math.abs(a-g.s1)<.02&&Math.abs(c-g.s2)<.02,`score r${g.r} ${g.s1}/${a}`);}
   for(const g of sb){const q=d.B.find(z=>z.side===g.side&&z.r===g.r&&(z.p||null)===(g.p||null)&&(g.t1==null||z.t1===g.t1)&&(g.t2==null||z.t2===g.t2));ck(!!q,'bracket game found');if(q&&g.w!=null)ck(q.w===g.w,`winner r${g.r} app ${q.w} sleeper ${g.w}`);}
   /* awards agree with the bracket and with "Last week" */
   const w=d.A.w,gs=d.B.filter(g=>g.weeks.includes(w)&&g.t1!=null),hi=g=>g.s1>g.s2?g.t1:g.t2;for(const a of d.A.team){if(/Ticket|Survive|Halftime|Fifth|Bronze|Consolation|Escaped|Best of/.test(a.k))ck(gs.some(g=>hi(g)===a.rid),a.k+' T'+a.rid+' did not win');if(/Heartbreaker|Porcelain|Circling|One Game Short|Paper/.test(a.k))ck(gs.some(g=>hi(g)!==a.rid&&(g.t1===a.rid||g.t2===a.rid)),a.k+' T'+a.rid+' did not lose');}
   const my=gs.find(g=>g.t1===d.me||g.t2===d.me);if(my&&d.last){const ms=my.weeks.filter(k=>k<=w).reduce((s,k)=>s+pt(k,d.me),0);ck(d.last.includes(f1(ms)),'last week score');}
   /* the bracket card and the award list use the same final place */
   if(d.fin!=null&&d.last)ck(d.last.includes('finished')?new RegExp('finished (last|'+d.fin+'(st|nd|rd|th))').test(d.last):true,'finish '+d.fin+' '+d.last);}
  bad+=e.length;console.log('LEAGUE',d.i,'week',d.A.w,e.length?'MISMATCH '+e.join(' ; '):'ok');}
 console.log('CHECKS',n,'BAD',bad);await b.close();})();
