/* ===== v239 (owner 2026-12-30: "are devy scores accurate?" / "no RBs in my draft plan"): x60 (backtest/x60_*.py, draft classes 2016-23, each
   graded by a model that never saw it). Old score x position weight: 31 fantasy starters in 96 top-12 spots, 45% of the best possible
   rookie value, 3.1 RBs per top 12 (real rookie drafts 4.8). Starter odds x fitted position weight: 44 of 96 and 69%.
   - prep239: p.prod = the old production score (still an input of dvOdds), p.score = 100 x odds^.2 (display scale only).
   - dv225Key = starter odds x weight (SF QB 1.3 RB 1.4 WR 1 TE .8; 1QB QB .7 RB 1.2 WR 1 TE .8).
   - need239: long-term value of the players who would fill the lineup spots at each position vs the league average (dynasty: whole
     roster, keeper: likely keepers). The old "need" was this season's rest-of-season points, times a 6% bump worth less than one spot.
   - plan239: takes a needed position only when that player is worth at least 95% of the best one left in round 1, 85% later (x60_elite:
     no measurable loss in real rookie value; 90% in round 1 already cost ~100 a pick). ===== */
const PW239={sf:{QB:1.3,RB:1.4,WR:1,TE:.8},q1:{QB:.7,RB:1.2,WR:1,TE:.8}};
function prep239(){if(!CFB||CFB._p239)return;CFB._p239=1;
  for(const p of Object.values(CFB.p)){if(p.score==null)continue;if(p.prod==null)p.prod=p.score;const o=dvOdds(p);if(o!=null&&isFinite(o)){p.o239=o;}}
  for(const p of Object.values(CFB.p))if(p.o239!=null)p.score=Math.max(1,Math.round(100*Math.pow(p.o239,.2)));
  DV225.c=null;}
dv225Key=function(p){const w=(dv225SF()?PW239.sf:PW239.q1)[p.pos]||.8;return (p.o239!=null?p.o239:Math.pow((p.score||0)/100,5))*w;};
function n239(L){const s=L.slots||[],c=x=>s.filter(y=>y===x).length,fx=s.filter(y=>/FLEX/.test(y)&&y!=="SUPER_FLEX"&&y!=="IDP_FLEX").length;
  return {QB:c("QB")+c("SUPER_FLEX"),RB:c("RB")+Math.ceil(fx/2),WR:c("WR")+Math.ceil(fx/2),TE:c("TE")};}
function need239(L,mi,add){const n=n239(L),keep=L.type===1?(+(L.lset&&L.lset.max_keepers)||3):null,P=["QB","RB","WR","TE"].filter(q=>n[q]>0);
  const per=L.teams.map((t,ti)=>{let ps=(t.players||[]).map(id=>PL[id]).filter(p=>p&&P.includes(p.pos)).sort((a,b)=>(b.val||0)-(a.val||0));if(keep)ps=ps.slice(0,keep);
    const o={};for(const q of P){const v=ps.filter(p=>p.pos===q).map(p=>p.val||0);if(ti===mi&&add&&add[q])v.push(...add[q]);v.sort((a,b)=>b-a);o[q]=v.slice(0,n[q]).reduce((s,x)=>s+x,0);}return o;});
  return P.map(q=>{const xs=per.map(o=>o[q]),avg=xs.reduce((s,x)=>s+x,0)/xs.length,me=xs[mi];return {pos:q,me,gap:avg>0?me/avg-1:0,rank:xs.filter(x=>x>me).length+1,n:xs.length};}).sort((a,b)=>a.gap-b.gap);}
const isNeed239=x=>x.gap<=-.1;
function plan239(L,mi,B,slots){const taken=new Set(),add={},N=L.teams.length;
  /* value of a board spot, in the model's order: a player you moved counts for the spot you gave him */
  const key=x=>x.k==="rook"&&L.type!==1&&CFB?dv225Key(CFB.p[x.id.slice(2)]):x.bv,K=B.rows.slice().sort((a,b)=>a.cr-b.cr).map(key),wv=x=>K[x.br-1];
  return slots.map(s=>{const free=B.rows.filter(x=>!taken.has(x.id)&&x.cr>=s.o)/* was s.o-1: at 1.02 it offered the #1 player */,cnt=q=>(add[q]||[]).length,need=need239(L,mi,add).filter(isNeed239).sort((a,b)=>cnt(a.pos)-cnt(b.pos)||a.gap-b.gap),/* positions the plan has not covered come first */bpa=free[0];let t=bpa,why="";
    const floor=s.o>N?.85:.95;
    if(bpa){const i=need.findIndex(z=>z.pos===bpa.pos);
      for(const z of need.filter((z,k)=>i<0||(k<i&&cnt(z.pos)<=cnt(bpa.pos)))){const j=free.findIndex(x=>x.pos===z.pos);if(j>0&&j<=12&&wv(free[j])>=floor*wv(bpa)){t=free[j];break;}}
      const z=need.find(z=>z.pos===t.pos);
      if(z)why=`Your ${z.pos}s rank ${ordn(z.rank)} of ${z.n} teams in value.`;
      if(t!==bpa)why+=` Best overall there: ${bpa.name} (${bpa.pos}).`;
      if(need.length&&need[0].pos!==t.pos&&!cnt(need[0].pos)){const w=need[0],j=free.findIndex(x=>x.pos===w.pos);if(j>0)why=`Your biggest need left is ${w.pos}. The best one there is ${free[j].name}, ${j} spot${j===1?"":"s"} lower on your board.`;}
      taken.add(t.id);(add[t.pos]=add[t.pos]||[]).push(t.v);}
    const av=t?[t].concat(free.filter(x=>x!==t).slice(0,2)):[];return {s,av,t,why:why.trim(),need:!!(t&&need.some(z=>z.pos===t.pos))};});}
function needH239(L,mi){try{const xs=need239(L,mi);if(!xs.length)return "";const o=["QB","RB","WR","TE"];
  return `<div class="nd239">${xs.slice().sort((a,b)=>o.indexOf(a.pos)-o.indexOf(b.pos)).map(x=>`<div class="${isNeed239(x)?"need":""}"><b>${x.pos}</b><span class="num">${ordn(x.rank)}</span><em>${isNeed239(x)?"need":x.gap>=.1?"strong":"average"}</em></div>`).join("")}</div><p class="sub mt">Where your ${L.type===1?"likely keepers rank":"roster ranks"} among ${L.teams.length} teams, by the long-term value of the players who’d fill your lineup spots.</p>`;}catch(e){console.error(e);return "";}}
document.head.insertAdjacentHTML("beforeend",`<style>.nd239{display:grid;grid-template-columns:repeat(auto-fit,minmax(68px,1fr));gap:8px;margin-top:8px}.nd239>div{background:var(--panel2);border-radius:12px;padding:8px 10px;display:grid;gap:1px}.nd239 b{font-size:12px;color:var(--muted)}.nd239 .num{font-size:18px;font-weight:700}.nd239 em{font-style:normal;font-size:12px;color:var(--muted)}.nd239 .need .num,.nd239 .need em{color:var(--acc)}html[data-theme="light"] .nd239 .need .num,html[data-theme="light"] .nd239 .need em{color:#BF4706}.wrnm{display:flex;gap:6px;align-items:baseline;min-width:0}@media(max-width:520px){.wrr .wrm{grid-column:3/5;grid-row:1;align-items:flex-start}.wrr .wrm .tsn{flex:1;min-width:0}.wrr .wrm .tsn>.sub{display:block;max-width:calc(100% - 134px);margin-top:4px}.wrr .wra{grid-column:4;grid-row:1;align-self:end;margin-top:18px;margin-bottom:-4px;gap:0}.wrr .wra button{width:34px;height:34px;padding:0;line-height:1;display:grid;place-items:center}}</style>`);
vCollege=(function(prev){return function(id){const h=prev(id),p=CFB&&CFB.p[id];if(!p||p.prod==null||p.o239==null)return h;
  return h.replace(/(of the time \(2016–23 draft classes\)\.)<\/p>/,(m,a)=>`${a} His college production alone rates ${p.prod} of 100 among ${esc(p.pos)}s; the devy score also weighs breakout age, conference, size, recruiting rating and value per play.</p>`);};})(vCollege);
/* /v239 */
