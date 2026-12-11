/* v208 (x33, owner 2026-12-11 "run tests 1-3"): next man up at RB. When a team's lead back (40%+ of the team's carries over
   his last games, 2+ of the last 4 weeks played) is listed Out/Doubtful/IR/PUP/Sus, the remaining RB with the biggest carry
   share is projected x (1 + .4 x vacated share). Backtest 2021-26 (backtest/x33_teammate.py): Hashmark's projection missed
   that player LOW by a median 2.2 points (other RBs ~0); the rule, fit 2021-23, cut his average miss by .37 points on 2024-26
   (better in 2024, 2025 and 2026; 54 closer / 42 farther). Sleeper's projection shows the same lag (+1 point, 7 of 9 seasons).
   Only before kickoff; other positions tested and NOT changed (WR mixed by year, TE nothing). */
const NM208={b:.4,t:0,m:new Map()},NM208OUT=/^(out|ir|doubtful|pup|sus|na)/i;
function nm208Share(a){if(!a)return 0;const v=a.g>=3&&a.cs3!=null?a.cs3:a.cs;return +v||0;}
function nm208Team(team){const now=Date.now();if(now-NM208.t>5000){NM208.m.clear();NM208.t=now;}if(NM208.m.has(team))return NM208.m.get(team);
  let r={vac:0,next:null,share:0};try{const P=ADV&&ADV.p,LP=LIVE&&LIVE.players,W=+S.week||0;if(P&&LP&&W){let vac=0,best=null,bs=-1;const outs=[];
    for(const id in P){const a=P[id];if(!a||a.pos!=="RB")continue;const pl=LP[id];if(!pl||pl.team!==team)continue;const sh=nm208Share(a);
      if(NM208OUT.test(pl.injury_status||"")){const played=(a.w||[]).filter(x=>x[0]>=W-4&&x[0]<W).length;if(played>=2&&sh>=.40){vac+=sh;outs.push(id);}}
      else if(sh>bs){bs=sh;best=id;}}
    if(vac>0&&best)r={vac,next:best,share:bs,outs};}}catch(e){}
  NM208.m.set(team,r);return r;}
hmProj=(function(prev){return function(p){const h=prev.apply(this,arguments);try{if(h&&!h.bye&&!h.out&&p&&p.pos==="RB"&&S.mode==="live"&&h.m>0){
  const team=(LIVE.players[p.id]||{}).team||p.team;const T=nm208Team(team);if(T.next===String(p.id)&&T.vac>0){const g=typeof gameState==="function"?gameState(team):null;
    if(!g||g.st==="pre"){const f=1+NM208.b*Math.min(1,T.vac);return {...h,m:h.m*f,lo:h.lo!=null?h.lo*f:h.lo,hi:h.hi!=null?h.hi*f:h.hi,nm208:{f,vac:T.vac}};}}}}catch(e){}return h;};})(hmProj);
