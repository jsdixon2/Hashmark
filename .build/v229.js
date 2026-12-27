/* ===== v229: live player/team projections lean on the score by lead vs trail; win chances keep v123 (backtest x55b) =====
   x55b (2018-26 play-by-play, Sleeper pregame, fit 2018-23): points still to come x clamp(.4,1.6, 1 + g x margin/10) with
   separate slopes when the team leads / trails (QB -.36/+.10, RB -.22/+.18, WR -.38/+.06, TE -.44/+.08; trailing players
   also score less of what's left). Player miss vs v123 lower in every season 2022-26 (gain .05-.11 pts, CIs above 0).
   Live WIN ODDS got worse with it in all 8 seasons (3.35M live league states, Brier .1251 -> .1256), so win chances keep
   v123: teamWeek records each side's difference (d229) and nc216 removes it before any win-chance formula. */
const LV229={g:{QB:[-.36,.10],RB:[-.22,.18],WR:[-.38,.06],TE:[-.44,.08]}},D229=new Map();
wkProj=(function(prev){return function(p){const v=prev(p);try{if(!p)return v;D229.delete(p.id);if(S.mode!=="live")return v;const g0=LV123.g[p.pos],g=LV229.g[p.pos];if(g0==null||!g)return v;
  const gs=gameState(p.team);if(!gs||gs.st!=="in"||gs.pf==null||gs.pa==null||!isFinite(gs.pf)||!isFinite(gs.pa))return v;const lp=livePtsMap();if(!lp.has(p.id))return v;
  const pts=lp.get(p.id),m=gs.pf-gs.pa,f0=Math.min(1.6,Math.max(.4,1+g0*m/10)),f1=Math.min(1.6,Math.max(.4,1+(m>0?g[0]:g[1])*m/10)),r=(v-pts)/f0;if(!(r>0))return v;
  const nv=pts+r*f1;D229.set(p.id,nv-v);return nv;}catch(e){return v;}};})(wkProj);
teamWeek=(function(prev){return function(...a){const W=prev(...a);try{if(W&&S.mode==="live"){let d=0;for(const r of W.rows||[])if(r.p){wkProj(r.p);d+=D229.get(r.p.id)||0;}W.d229=d;}}catch(e){}return W;};})(teamWeek);
nc216=(function(prev){return function(W){return prev(W)-((W&&W.d229)||0);};})(nc216);
/* /v229 */
