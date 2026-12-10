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
 await pg.goto('https://hashmarkff.com/',{waitUntil:'domcontentloaded'});await pg.waitForSelector('#gDemo',{timeout:60000});await pg.click('#gDemo');
 for(let i=0;i<60;i++){await pg.waitForTimeout(3000);if(await pg.evaluate(()=>typeof S!=='undefined'&&S.demo184&&S.mode==='live'&&!document.querySelector('#gate.on')))break;}
 await pg.waitForTimeout(15000);
 const D=await pg.evaluate(()=>{const nm=p=>p.name||((p.fn||'')+' '+(p.ln||'')).trim();const o={week:S.week,season:S.season,slate:slateIsCurrent()};
   o.edges=exploits().map(e=>({id:e.p.id,name:nm(e.p),pos:e.p.pos}));
   o.adds=[];try{o.adds=wireRecs(S.L,12).map(r=>({id:r.p.id,name:nm(r.p),pos:r.p.pos}));}catch(e){o.addsErr=e.message;}
   o.inj=typeof INJ199!=='undefined'?{built:INJ199.built||0}:null;
   try{o.dbg={projN:Object.keys(LIVE.proj||{}).length,week:S.week,noproj:exploits().filter(e=>e.p.proj==null).length,v204:typeof sg204==='function',ex:exploits().filter(e=>/Mariota|McKee|Keenum/.test(e.p.name)).slice(0,3).map(e=>{const r=LIVE.proj[e.p.id]||{};return [e.p.name,e.p.proj,wkProj(e.p),e.p.ppg,e.p.ros,r.pts_half_ppr,r.pts_ppr,r.pass_att,r.gp,e.p.team,e.p.inj];})};}catch(e){o.dbg=String(e);}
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
