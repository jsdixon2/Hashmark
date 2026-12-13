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
  const hw=x=>x.ht?`${Math.floor(x.ht/12)}'${Math.round(x.ht%12)}"${x.wt?`, ${Math.round(x.wt)} lb`:''}`:'';
  const CW=t=>{const k=String(t||'').toLowerCase().replace(/[^a-z]/g,'');return ({fr:'freshman',freshman:'freshman',so:'sophomore',soph:'sophomore',sophomore:'sophomore',jr:'junior',junior:'junior',sr:'senior',senior:'senior',gr:'graduate',grad:'graduate'})[k]||String(t||'');};
  const n0=v=>Math.round(v).toLocaleString('en-US'),f1=v=>(Math.round(v*10)/10).toFixed(1);
  // owner 2026-12-13: show WHY (real production, size, recruiting, where he ranks), not just a score. Ranks are among the
  // college players at his position in Hashmark's data this season (6+ games). Projected NFL pick is NOT shown: x54 check,
  // the app's projected pick missed badly on 2016-23 classes (projected top 10 went ~#104 median).
  const cur=D.season,pool=pos=>D.p.filter(y=>y.pos===pos&&y.last&&y.last.y===cur&&(y.last.g||0)>=6&&y.m);
  const MET={WR:[['dom','of his team’s receiving yards and TDs',pc,null,'of team receiving'],['ts','of his team’s targets',pc,null,'target share'],['yptpa','receiving yards per team pass attempt',f1,null,'yds per team pass'],['x20','catches of 20+ yards',v=>n0(v),x=>x.last&&x.last.x20,'catches of 20+ yds']],
    TE:[['dom','of his team’s receiving yards and TDs',pc,null,'of team receiving'],['ts','of his team’s targets',pc,null,'target share'],['yptpa','receiving yards per team pass attempt',f1,null,'yds per team pass'],['x20','catches of 20+ yards',v=>n0(v),x=>x.last&&x.last.x20,'catches of 20+ yds']],
    RB:[['scrim','of his team’s scrimmage yards',pc,null,'of team scrimmage yds'],['ypc','yards per carry',f1,null,'yds per carry'],['ts','of his team’s targets',pc,null,'target share']],
    QB:[['ypa','yards per pass attempt',f1,null,'yds per attempt'],['rush','rushing yards a game',v=>n0(v),null,'rush yds a game'],['cmp','completion rate',pc,null,'completions']]};
  const val=(x,k,g)=>g?g(x):(x.m||{})[k];
  const reasons=x=>{const P=pool(x.pos),out=[];for(const [k,lab,fmt,g,sh] of MET[x.pos]||[]){const v=val(x,k,g);if(v==null||!isFinite(v))continue;
      const vs=P.map(y=>val(y,k,g)).filter(z=>z!=null&&isFinite(z));if(vs.length<30)continue;const r=1+vs.filter(z=>z>v).length,n=vs.length;
      if(r/n>.25)continue;out.push({v:fmt(v),lab,sh,r,n,q:r/n,rt:r<=10?`#${r} of ${n}`:`top ${Math.max(1,Math.ceil(100*r/n))}%`,rl:r<=10?`#${r} of ${n} college ${x.pos}s`:`top ${Math.max(1,Math.ceil(100*r/n))}% of college ${x.pos}s`});}
    return out.sort((a,b)=>a.q-b.q).slice(0,3);};
  const statLine=x=>{const L=x.last||{};if(x.pos==='QB')return `${n0(L.pyd||0)} pass yds · ${L.ptd||0} TD, ${L.int||0} INT${L.ruyd?` · ${n0(L.ruyd)} rush yds`:''}`;
    if(x.pos==='RB')return `${n0(L.ruyd||0)} rush yds · ${(L.rutd||0)+(L.rtd||0)} TD${L.rec?` · ${L.rec} catches`:''}`;
    return `${L.rec||0} catches · ${n0(L.ryd||0)} yds · ${(L.rtd||0)+(L.rutd||0)} TD`;};
  const recTxt=x=>x.rec&&x.rec.stars?`${x.rec.stars}★${x.rec.rank&&x.rec.rank<=300?` · #${x.rec.rank} overall`:''}${x.rec.cls?`, class of ${x.rec.cls}`:''}`:'';
  pick.forEach(x=>{x.rs=reasons(x);x.stat=statLine(x);x.recT=recTxt(x);});
  const slide=x=>page(`<div class="ey">Devy spotlight · ${esc(x.tag||'Prospect')}</div><h1>${nmH(x.n)}</h1>
   <div class="box" style="top:400px;padding:18px 36px"><div class="meta">${x.pos} · ${esc(x.school)}${x.cls?` · ${(c=>c.charAt(0).toUpperCase()+c.slice(1))(CW(x.cls))}`:''}${hw(x)?` · ${hw(x)}`:''}</div>
   ${x.last?`<div class="rw"><div><b>${esc(x.stat)}</b><small>${cur} season · ${x.last.g} games</small></div></div>`:''}
   ${x.rs.map(r=>`<div class="rw"><div><b>${esc(r.v)} <span style="font-size:24px;color:#D1D1D6;font-weight:700">${esc(r.lab)}</span></b><small>among college ${x.pos}s with 6+ games this season</small></div><em>${esc(r.rt)}</em></div>`).join('')}
   ${x.bo&&x.bo.txt?`<div class="rw"><div><b>Broke out as a ${esc(CW(x.bo.txt))}</b><small>first season as a featured part of his offense</small></div></div>`:''}
   ${x.recT?`<div class="rw"><div><b>Recruit: ${esc(x.recT)}</b><small>247Sports composite</small></div></div>`:''}
   <div class="rw"><div><b>Starter odds</b><small>top-12 QB/TE or top-24 RB/WR PPR season in his first 3 NFL years</small></div><em>${esc(x.txt)}</em></div></div>
   <div class="foot">${x.tag==='Riser'?`His share of the offense is up ${Math.round(x.trend*100)}% on last season. `:''}Starter odds: Hashmark’s Devy Lab model, tested on draft classes it never saw (35%+ calls came true 43.5% of the time; 40%+ is the top of the scale).</div>`,CSS);
  const cover=page(`<div class="ey">Devy spotlight · ${new Date().toLocaleDateString('en-US',{month:'long',day:'numeric',timeZone:'America/New_York'})}</div><h1>College players<br><span>worth targeting.</span></h1>
   <div class="box" style="top:420px;padding:16px 36px">${pick.map(x=>`<div class="rw"><div><b>${esc(x.n)} <span style="font-size:22px;color:#8E8E93">${x.pos} · ${esc(x.school)}</span></b><small>${esc(x.stat)}${x.rs[0]?` · ${esc(x.rs[0].v)} ${esc(x.rs[0].sh)} (${esc(x.rs[0].rt)})`:''}</small></div><em>${esc(x.txt)}<span style="display:block;font-size:19px;color:#8E8E93">starter odds</span></em></div>`).join('')}</div>
   <div class="foot">Odds from Hashmark's Devy Lab: recruiting, usage and efficiency, tested on past draft classes. Swipe →</div>`,CSS);
  const age=(Date.now()-new Date(D.asof||0).getTime())/864e5;
  const checks=[C(age<10,`college data ${age.toFixed(1)} days old`),C(pick.length>=2,`${pick.length} prospects`),C(pick.every(x=>x.odds>0&&x.odds<1&&x.txt),'odds in range'),C(new Set(pick.map(x=>x.id)).size===pick.length,'no repeats'),C(pick.every(x=>x.last&&x.last.y===cur),'current-season stats for every player'),C(pick.every(x=>x.rs.length>=1),'a top-25% stat for every player'),C(!/NaN|undefined/.test(JSON.stringify(pick.map(x=>[x.stat,x.rs,x.recT]))),'no NaN/undefined')];
  const tiles=x=>{const L=x.last||{};return x.pos==='QB'?[[n0(L.pyd||0),'passing yards'],[String(L.ptd||0),'pass TDs']]:x.pos==='RB'?[[n0(L.ruyd||0),'rushing yards'],[String((L.rutd||0)+(L.rtd||0)),'touchdowns']]:[[n0(L.ryd||0),'receiving yards'],[String((L.rtd||0)+(L.rutd||0)),'touchdowns']];};
  const p0=pick[0],r0=p0.rs[0];const series={id:'devy',footL:`${p0.dclass||cur+1} class · starter odds ${p0.txt}`,cover:{lead:'College player to target',name:p0.n,sub:`${p0.pos} · ${p0.school}${hw(p0)?` · ${hw(p0)}`:''}`,tiles:tiles(p0),note:r0?`${r0.v} ${r0.lab} · ${r0.rt}`:''},
    slides:pick.map(x=>({type:'list',h:x.n,sub:`${x.pos} · ${x.school}${x.cls?` · ${(c=>c.charAt(0).toUpperCase()+c.slice(1))(CW(x.cls))}`:''}${hw(x)?` · ${hw(x)}`:''}`,rows:[
      x.last?{n:x.stat,m:`${cur} season · ${x.last.g} games`}:null,...x.rs.map(r=>({n:`${r.v} ${r.lab}`,m:`among college ${x.pos}s with 6+ games`,a:r.rt})),
      x.bo&&x.bo.txt?{n:`Broke out as a ${CW(x.bo.txt)}`,m:'first season as a featured part of his offense'}:null,x.recT?{n:`Recruit: ${x.recT}`,m:'247Sports composite'}:null,
      {n:'Starter odds',m:'top-12 QB/TE or top-24 RB/WR season in his first 3 NFL years',a:x.txt}].filter(Boolean)}))};
  return {key,checks,series,title:`Devy spotlight`,html:[cover,...pick.map(slide)],devy:pick.map(x=>x.id),
    caption:`Devy spotlight, college players worth targeting in devy drafts and trades: ${pick.map(x=>`${x.n} (${x.pos}, ${x.school})`).join(', ')}.\n\n${pick.map(x=>`${x.n} (${x.pos}, ${x.school}${hw(x)?`, ${hw(x)}`:''}): ${x.stat} in ${cur}.${x.rs.length?' '+x.rs.map(r=>`${r.v} ${r.lab} (${r.rl})`).join('; ')+'.':''}${x.recT?` Recruit: ${x.recT}.`:''} Starter odds ${x.txt}.`).join('\n\n')}\n\nStarter odds = the chance of a top-12 QB/TE or top-24 RB/WR PPR season in his first three NFL years, from Hashmark's Devy Lab model (recruiting, usage and efficiency). Tested on draft classes it never saw. Full boards for every class are in the app.\n\n${TAGS} #devyfootball #collegefootball #dynastyrookies`};}
module.exports={devy};
