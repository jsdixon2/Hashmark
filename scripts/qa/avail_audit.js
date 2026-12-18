// Daily availability audit of the live app (owner 2026-12-08: an IR backup showed up as a top edge; "we need to check
// for these type of things"). Opens the demo league on hashmarkff.com with a player list fetched from Sleeper this
// minute, takes every list that tells a user to start or add someone, and checks each player against Sleeper now:
//   Best edges (this week): no Out/IR/PUP/Sus/Doubtful/NA tag and Sleeper projects 3+ half-PPR points this week.
//   Waiver adds (next weeks): no IR/PUP/Sus/NA tag, on an NFL team.
// Prints the result; with GH_TOKEN, opens or updates one "Availability check" issue on failures and closes it when clean.
const {chromium}=require('playwright');const {execSync}=require('child_process');
const J=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(u);if(r.ok)return await r.json();}catch(e){}await new Promise(r=>setTimeout(r,3000));}throw new Error('fetch '+u);};
(async()=>{const FRESH=await (await fetch('https://api.sleeper.app/v1/players/nfl')).text();const P=JSON.parse(FRESH);const st=await J('https://api.sleeper.app/v1/state/nfl');
 const b=await chromium.launch();const pg=await (await b.newContext({viewport:{width:390,height:844}})).newPage();
 await pg.route(u=>/\/sleeper\/players-lite\.json$/.test(u.pathname),r=>r.fulfill({status:200,contentType:'application/json',body:'{"built":'+Math.floor(Date.now()/1000)+',"p":'+FRESH+'}',headers:{'access-control-allow-origin':'*','cache-control':'no-store'}}));/* v202: the app reads the slim list first */await pg.route(u=>/\/(sleeper|v1)\/players\/nfl$/.test(u.pathname),r=>r.fulfill({status:200,contentType:'application/json',body:FRESH,headers:{'access-control-allow-origin':'*','cache-control':'no-store','last-modified':new Date().toUTCString(),'x-fetched':new Date().toISOString()}}));
 await pg.goto((process.env.IG_SITE||process.env.SITE||'https://hashmarkff.com/'),{waitUntil:'domcontentloaded'});await pg.waitForSelector('#gDemo',{timeout:60000});await pg.click('#gDemo');
 for(let i=0;i<60;i++){await pg.waitForTimeout(3000);if(await pg.evaluate(()=>typeof S!=='undefined'&&S.demo184&&S.mode==='live'&&!document.querySelector('#gate.on')))break;}
 await pg.waitForTimeout(15000);
 const D=await pg.evaluate(()=>{const nm=p=>p.name||((p.fn||'')+' '+(p.ln||'')).trim();const o={week:S.week,season:S.season,slate:slateIsCurrent()};
   o.edges=exploits().map(e=>({id:e.p.id,name:nm(e.p),pos:e.p.pos}));
   o.adds=[];try{o.adds=wireRecs(S.L,12).map(r=>({id:r.p.id,name:nm(r.p),pos:r.p.pos}));}catch(e){o.addsErr=e.message;}
   o.inj=typeof INJ199!=='undefined'?{built:INJ199.built||0}:null;
   /* projection outliers (owner 2026-12-09 "use models to locate statistical outliers"): Hashmark minus Sleeper for this
      week, robust z per position (median / 1.4826 x MAD); |z| > 4 and a 4+ point gap is an outlier worth a look */
   try{const R={};for(const p of Object.values(PL)){if(!['QB','RB','WR','TE'].includes(p.pos)||!p.team||p.team==='FA')continue;let h=null;try{const x=hmProj(p);h=x&&!x.bye&&!x.out?x.m:null;/* out/IR players are explained (Sleeper sometimes still projects them) */}catch(e){}
       const sl=p.proj;if(h==null||sl==null||!(h>=3||sl>=3))continue;(R[p.pos]=R[p.pos]||[]).push({id:p.id,name:nm(p),pos:p.pos,h,sl,d:h-sl});}
     const med=a=>{const v=a.slice().sort((x,y)=>x-y);return v.length?v[Math.floor(v.length/2)]:0;};o.out=[];
     for(const [ps,rows] of Object.entries(R)){const m=med(rows.map(r=>r.d)),mad=1.4826*med(rows.map(r=>Math.abs(r.d-m)))||1;for(const r of rows){r.z=(r.d-m)/mad;if(Math.abs(r.z)>4&&Math.abs(r.d)>=4)o.out.push(r);}}
     o.out.sort((a,b)=>Math.abs(b.z)-Math.abs(a.z));}catch(e){o.outErr=e.message;}
   /* the same matchup must read the same everywhere: Huddle summary vs the matchup page */
   try{o.cons=[];for(const L of S.leagues){const d=leagueSummary(L)||{};let M=null;try{M=withLeague(L,()=>myMatchup(L));}catch(e){}if(d.wp!=null&&M&&M.wpA!=null&&Math.abs(d.wp-M.wpA)>.01)o.cons.push(`${L.name}: Huddle ${Math.round(d.wp*100)}% vs Matchup ${Math.round(M.wpA*100)}%`);}}catch(e){o.consErr=e.message;}
   try{o.dbg={projN:Object.keys(LIVE.proj||{}).length,week:S.week,noproj:exploits().filter(e=>e.p.proj==null).length,v204:typeof sg204==='function'};}catch(e){o.dbg=String(e);}
   return o;});
 // injury feed (v199): the app must have read cdn sleeper/injuries.json, and it must be fresh (built every 30 min)
 console.log('app state',JSON.stringify(D.dbg));if(D.inj){const age=(Date.now()/1e3-D.inj.built)/60;D.injTxt=D.inj.built?`injury feed ${Math.round(age)} min old`:'injury feed not loaded';}
 await b.close();
 const proj={};if(D.slate){const A=await J(`https://api.sleeper.app/projections/nfl/${st.season}/${D.week}?season_type=regular&position[]=QB&position[]=RB&position[]=WR&position[]=TE&position[]=K`);for(const x of A||[])if(x&&x.player_id)proj[x.player_id]=(x.stats||{}).pts_half_ppr??0;}
 const bad=[];const chk=(list,label,week)=>{for(const x of list){const p=P[x.id];if(!p)continue;const s=p.injury_status||'',t=p.status||'';
   let why=null;if(!p.team)why='not on an NFL team';else if(week&&/^(out|ir|pup|sus|na|doubtful)/i.test(s))why=s;else if(!week&&/^(ir|pup|sus|na)/i.test(s))why=s;
   else if(/injured reserve|physically unable|suspended/i.test(t))why=t;else if(week&&D.slate&&!(proj[x.id]>=3))why=proj[x.id]==null?`no Sleeper projection week ${D.week}`:`Sleeper projects ${(+proj[x.id]).toFixed(1)}`;
   if(why)bad.push(`${label}: ${x.name} (${x.pos}) - ${why}`);}};
 chk(D.edges,'Best edges',true);chk(D.adds,'Waiver adds',false);
 const OUT=D.out||[],hot=new Set([...D.edges.slice(0,10),...D.adds].map(x=>x.id));
 for(const r of OUT)if(hot.has(r.id))bad.push(`Projection outlier in a recommended list: ${r.name} (${r.pos}) Hashmark ${r.h.toFixed(1)} vs Sleeper ${r.sl.toFixed(1)} (z ${r.z.toFixed(1)})`);
 for(const c of D.cons||[])bad.push('Win chance differs between pages: '+c);
 console.log(`projection outliers (|z|>4, gap 4+): ${OUT.length}${D.outErr?' error '+D.outErr:''}`);OUT.slice(0,12).forEach(r=>console.log(`   ${r.name} (${r.pos}) Hashmark ${r.h.toFixed(1)} vs Sleeper ${r.sl.toFixed(1)}, z ${r.z.toFixed(1)}`));
 {const h=+new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',hourCycle:'h23'}).format(new Date());
  if(D.inj&&(!D.inj.built||(h>=8&&Date.now()/1e3-D.inj.built>2*3600)))bad.push(`Injury feed: ${D.injTxt} (injury-feed.yml / scripts/injury_feed.py)`);}
 const head=`Week ${D.week}: ${D.edges.length} edges, ${D.adds.length} waiver adds checked against Sleeper at ${new Date().toISOString().slice(0,16)}Z${D.injTxt?`, ${D.injTxt}`:''}${D.addsErr?` (waiver list error: ${D.addsErr})`:''}`;
 console.log(head);bad.forEach(x=>console.log('  NOT AVAILABLE',x));if(!bad.length)console.log('  all clear');
 if(process.env.GH_TOKEN){const q=s=>JSON.stringify(s);let n='';try{n=execSync(`gh issue list --label avail-check --state open --limit 1 --json number -q '.[0].number'`).toString().trim();}catch(e){}
   execSync(`gh label create avail-check --color B8253F --description "App recommended a player who isn't expected to play" --force`);
   if(bad.length){const body=`${head}\n\n${bad.map(x=>'- '+x).join('\n')}\n\nThe app recommended these players although Sleeper says they won't play. Fix the list's filter (scripts/qa/avail_audit.js finds them).`;
     require('fs').writeFileSync('/tmp/avail.md',body);execSync(n?`gh issue comment ${n} --body-file /tmp/avail.md`:`gh issue create --title "Availability check" --label avail-check --assignee "$GITHUB_REPOSITORY_OWNER" --body-file /tmp/avail.md`);process.exitCode=1;}
   else if(n)execSync(`gh issue close ${n} --comment ${q('Clean again: '+head)}`);}
})().catch(e=>{console.error(e);process.exit(1);});
