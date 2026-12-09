// Boom / bust odds and the usual range for a player's week (backtest/x31_boombust.py -> x31_results.json; owner
// 2026-12-08: the 80% windows were too wide to mean anything). Input = Sleeper's half-PPR projection (the model's input).
// Boom = top-12 QB/RB/WR or top-6 TE week; bust = outside top-24 QB / 36 RB / 48 WR / 18 TE; usual = middle half of games.
const M={"QB":{"b":[-3.5946,1.1446,0.216],"u":[2.9726,-2.4848,0.1428],"r":[[14.0,7.0,16.1],[16.0,8.8,18.2],[18.0,9.9,19.5],[20.0,11.8,21.5],[22.5,13.2,24.0],[26.0,17.2,28.1]]},"RB":{"b":[-5.0948,4.7365,-1.0104],"u":[2.4729,-3.5735,0.4583],"r":[[4.0,1.4,6.2],[6.0,2.3,9.0],[8.0,3.5,11.3],[10.0,4.9,14.0],[12.0,6.8,16.6],[14.0,8.1,18.9],[16.0,9.4,20.2],[18.0,10.3,22.1],[20.0,12.6,23.8]]},"WR":{"b":[-4.7443,3.6207,-0.5701],"u":[2.1341,-2.868,0.2794],"r":[[4.0,1.7,7.1],[6.0,2.4,9.2],[8.0,3.6,11.5],[10.0,5.0,14.1],[12.0,6.1,16.0],[14.0,7.8,17.7],[16.0,8.5,20.2],[18.0,9.6,22.6]]},"TE":{"b":[-4.3365,4.5601,-1.0161],"u":[2.3868,-3.8098,0.7823],"r":[[4.0,1.9,6.7],[6.0,2.4,8.7],[8.0,3.8,11.2],[10.0,4.7,12.5],[12.0,5.7,15.4],[14.0,7.0,17.1]]}};
const lg=(c,t)=>{const v=c[2]?-c[1]/(2*c[2]):null;if(v!=null&&v>0&&((c[2]<0&&t>v)||(c[2]>0&&t>v)))t=v;return 1/(1+Math.exp(-(c[0]+c[1]*t+c[2]*t*t)));};
function bb(pos,pj){const m=M[pos];if(!m||!(pj>=3))return null;const t=pj/10,R=m.r;let lo,hi;
  if(pj<=R[0][0]){lo=R[0][1];hi=R[0][2];}else if(pj>=R[R.length-1][0]){lo=R[R.length-1][1];hi=R[R.length-1][2];}
  else for(let i=1;i<R.length;i++)if(pj<=R[i][0]){const a=R[i-1],b=R[i],f=(pj-a[0])/(b[0]-a[0]);lo=a[1]+f*(b[1]-a[1]);hi=a[2]+f*(b[2]-a[2]);break;}
  return {boom:lg(m.b,t),bust:lg(m.u,t),lo,hi};}
const pc=x=>x<.01?'<1%':x>.99?'>99%':Math.round(x*100)+'%';
const DEF='Boom = a top-12 QB/RB/WR or top-6 TE week. Bust = outside the top 24 QB / 36 RB / 48 WR / 18 TE. Odds from 30,219 player-weeks (2018–26), checked on 2025–26 games.';
module.exports={bb,pc,DEF};
