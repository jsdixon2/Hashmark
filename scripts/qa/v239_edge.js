// v239 edge cases on the built-in demo: 1QB / Superflex, keeper, moved / removed / starred board, no picks, empty roster, no college file, repeated renders.
const {chromium}=require('playwright');const SITE=process.env.SITE||'http://localhost:8765/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844},serviceWorkers:'block'});const p=await ctx.newPage();const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()==='error'&&/Error:/.test(m.text()))errs.push(m.text().slice(0,200));});
 await p.goto(SITE);await p.waitForTimeout(2500);
 const a=await p.evaluate(()=>{const R=[],ok=(n,c,x)=>R.push([c?'ok':'FAIL',n,x||'']);const h=vWarRoom();ok('War Room before the college file loads',h.length>500&&!/NaN|undefined/.test(h));return R;});
 await p.evaluate(()=>loadCfb());for(let i=0;i<40&&!(await p.evaluate(()=>!!CFB));i++)await p.waitForTimeout(500);
 const o=await p.evaluate(()=>{const R=[],ok=(n,c,x)=>R.push([c?'ok':'FAIL',n,x||'']);const bad=h=>/NaN|undefined|\bnull\b|Infinity/.test(h.replace(/<[^>]+>/g,' '));
  const sl=N=>[2,N-1,N+3,2*N+1,2*N+2,3*N+2].map(o=>({y:2027,r:Math.ceil(o/N),s:(o-1)%N+1,o}));
  for(const L of wrLeagues()){selectLeague(L.id);const mi=mineIdx(L),N=L.teams.length,f0=S.fmt.qb,t0=L.type,own=L.teams[mi].players.slice();
   for(const qb of ['sf','1qb'])for(const ty of [2,1])for(const st of ['load','balanced','rebuild']){S.fmt.qb=qb;L.type=ty;const pool=wrPool(L,st),B=wrBoard(L,pool),P=plan239(L,mi,B,sl(N)),T=P.filter(x=>x.t);
     const v=[];if(new Set(T.map(x=>x.t.id)).size!==T.length)v.push('repeat');if(T.length!==P.length)v.push('empty pick');if(T.some(x=>x.t.cr<x.s.o))v.push('player should be gone');
     for(const x of T){const free=B.rows.filter(r=>r.cr>=x.s.o&&!T.some(y=>y.s.o<x.s.o&&y.t.id===r.id)),w=r=>r.k==='rook'&&ty!==1?dv225Key(CFB.p[r.id.slice(2)]):r.bv,fl=x.s.o>N?.85:.95;if(w(x.t)<fl*w(free[0])-1e-9)v.push('reach '+x.t.name+' '+(w(x.t)/w(free[0])).toFixed(2));if(x.av.some((r,i)=>x.av.indexOf(r)!==i))v.push('dup alt');if(/undefined|NaN/.test(x.why))v.push('text');}
     ok(`${qb} ${ty===2?'dynasty':'keeper'} ${st}`,!v.length,v.join('; ')||T.map(x=>x.t.pos).join(' '));}
   S.fmt.qb=f0;L.type=t0;
   const pool=wrPool(L,'balanced'),ids=wrBoard(L,pool).rows.map(x=>x.id),o0=JSON.stringify(wrLoad(L));
   wrSave(L,{order:[ids[20],...ids.filter((x,i)=>i!==20)],off:[ids[3]],star:[ids[5]],tier:{[ids[1]]:3}});const B2=wrBoard(L,pool),P2=plan239(L,mi,B2,sl(N));ok('moved player heads the board and the plan',B2.rows[0].id===ids[20]&&P2[0].t.id===ids[20],P2.map(x=>x.t.name).join(', '));ok('removed player never a target',!P2.some(x=>x.t.id===ids[3]||x.av.some(r=>r.id===ids[3])));ok('page with an edited board',!bad(vWarRoom()));wrSave(L,JSON.parse(o0));
   L.teams[mi].players=[];L._ctx=null;let h='';try{h=vWarRoom();}catch(e){h='undefined '+e.message;}ok('empty roster',!bad(h),h.slice(0,60).includes('undefined ')?h:'');ok('need text on an empty roster',need239(L,mi).every(x=>isFinite(x.gap)));L.teams[mi].players=own;L._ctx=null;
   const all=L.teams.map(t=>t.players);L.teams.forEach(t=>t.players=[]);ok('all rosters empty (startup league)',need239(L,mi).every(x=>isFinite(x.gap)),JSON.stringify(need239(L,mi).map(x=>[x.pos,x.gap,x.rank])));L.teams.forEach((t,i)=>t.players=all[i]);L._ctx=null;
   const sv=L.slots;L.slots=['QB','RB','WR','FLEX'];ok('league without a TE slot',!need239(L,mi).some(x=>x.pos==='TE'&&n239(L).TE===0)&&!bad(needH239(L,mi)));L.slots=sv;}
  const k1=Object.values(CFB.p).map(p=>p.score).join();prep239();delete CFB._p239;const raw=Object.values(CFB.p);prep239();const k2=raw.map(p=>p.score).join();ok('running the score step twice changes nothing',k1===k2,k1===k2?'':'scores drift');
  const dr=Object.values(CFB.p).filter(p=>p.drafted);ok('drafted rookies have a score',dr.every(p=>p.score>0&&p.score<=100),dr.length);
  const bdg=Object.values(CFB.p).filter(p=>p.o239==null);ok('nobody left on the old score',!bdg.length,bdg.length+' '+bdg.slice(0,3).map(p=>p.n+' '+p.pos).join());
  // rank text agrees everywhere
  const top=Object.values(CFB.p).filter(p=>!p.drafted&&p.dclass===2027&&['QB','RB','WR','TE'].includes(p.pos)).sort(dv225Cmp);ok('rank text = list order',top.slice(0,60).every((p,i)=>dv225(p).all===i+1));
  const ids3=top.slice(0,40).concat(dr.slice(0,40));ok('80 prospect pages',ids3.every(p=>!bad(vCollege(p.id))),ids3.filter(p=>bad(vCollege(p.id))).map(p=>p.n).join());
  const h=vDevyLab();ok('Devy Lab text',!bad(h)&&/Devy score \(0–100\) stands for/.test(h));return R;});
 a.concat(o).forEach(r=>console.log(r.join('  ')));console.log(errs.length?'FAIL':'ok','errors',errs.slice(0,3).join(' | '));await b.close();})();
