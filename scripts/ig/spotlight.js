// Wednesday spotlight (owner 2026-12-06, picked from mockups R1 + D1): one carousel, cover + 2 redraft stashes + 2 dynasty
// value ladders. Redraft: rostered <= 50% of Sleeper redraft leagues (data/rostered.json) with a rest-of-season rank inside
// QB20 / RB36 / WR40 / TE14 (app rosPPG, half-PPR), position rank, a more-rostered player at
// the same position who projects less, and the fantasy-playoff schedule. Dynasty: market value = mean of the public
// Superflex sources in data/values.json (DD, FantasyCalc, RosterAudit, DynastyProcess), position rank, two players above
// and below, the nearest next-draft pick (on Dynasty Dealer's scale, the only source pricing picks), FantasyCalc's 30-day change; one "buy window" (young, falling 12%+) and one
// "rising" (12%+) player, both 2,000-7,000. Breakout odds (app) added when 10%+. Market numbers are the market's, said so.
const SRC=['dd','fc_sf','ra_sf','dp_sf'],POS=['QB','RB','WR','TE'],MIN={QB:14,RB:9,WR:9,TE:7};
const f1=x=>x.toFixed(1),pc=x=>Math.round(x*100)+'%',n0=x=>Math.round(x).toLocaleString('en-US');
const short=s=>{const p=String(s).split(' ');return p.length>1?p[0][0]+'. '+p.slice(1).join(' '):s;};
async function spotlight({page,C,esc,TAGS,ROWCSS,posted,data,players,AD,curWeek}){
  const d=AD();if(!d||!d.ros)return null;const {wk,season,T}=await curWeek();if(!wk)return null;const key=`spotlight-${season}-${wk}`;if(posted(key)&&!process.env.IG_TEST)return null;
  const R=await data('rostered.json'),V=await data('values.json'),PL=await players();const pct=R.pct||{};
  // ---------- redraft ----------
  const FW=(T.fplay_weeks||[]).filter(w=>w>=wk);const sch=t=>{const tm=T.teams[t];if(!tm)return [];return (tm.fplay||[]).filter(x=>FW.includes(x.wk)).sort((a,b)=>a.wk-b.wk);};
  const fac=(t,pos)=>{const e=((T.teams[t]||{}).env||{})[pos]||[];const v=FW.map(w=>(e.find(x=>x.wk===w)||{}).f).filter(x=>typeof x==='number');return v.length?v.reduce((a,b)=>a+b,0)/v.length:null;};
  const ok=x=>!/^(IR|Out|PUP|Sus|Doubtful)/i.test(x.inj||'');const rk={};
  for(const p of POS)d.ros.filter(x=>x.pos===p).sort((a,b)=>b.ros-a.ros).forEach((x,i)=>rk[x.id]=i+1);
  const RK={QB:20,RB:36,WR:40,TE:14};const _c=0;const cand=d.ros.filter(x=>POS.includes(x.pos)&&rk[x.id]<=RK[x.pos]&&pct[x.id]!=null&&pct[x.id]<=.5&&ok(x)).sort((a,b)=>rk[a.id]-rk[b.id]||b.ros-a.ros);
  const RD=[];for(const x of cand){if(RD.length>=2)break;if(RD.some(y=>y.pos===x.pos))continue;
    const cmp=d.ros.filter(y=>y.pos===x.pos&&y.id!==x.id&&(pct[y.id]||0)>=.75&&y.ros<=x.ros-.5).sort((a,b)=>b.ros-a.ros)[0]||null;
    const f=fac(x.team,x.pos);RD.push({...x,rank:rk[x.id],pct:pct[x.id],cmp,cmpPct:cmp?pct[cmp.id]:null,sch:sch(x.team),f});}
  // ---------- dynasty ----------
  const mk=k=>{const x=V.v[k];if(!x)return null;const v=SRC.map(s=>x[s]).filter(y=>typeof y==='number'&&y>0);return v.length>=2?v.reduce((a,b)=>a+b,0)/v.length:null;};
  const U=[];for(const k of Object.keys(V.v)){const p=PL[k];if(!p||!POS.includes(p.position))continue;const m=mk(k);if(!m||m<800)continue;const x=V.v[k];
    const tr=typeof x.fc_tr==='number'&&typeof x.fc_sf==='number'&&x.fc_sf-x.fc_tr>300?x.fc_tr/(x.fc_sf-x.fc_tr):null;
    U.push({dd:x.dd,id:k,name:`${p.first_name} ${p.last_name}`,pos:p.position,team:p.team||'FA',age:p.age,m,tr,ecr:x.ecr_dsf,brk:(d.brkAll||{})[k]||null});}
  const byPos={};for(const p of POS){byPos[p]=U.filter(x=>x.pos===p).sort((a,b)=>b.m-a.m);byPos[p].forEach((x,i)=>x.rk=i+1);}
  const ny=+season+1,picks=[];for(const r of [1,2,3,4])for(const s of ['early','mid','late']){const v=(V.v[`pick_${ny}_${r}_${s}`]||{}).dd;if(v)picks.push({lab:`${s} ${ny} ${['1st','2nd','3rd','4th'][r-1]}`,v});}
  const pickOf=v=>{if(!picks.length)return null;const top=picks.reduce((a,b)=>b.v>a.v?b:a);if(v>top.v*1.15)return `more than an ${top.lab}`;const n=picks.reduce((a,b)=>Math.abs(b.v-v)<Math.abs(a.v-v)?b:a);return Math.abs(n.v-v)/v<.35?`about a${/^e/.test(n.lab)?'n':''} ${n.lab}`:null;};
  const band=U.filter(x=>x.m>=2000&&x.m<=7000&&x.tr!=null&&x.team!=='FA');
  const buy=band.filter(x=>x.tr<=-.12&&(x.age||30)<=26).sort((a,b)=>a.tr-b.tr)[0],rise=band.filter(x=>x.tr>=.12&&(!buy||x.id!==buy.id)).sort((a,b)=>b.tr-a.tr)[0];
  const DY=[buy&&{...buy,kind:'buy'},rise&&{...rise,kind:'rise'}].filter(Boolean).map(x=>{const L=byPos[x.pos],i=L.findIndex(y=>y.id===x.id);return {...x,lad:L.slice(Math.max(0,i-2),i+3),pick:x.dd?pickOf(x.dd):null};});
  if(!RD.length&&!DY.length)return null;
  // ---------- slides ----------
  const CSS=ROWCSS+`.rw{height:auto;min-height:84px;padding:12px 0}.rw small{display:block}.rw em{font-style:normal;font-size:38px;font-weight:800;color:#FF7A2E}.rw em.g{color:#8E8E93}
   .big{display:flex;align-items:flex-end;gap:24px;padding:8px 0 24px;border-bottom:1px solid #232429;margin-bottom:6px}.big b{font-size:120px;font-weight:800;letter-spacing:-.05em;line-height:.85}.big div{font-size:24px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#D1D1D6;border-left:4px solid #FF7A2E;padding-left:18px;line-height:1.2}
   .meta{font-size:26px;color:#A1A1A6;font-weight:700;margin:-6px 0 0}.lr{display:grid;grid-template-columns:88px 1fr 150px;align-items:center;min-height:74px;border-bottom:1px solid #232429;font-size:29px;font-weight:700}.lr:last-child{border:0}
   .lr span{color:#8E8E93;font-size:22px}.lr em{font-style:normal;text-align:right;font-size:32px;font-weight:800}.lr.me{background:linear-gradient(90deg,rgba(232,90,12,.22),transparent);margin:0 -36px;padding:0 36px;border-radius:16px;border:0}.lr.me b,.lr.me em{color:#FF7A2E}`;
  const nmH=s=>{const p=String(s).split(' ');return `${esc(p[0])} <span>${esc(p.slice(1).join(' '))}</span>`;};
  const opp=x=>x.sch.map(g=>(g.home?'vs ':'@ ')+g.o).join(' · ');const grade=f=>f==null?'':f>=1.04?'friendly':f<=.96?'tough':'neutral';
  const rdSlide=x=>page(`<div class="ey">Redraft · rest-of-season stash</div><h1>${nmH(x.name)}</h1>
   <div class="box" style="top:420px;padding:20px 36px"><div class="meta">${x.pos} · ${esc(x.team)} · rostered in ${pc(x.pct)} of leagues</div>
   <div class="big"><b>${f1(x.ros)}</b><div>pts per game<br>rest of season<br>${x.pos}${x.rank}</div></div>
   <div class="rw"><div><b>On waivers in ${pc(1-x.pct)}</b><small>of 500 Sleeper redraft leagues</small></div><em>${pc(1-x.pct)}</em></div>
   ${x.cmp?`<div class="rw"><div><b>vs ${esc(x.cmp.name)}</b><small>rostered in ${pc(x.cmpPct)} · projects ${f1(x.cmp.ros)} per game</small></div><em>+${f1(x.ros-x.cmp.ros)}</em></div>`:''}
   ${x.sch.length?`<div class="rw"><div><b>Playoff weeks ${x.sch.map(g=>g.wk).join('-').replace(/-(\d+)-(\d+)$/,'-$2')}</b><small>${esc(opp(x))}${x.f!=null?` · ${grade(x.f)} for ${x.pos}s (${x.f>=1?'+':'−'}${Math.abs(Math.round((x.f-1)*100))}%)`:''}</small></div><em class="g">${x.sch.length} gm</em></div>`:''}</div>
   <div class="foot">Half-PPR. Rest-of-season projection from Hashmark's tested model; rostered share from 500 Sleeper redraft leagues this week.</div>`,CSS);
  const dySlide=x=>page(`<div class="ey">Dynasty · ${x.kind==='buy'?'buy window':'rising'}</div><h1>${nmH(x.name)}</h1>
   <div class="box" style="top:420px;padding:20px 36px"><div class="meta">${x.pos} · ${esc(x.team)}${x.age?` · age ${x.age}`:''} · Superflex market</div>
   <div class="big"><b>${n0(x.m)}</b><div>market value<br>${x.pos}${x.rk}${x.ecr?` · #${Math.round(x.ecr)} overall`:''}<br><span style="color:${x.tr<0?'#FF453A':'#FF7A2E'}">${x.tr>0?'+':'−'}${Math.abs(Math.round(x.tr*100))}% in 30 days</span></div></div>
   ${x.lad.map(y=>`<div class="lr${y.id===x.id?' me':''}"><span>${y.pos}${y.rk}</span><b>${esc(y.name)}</b><em>${n0(y.m)}</em></div>`).join('')}</div>
   <div class="foot">${x.pick?`In picks: ${x.pick}. `:''}${x.brk?`Hashmark breakout odds ${pc(x.brk)}. `:''}Market = average of public dynasty values (10,000 = the top player).</div>`,CSS);
  const all=[...RD.map(x=>({x,t:`Redraft stash · ${pc(x.pct)} rostered`,v:`${f1(x.ros)}`,u:'pts/g'})),...DY.map(x=>({x,t:x.kind==='buy'?`Dynasty buy window · ${Math.round(x.tr*100)}% in 30 days`:`Dynasty riser · +${Math.round(x.tr*100)}% in 30 days`,v:n0(x.m),u:'value'}))];
  const cover=page(`<div class="ey">Week ${wk} · Wednesday spotlight</div><h1>Four names<br><span>worth your attention.</span></h1>
   <div class="box" style="top:420px;padding:16px 36px">${all.map(a=>`<div class="rw"><div><b>${esc(a.x.name)} <span style="font-size:22px;color:#8E8E93">${a.x.pos}</span></b><small>${esc(a.t)}</small></div><em>${a.v}<span style="display:block;font-size:20px;color:#8E8E93;text-align:right">${a.u}</span></em></div>`).join('')}</div>
   <div class="foot">Redraft first, then dynasty. Swipe →</div>`,CSS).replace('Four names',all.length===4?'Four names':`${['','One name','Two names','Three names'][all.length]}`);
  const html=[cover,...RD.map(rdSlide),...DY.map(dySlide)];
  const vAge=(Date.now()-new Date(V.asof||0).getTime())/864e5;
  const checks=[C(vAge<4,`values.json ${vAge.toFixed(1)} days old`),C(Math.abs((R.week||0)-wk)<=1,`rostered.json week ${R.week}, this week ${wk}`),C(RD.length>=1,`${RD.length} redraft stashes`),C(DY.length>=1,`${DY.length} dynasty players`),
    C(RD.every(x=>x.ros>0&&x.pct>=0&&x.pct<=.5),'redraft numbers in range'),C(DY.every(x=>x.lad.length>=3&&x.lad.some(y=>y.id===x.id)),'every ladder has neighbours'),C(DY.every(x=>Math.abs(x.tr)<1),'30-day changes plausible')];
  return {key,checks,title:`Week ${wk} spotlight`,html,
    caption:`Week ${wk} spotlight.\n\n${RD.map(x=>`${x.name} (${x.pos}, ${x.team}): projects ${f1(x.ros)} half-PPR points a game the rest of the season (${x.pos}${x.rank}) and is still available in ${pc(1-x.pct)} of Sleeper redraft leagues.${x.cmp?` That's ${f1(x.ros-x.cmp.ros)} more per game than ${x.cmp.name}, who is rostered in ${pc(x.cmpPct)}.`:''}`).join('\n\n')}\n\n${DY.map(x=>`${x.name} (${x.pos}${x.rk} in Superflex dynasty): market value ${n0(x.m)}, ${x.tr>0?'up':'down'} ${Math.abs(Math.round(x.tr*100))}% in 30 days. Priced between ${x.lad.filter(y=>y.id!==x.id).slice(0,2).map(y=>y.name).join(' and ')}${x.pick?`; ${x.pick} in pick terms`:''}.${x.kind==='buy'?' A falling price on a young player is a buy window if you believe in him.':''}`).join('\n\n')}\n\nRest-of-season projections are Hashmark's (graded every week against real results). Dynasty values are the market's: the average of public dynasty value sources.\n\n${TAGS} #dynastyfootball #waiverwire`};}
module.exports={spotlight};
