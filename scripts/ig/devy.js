// Devy spotlight (owner 2026-12-06 "yes"): Saturday carousel, three college prospects with the app's own starter odds
// (Devy Lab model: dvOdds = DVM124 recruiting + usage/PPA, tested on held-out draft classes: AUC .94 final season; the
// 35%+ group hit 43.5%; display capped at "40%+"). Picks: the two best odds in the next draft class (different positions)
// and one riser (key share metric up 35%+ on last season, build_cfb trend) or the best of the class after, none posted before (state.devy).
// Numbers come from appdata IG_DEVY=1 (the live app's Devy Lab data), so the post shows what the app shows.
const pc=x=>Math.round(x*100)+'%';
async function devy({page,C,esc,TAGS,ROWCSS,AD,STATE}){const d=AD();const D=d&&d.devy;if(!D||!D.p||!D.p.length)return null;
  const et=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date());const key=`devy-${et}`;
  const seen=new Set(STATE.devy||[]);const ok=x=>x.odds!=null&&!seen.has(x.id)&&x.score!=null;const ny=D.season+1;
  const next=D.p.filter(x=>ok(x)&&x.dclass===ny).sort((a,b)=>b.odds-a.odds);const pick=[];
  for(const x of next){if(pick.length>=2)break;if(pick.some(y=>y.pos===x.pos))continue;pick.push({...x,tag:`Top of the ${ny} class`,why:`Top of the ${ny} class`});}
  const riser=D.p.filter(x=>ok(x)&&!pick.some(y=>y.id===x.id)&&x.trend>=.35&&x.score>=60).sort((a,b)=>b.odds-a.odds)[0];
  if(riser)pick.push({...riser,tag:'Riser',why:`Riser: his share of the offense is up ${Math.round(riser.trend*100)}% on last season`});
  else{const f=D.p.filter(x=>ok(x)&&x.dclass===ny+1&&!pick.some(y=>y.id===x.id)).sort((a,b)=>b.odds-a.odds)[0];if(f)pick.push({...f,tag:`Early look: ${ny+1} class`,why:`Early look at the ${ny+1} class`});}
  if(pick.length<2)return null;
  const CSS=ROWCSS+`.rw{height:auto;min-height:80px;padding:12px 0}.rw small{display:block}.rw em{font-style:normal;font-size:30px;font-weight:800;color:#FF7A2E;text-align:right}
   .big{display:flex;align-items:flex-end;gap:24px;padding:8px 0 24px;border-bottom:1px solid #232429;margin-bottom:6px}.big b{font-size:118px;font-weight:800;letter-spacing:-.05em;line-height:.85;color:#FF7A2E}.big div{font-size:23px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#D1D1D6;border-left:4px solid #FF7A2E;padding-left:18px;line-height:1.25}
   .meta{font-size:25px;color:#A1A1A6;font-weight:700}`;
  const nmH=s=>{const p=String(s).split(' ');return `${esc(p[0])} <span>${esc(p.slice(1).join(' '))}</span>`;};
  const hw=x=>x.ht?`${Math.floor(x.ht/12)}'${Math.round(x.ht%12)}"${x.wt?`, ${Math.round(x.wt)}`:''}`:'';
  const slide=x=>page(`<div class="ey">Devy spotlight · ${esc(x.tag||'Prospect')}</div><h1>${nmH(x.n)}</h1>
   <div class="box" style="top:420px;padding:20px 36px"><div class="meta">${x.pos} · ${esc(x.school)}${x.cls?` · ${x.cls}`:''}${hw(x)?` · ${hw(x)}`:''}${x.stars?` · ${x.stars}★ recruit`:''}</div>
   <div class="big"><b>${esc(x.txt)}</b><div>starter odds<br>fantasy starter season<br>in his first 3 NFL years</div></div>
   ${x.projTxt?`<div class="rw"><div><b>Draft outlook</b><small>${esc(x.projTxt.replace(/ · [A-Z]{2,3} slot$/,''))}</small></div><em>${x.dclass}</em></div>`:''}
   ${x.key?`<div class="rw"><div><b>Production</b><small>${esc(x.key)}</small></div></div>`:''}
   ${x.use!=null?`<div class="rw"><div><b>Share of his team's plays</b><small>${x.ppa!=null?`${Math.round(x.ppa)} points added (PPA) this season`:'usage this season'}</small></div><em>${pc(x.use)}</em></div>`:''}
   ${x.tag==='Riser'?`<div class="rw"><div><b>Rising</b><small>his share of the offense vs last season</small></div><em>+${Math.round(x.trend*100)}%</em></div>`:''}
   ${x.comps&&x.comps.length?`<div class="rw"><div><b>Profile comps</b><small>${x.comps.map(c=>`${esc(c.n)} (${c.y}${c.r?`, Rd ${c.r}`:''})`).join(' · ')}</small></div></div>`:''}</div>
   <div class="foot">Starter = top-12 QB/TE or top-24 RB/WR PPR season. Model tested on draft classes it never saw: our 35%+ calls came true 43.5% of the time. 40%+ is the top of the scale.</div>`,CSS);
  const cover=page(`<div class="ey">Devy spotlight · ${new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'America/New_York'})}</div><h1>College players<br><span>worth targeting.</span></h1>
   <div class="box" style="top:420px;padding:16px 36px">${pick.map(x=>`<div class="rw"><div><b>${esc(x.n)} <span style="font-size:22px;color:#8E8E93">${x.pos} · ${esc(x.school)}</span></b><small>${esc(x.why)}</small></div><em>${esc(x.txt)}<span style="display:block;font-size:19px;color:#8E8E93">starter odds</span></em></div>`).join('')}</div>
   <div class="foot">Odds from Hashmark's Devy Lab: recruiting, usage and efficiency, tested on past draft classes. Swipe →</div>`,CSS);
  const age=(Date.now()-new Date(D.asof||0).getTime())/864e5;
  const checks=[C(age<10,`college data ${age.toFixed(1)} days old`),C(pick.length>=2,`${pick.length} prospects`),C(pick.every(x=>x.odds>0&&x.odds<1&&x.txt),'odds in range'),C(new Set(pick.map(x=>x.id)).size===pick.length,'no repeats')];
  return {key,checks,title:`Devy spotlight`,html:[cover,...pick.map(slide)],devy:pick.map(x=>x.id),
    caption:`Devy spotlight, college players worth targeting in devy drafts and trades: ${pick.map(x=>`${x.n} (${x.pos}, ${x.school})`).join(', ')}.\n\n${pick.map(x=>`${x.n}: ${x.txt} starter odds. ${x.projTxt?x.projTxt.replace(/ · [A-Z]{2,3} slot$/,'')+'. ':''}${x.key}.`).join('\n\n')}\n\nStarter odds = the chance of a top-12 QB/TE or top-24 RB/WR PPR season in his first three NFL years, from Hashmark's Devy Lab model (recruiting, usage and efficiency). Tested on draft classes it never saw. Full boards for every class are in the app.\n\n${TAGS} #devyfootball #collegefootball #dynastyrookies`};}
module.exports={devy};
