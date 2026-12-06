// Weekly lineup posts (owner 2026-12-06): Thursday "Hashmark's lineups" (best + waiver wire), Saturday check story after
// the final injury report, Tuesday grade vs the real optimal lineup and vs the lineup Sleeper's own projections would pick.
// Format: QB, RB, RB, WR, WR, TE, FLEX (RB/WR/TE), K, D/ST; half-PPR (the scoring Hashmark's posts use).
// Injury rule (play rates from injury reports x snaps 2021-26): Out / IR / Doubtful / suspended / PUP never start (1 of 286
// doubtful players played); Questionable who sat out the last practice is left out (43% played); Questionable after a
// limited (64%) or full (70%) practice can start, flagged. Unknown practice -> 62% (all questionable), allowed, flagged.
const SLOTS=['QB','RB','RB','WR','WR','TE','FLEX','K','DEF'];
const OUTRX=/^(Out|IR|Doubtful|Sus|PUP|NA|COV|DNR)/i;
const prc=s=>/full/i.test(s||'')?'FP':/limit/i.test(s||'')?'LP':/did not|dnp|^out$/i.test(s||'')?'DNP':null;
const RATE={FP:.697,LP:.640,DNP:.433,Q:.619};
function play(x){const st=x.inj||'';if(OUTRX.test(st))return {ok:false,why:st.split(' ')[0]};
  if(/^Questionable/i.test(st)){const p=prc(x.prac);if(p==='DNP')return {ok:false,why:'Q, missed practice'};return {ok:true,q:true,rate:RATE[p||'Q'],prac:p};}
  return {ok:true};}
// pool: [{id,name,pos,team,hm,sl,pct,inj,prac}], key: 'hm' | 'sl'; cut: max rostered share (skill) / cutKD (K, DEF)
function pick(pool,key,{cut=null,cutKD=null,exclude=new Set()}={}){const elig=pool.filter(x=>!exclude.has(x.id)&&typeof x[key]==='number'&&x[key]>0&&play(x).ok&&
    (cut==null||((x.pos==='K'||x.pos==='DEF')?(x.pct||0)<=cutKD:(x.pct||0)<=cut))).sort((a,b)=>b[key]-a[key]);
  const used=new Set(),out=[];for(const s of SLOTS){const x=elig.find(y=>!used.has(y.id)&&(s==='FLEX'?['RB','WR','TE'].includes(y.pos):y.pos===s));
    if(x){used.add(x.id);out.push({slot:s,...x,pl:play(x)});}else out.push({slot:s,missing:true});}
  return out;}
const total=(L,key)=>+L.reduce((a,x)=>a+(x.missing?0:(x[key]||0)),0).toFixed(1);
// real optimal lineup from actual points: pts {id: half-PPR}, meta {id:{name,pos,team}}
function optimal(pts,meta){const pool=Object.entries(pts).filter(([id,v])=>meta[id]&&typeof v==='number').map(([id,v])=>({id,...meta[id],act:v}));
  const used=new Set(),out=[];const srt=[...pool].sort((a,b)=>b.act-a.act);
  for(const s of SLOTS){const x=srt.find(y=>!used.has(y.id)&&(s==='FLEX'?['RB','WR','TE'].includes(y.pos):y.pos===s));if(x){used.add(x.id);out.push({slot:s,...x});}}
  return out;}
// finish rank at his position among everyone with points
function ranks(pts,meta){const by={};for(const [id,v] of Object.entries(pts)){const m=meta[id];if(!m||typeof v!=='number')continue;(by[m.pos]=by[m.pos]||[]).push([id,v]);}
  const r={};for(const [p,xs] of Object.entries(by)){xs.sort((a,b)=>b[1]-a[1]);xs.forEach(([id],i)=>r[id]=i+1);}return r;}
const HIT={QB:5,RB:10,WR:10,TE:5,K:5,DEF:5};
module.exports={SLOTS,play,pick,total,optimal,ranks,HIT,RATE,prc,OUTRX};
