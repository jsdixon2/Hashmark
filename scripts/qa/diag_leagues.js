// Per-league health for a real Sleeper user (numbers only, no names): does leagueSummary/leagueDigest work, and if not why.
// Usage: SITE=... HM_USER=<sleeper username> node scripts/qa/diag_leagues.js
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';const U=process.env.HM_USER||'jackdixon';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844}});
 await ctx.addInitScript(u=>{try{localStorage.setItem('hm_user',u);}catch(e){}},U);const p=await ctx.newPage();
 await p.goto(SITE);await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(20000);
 const o=await p.evaluate(()=>{const st=e=>String(e&&e.stack||e).split('\n').slice(0,6).map(x=>x.trim().replace(/https?:\/\/[^ )]+?:(\d+):(\d+)/,'L$1:$2')).join(' < ');
  return {week:S.week,sel:S.leagues.indexOf(S.L),lg:S.leagues.map((L,i)=>{const r={i,type:L.type,size:L.size,teams:(L.teams||[]).length,mine:(L.teams||[]).findIndex(t=>t.mine),status:L.lst193||null,gl:!!L.gl,rip:!!L.rip,mu:(L.matchups||[]).length,pws:L.pws||null,wk:S.week};
   for(const f of ['leagueSummary','leagueDigest']){try{const v=window[f](L);r[f]=v==null?'null':(typeof v);if(f==='leagueSummary'&&v)r.ok=v.ok||0;}catch(e){r[f]='THROW '+e.message+' @ '+st(e);}}
   let M=null;try{M=withLeague(L,()=>myMatchup(L));r.mx=M?1:0;}catch(e){r.mx='THROW '+e.message;}r.hasSum=!!L._sum;return r;})};});
 console.log(JSON.stringify(o,null,1));await b.close();})();
