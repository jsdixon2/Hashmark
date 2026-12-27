/* ===== v230: game clock right after sign-in (was: first fill 20-60 s after launch, at the first lv130 refresh) =====
   gc_diag on hashmarkff.com 2026-12-27 during games: leagues loaded at 1 s, first ESPN scoreboard request at 36 s, so
   live scores, Final/Q labels and the live margin rules (v123/v229) were missing for the first ~35 s. Now the clock loads
   as soon as live mode first selects a league (one retry after 5 s if both requests failed). Only when a game is in
   progress does it refresh the numbers (summaries reset + quiet redraw), after the launch warm-up (WARM202) is done. */
async function gc230(){try{if(S.mode!=="live")return;await loadGameClock(true);if(!GCLK.ok){await new Promise(r=>setTimeout(r,5000));await loadGameClock(true);}
  if(!Object.values(GCLK.m||{}).some(x=>x&&x.st==="in"))return;for(let i=0;i<40&&WARM202;i++)await new Promise(r=>setTimeout(r,500));
  for(const L of S.leagues||[]){L._mut=(L._mut||0)+1;L._sum=null;}if(!S.quiet)try{bgRender();}catch(e){}}catch(e){}}
/* connectSleeper resolves only after the launch warm-up (~35 s on a slow phone), so start when live mode first selects a league */
connectSleeper=(function(prev){return async function(...a){S._gc230=0;return prev.apply(this,a);};})(connectSleeper);
selectLeague=(function(prev){return function(...a){const r=prev.apply(this,a);try{if(S.mode==="live"&&!S._gc230){S._gc230=1;gc230();}}catch(e){}return r;};})(selectLeague);
/* /v230 */
