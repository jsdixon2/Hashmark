// Primetime spotlight (owner 2026-12-14): head to head + the craziest meeting + series records + then and now, for every
// night game (Thu/Sun/Mon from 7 pm ET, any Saturday or holiday game). Data: bt/nfl/h2h.json.gz (scripts/build_h2h.py,
// games since 1999; player lines only from 2006, older nflverse lines can miss yards), data/sched.json for tonight,
// Sleeper projections (PPR) for "then and now". One post per game (key prime-<season>-<wk>-<away>-<home>).
const fs=require('fs'),path=require('path'),zlib=require('zlib');const ROOT=path.join(__dirname,'..','..');
const NICK={ARI:'Cardinals',ATL:'Falcons',BAL:'Ravens',BUF:'Bills',CAR:'Panthers',CHI:'Bears',CIN:'Bengals',CLE:'Browns',DAL:'Cowboys',DEN:'Broncos',DET:'Lions',GB:'Packers',HOU:'Texans',IND:'Colts',JAX:'Jaguars',KC:'Chiefs',LA:'Rams',LAC:'Chargers',LV:'Raiders',MIA:'Dolphins',MIN:'Vikings',NE:'Patriots',NO:'Saints',NYG:'Giants',NYJ:'Jets',PHI:'Eagles',PIT:'Steelers',SF:'49ers',SEA:'Seahawks',TB:'Buccaneers',TEN:'Titans',WAS:'Commanders'};
const FR={OAK:'LV',SD:'LAC',STL:'LA',LAR:'LA',JAC:'JAX'},fr=t=>FR[t]||t,nk=t=>NICK[fr(t)]||t;
const n0=x=>Math.round(x).toLocaleString('en-US');const C=(ok,msg)=>({ok:!!ok,msg});
const PT={WC:'Wild Card round',DIV:'Divisional round',CON:'Conference title game',SB:'Super Bowl'};
const etNow=()=>{const s=new Date().toLocaleString('en-US',{timeZone:'America/New_York',hour12:false});const [d,t]=s.split(', ');const [m,dd,y]=d.split('/');return {date:`${y}-${m.padStart(2,'0')}-${dd.padStart(2,'0')}`,hm:t.slice(0,5).replace(/^24/,'00'),dow:new Date(`${y}-${m}-${dd}T12:00:00`).getDay()};};
function pickGame(posted){const S=JSON.parse(fs.readFileSync(path.join(ROOT,'data/sched.json'),'utf8'));const N=process.env.IG_PRIME_NOW?JSON.parse(process.env.IG_PRIME_NOW):etNow();
  const today=(S.games||[]).filter(g=>g.day===N.date&&!g.final&&g.time);
  const night=today.filter(g=>{const d=new Date(`${g.day}T12:00:00`).getDay();return d===0?g.time>='19:00':d===6?true:g.time>='16:00';});
  const ok=night.filter(g=>g.time>N.hm).sort((a,b)=>a.time<b.time?-1:1);
  for(const g of ok){const key=`prime-${S.season}-${g.wk}-${fr(g.a)}-${fr(g.h)}`;if(!posted(key))return {g,key,season:S.season};}return null;}
const H2H=()=>JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT,'bt/nfl/h2h.json.gz'))).toString());
const tm=(g,t)=>g.a===t?g.as:g.hs,winr=g=>g.as>g.hs?g.a:g.hs>g.as?g.h:null,lose=g=>winr(g)===g.a?g.h:g.a;
const when=g=>g.t==='REG'?`${g.s}, Week ${g.w}`:`${g.s} season, ${PT[g.t]||'playoffs'}`;
const city={ARI:'Arizona',ATL:'Atlanta',BAL:'Baltimore',BUF:'Buffalo',CAR:'Carolina',CHI:'Chicago',CIN:'Cincinnati',CLE:'Cleveland',DAL:'Dallas',DEN:'Denver',DET:'Detroit',GB:'Green Bay',HOU:'Houston',IND:'Indianapolis',JAX:'Jacksonville',KC:'Kansas City',LA:'Los Angeles',LAC:'Los Angeles',LV:'Las Vegas',MIA:'Miami',MIN:'Minnesota',NE:'New England',NO:'New Orleans',NYG:'New York',NYJ:'New York',PHI:'Philadelphia',PIT:'Pittsburgh',SF:'San Francisco',SEA:'Seattle',TB:'Tampa Bay',TEN:'Tennessee',WAS:'Washington'};
function facts(g,maxTot){// candidate facts for one meeting, each [weight, title, desc]
  const W=winr(g),Lz=lose(g),tot=g.as+g.hs,mg=Math.abs(g.as-g.hs),F=[];let sc=0;
  if(g.t!=='REG'){sc+=1.5;}if(g.ot){sc+=1.5;F.push([1.5,'Overtime','Decided in overtime.']);}
  if(tot>=55){sc+=(tot-45)/10;F.push([(tot-45)/10,`${tot} total points`,tot>=maxTot?'The most points in any meeting between these two since 1999.':'']);}
  if(mg<=3&&!g.ot){sc+=1;}if(mg>=28){sc+=1;F.push([1,`A ${mg}-point blowout`,'']);}
  if(g.sp!=null&&W){const dog=W===g.h?-g.sp:g.sp;if(dog>=3){const v=dog>=7?1.5:.7;sc+=v;F.push([v,`${nk(W)} won as ${dog%1?dog.toFixed(1):dog}-point underdogs`,'']);}}
  for(const t of [g.a,g.h]){const x=g.x[t];if(!x)continue;const lines=g.s>=2006;
    if(x.to>=5){sc+=1.5;F.push([1.5,`${nk(t)}: ${x.to} turnovers`,lines&&x.pa&&x.pa[5]>=4?`${x.pa[0]} threw ${x.pa[5]} interceptions.`:'']);}
    if(!lines)continue;
    if(x.pa&&x.pa[3]>=400){sc+=1;F.push([1,`${x.pa[0]}: ${n0(x.pa[3])} passing yards`,`${x.pa[1]} of ${x.pa[2]}, ${x.pa[4]} TD, ${x.pa[5]} INT.`]);}
    else if(x.pa&&x.pa[5]>=4){sc+=1;F.push([1,`${x.pa[0]}: ${x.pa[5]} interceptions`,`${x.pa[1]} of ${x.pa[2]} for ${n0(x.pa[3])} yards.`]);}
    if(x.ru&&x.ru[2]>=150){sc+=1;F.push([1,`${x.ru[0]}: ${x.ru[2]} rushing yards`,`${x.ru[1]} carries, ${x.ru[3]} TD.`]);}
    if(x.re&&x.re[2]>=150){sc+=1;F.push([1,`${x.re[0]}: ${x.re[2]} receiving yards`,`${x.re[1]} catches, ${x.re[3]} TD.`]);}
    if(x.fp&&x.fp[2]>=35){sc+=1;F.push([.9,`${x.fp[0]}: ${x.fp[2]} PPR points`,'']);}}
  return {sc,F:F.sort((a,b)=>b[0]-a[0])};}
async function proj(season,wk,teams){const get=async u=>{const r=await fetch(u);if(!r.ok)throw new Error(u);return r.json();};
  const PJ=await get(`https://cdn.hashmarkff.com/sleeper/projections/nfl/regular/${season}/${wk}`).catch(()=>get(`https://api.sleeper.app/v1/projections/nfl/regular/${season}/${wk}`));
  const PL=await get('https://cdn.hashmarkff.com/sleeper/players-lite.json').catch(()=>get('https://cdn.hashmarkff.com/sleeper/players/nfl'));
  const best={};for(const r of PJ){const p=(PL[r.player_id])||{};const t=fr(p.team||r.team||'');if(!teams.includes(t)||!['QB','RB','WR','TE'].includes(p.position))continue;
    const v=(r.stats||{}).pts_ppr||0;if(/out|ir|sus|pup|doubt/i.test(p.injury_status||''))continue;if(!best[t]||v>best[t].v)best[t]={v,name:p.full_name||`${p.first_name} ${p.last_name}`,pos:p.position};}
  return best;}
async function build(posted,TAGS){const pk=pickGame(posted);if(!pk)return null;const {g:G,key,season}=pk;const A=fr(G.a),B=fr(G.h);
  const all=(H2H().P[[A,B].sort().join('|')]||[]).filter(g=>g.d<G.day);if(all.length<3)return null;
  const reg=all.filter(g=>g.t==='REG'),po=all.filter(g=>g.t!=='REG');const wins=(L,t)=>L.filter(g=>winr(g)===t).length;
  const ra=wins(reg,A),rb=wins(reg,B),ties=reg.length-ra-rb,pa=wins(po,A),pb=wins(po,B);
  const lead=ra===rb?null:ra>rb?A:B,hi=Math.max(ra,rb),lo=Math.min(ra,rb);
  // streak (all meetings)
  let st=0,sw=null;for(const g of [...all].reverse()){const w=winr(g);if(!w)break;if(sw===null)sw=w;if(w!==sw)break;st++;}
  const atB=all.filter(g=>g.h===B&&g.loc!=='Neutral'),atA=all.filter(g=>g.h===A&&g.loc!=='Neutral');
  const avg=t=>(all.reduce((s,g)=>s+tm(g,t),0)/all.length).toFixed(1);
  const nite=G.when?G.when.split(' ')[0]:'',dayN={Mon:'Monday',Thu:'Thursday',Sun:'Sunday',Sat:'Saturday',Fri:'Friday',Wed:'Wednesday',Tue:'Tuesday'}[nite]||'';
  const tim=G.when?G.when.replace(/^\w+ /,'').toLowerCase().replace(' pm',' pm'):'';
  const cover={lead:`${dayN?dayN+' night':'Tonight'} · ${nk(A)} at ${nk(B)} · ${tim} ET`,big:ties?`${ra}–${rb}–${ties}`:`${hi}–${lo}`,
    h:lead?`${nk(lead)} lead the series.`:'Dead even.<br>Tonight breaks the tie.',
    sub:`Regular-season meetings since 1999.${po.length?` Playoffs: ${pa===pb?`${pa}–${pb}`:`${nk(pa>pb?A:B)} ${Math.max(pa,pb)}–${Math.min(pa,pb)}`}.`:''}`};
  const S=[];
  S.push({type:'steps',h:'Head to head',items:[
    ['Regular season',`${nk(A)} ${ra} · ${nk(B)} ${rb}${ties?` · ${ties} tie${ties>1?'s':''}`:''}`],
    po.length?['Playoffs',`${nk(A)} ${pa} · ${nk(B)} ${pb}`]:null,
    atB.length?[`${nk(B)} at home`,`${wins(atB,B)}–${wins(atB,A)}`]:null,
    atA.length?[`${nk(A)} at home`,`${wins(atA,A)}–${wins(atA,B)}`]:null,
    sw?['Streak',st===1?`${nk(sw)} won the last meeting`:`${nk(sw)} have won ${st} straight`]:null,
    ['Average score',`${nk(A)} ${avg(A)} · ${nk(B)} ${avg(B)}`]].filter(Boolean).slice(0,5)});
  const last=[...all].reverse().slice(0,5);
  S.push({type:'list',h:'The last five meetings',sub:'Most recent first',colA:'SCORE',rows:last.map(g=>{const w=winr(g);return {n:when(g),m:w?`${nk(w)} win ${g.loc==='Neutral'?'at a neutral site':g.h===w?'at home':'on the road'}${g.ot?' · OT':''}`:'Tie',a:`${Math.max(g.as,g.hs)}–${Math.min(g.as,g.hs)}`};})});
  // craziest meeting
  const mxT=Math.max(...all.map(g=>g.as+g.hs));const ranked=all.map(g=>({g,...facts(g,mxT)})).sort((a,b)=>b.sc-a.sc);const cz=ranked[0];const cg=cz.g,cw=winr(cg);
  const items=[[`${cw?`${nk(cw)} ${Math.max(cg.as,cg.hs)}, ${nk(lose(cg))} ${Math.min(cg.as,cg.hs)}`:`Tie, ${cg.as}–${cg.hs}`}`,`${when(cg)} · ${cg.loc==='Neutral'?'neutral site':`${nk(cg.h)} home game`}`]];
  for(const f of cz.F){if(items.length>=4)break;items.push([f[1],f[2]]);}
  if(items.length<3)for(const t of [cg.a,cg.h]){const x=cg.x[t];if(cg.s>=2006&&x&&x.fp&&items.length<4)items.push([`${x.fp[0]}: ${x.fp[2]} PPR points`,`Best fantasy game for the ${nk(t)} that day.`]);}
  S.push({type:'steps',h:'The craziest meeting',items});
  // series records
  const R=[];const rec=(f,lab,fmt)=>{let b=null;for(const g of all)for(const t of [g.a,g.h]){if(g.s<2006)continue;const x=g.x[t];const v=x&&f(x);if(v&&(!b||v[0]>b.v[0]))b={v,g,t};}if(b)R.push({n:b.v[1],m:`${lab} · ${nk(b.t)}, ${b.g.s}${b.g.t!=='REG'?' playoffs':''} · ${b.v[2]}`,a:b.v[3]});};
  const bl=all.reduce((b,g)=>Math.abs(g.as-g.hs)>Math.abs(b.as-b.hs)?g:b,all[0]),hs=all.reduce((b,g)=>g.as+g.hs>b.as+b.hs?g:b,all[0]);
  R.push({n:'Biggest win',m:`${nk(winr(bl))} · ${when(bl)}`,a:`${Math.max(bl.as,bl.hs)}–${Math.min(bl.as,bl.hs)}`});
  if(hs!==bl)R.push({n:'Most points',m:`${hs.as+hs.hs} combined · ${when(hs)}`,a:`${Math.max(hs.as,hs.hs)}–${Math.min(hs.as,hs.hs)}`});
  rec(x=>x.pa&&[x.pa[3],x.pa[0],`${x.pa[4]} TD, ${x.pa[5]} INT`,n0(x.pa[3])+' yds'],'Most passing yards');
  rec(x=>x.ru&&[x.ru[2],x.ru[0],`${x.ru[1]} carries, ${x.ru[3]} TD`,n0(x.ru[2])+' yds'],'Most rushing yards');
  rec(x=>x.re&&[x.re[2],x.re[0],`${x.re[1]} catches, ${x.re[3]} TD`,n0(x.re[2])+' yds'],'Most receiving yards');
  S.push({type:'list',h:'Series records',sub:'Player records since 2006',colA:'',rows:R.slice(0,5)});
  // then and now
  let pj={};try{pj=await proj(season,G.wk,[A,B]);}catch(e){}
  const bestF=t=>{let b=null;for(const g of all){if(g.s<2006)continue;const x=g.x[t];if(x&&x.fp&&(!b||x.fp[2]>b.fp[2]))b={...x,g};}return b;};
  const tn=[];const vnames=[];
  for(const t of [A,B]){const b=bestF(t);if(b)tn.push({n:`${b.fp[0]} (${b.fp[1]})`,m:`${nk(t)} · best fantasy game in this matchup · ${b.g.s}`,a:String(b.fp[2])});
    if(pj[t]&&pj[t].v>=8){tn.push({n:`${pj[t].name} (${pj[t].pos})`,m:`${nk(t)} · top projection tonight (Sleeper)`,a:pj[t].v.toFixed(1)});vnames.push(pj[t].name);}}
  if(tn.length>=2)S.push({type:'list',h:vnames.length?'Then and now':'Best fantasy games in this matchup',sub:vnames.length?'PPR points · tonight’s numbers are projections':'PPR points, since 2006',colA:'PTS',rows:tn});
  S.push({type:'text',h:'Your call',html:`${lead?`Do the ${nk(lead)} add to their lead, or do the ${nk(lead===A?B:A)} close the gap?`:'Who breaks the tie tonight?'}<br><br><span class="mut">Comment your final score. Closest guess gets a shoutout in our story.</span>`});
  const checks=[C(!posted(key),'not posted yet'),C(all.length>=3,`${all.length} meetings since 1999`),C(ra+rb+ties===reg.length,'series record adds up'),
    C(S.every(s=>s.type!=='list'||s.rows.every(r=>r.a&&!/undefined|NaN/.test(r.a+r.n+r.m))),'every row has numbers')];
  const sr=lead?`The ${nk(lead)} lead the regular-season series ${hi}–${lo}${ties?`–${ties}`:''} since 1999.`:`Since 1999 the regular-season series is dead even: ${ra}–${rb}.`;
  return {key,title:`Primetime: ${nk(A)} at ${nk(B)}`,html:[],checks,game:{type:'score',a:G.a,h:G.h,day:G.day,time:G.time,wk:G.wk,season},verify:vnames.length?vnames:null,verifyMode:vnames.length?'week':null,
    series:{id:'prime',footL:`${nk(A)} vs ${nk(B)} since 1999`,cover,slides:S},
    caption:`${nk(A)} at ${nk(B)}, ${dayN?dayN+' night':'tonight'} 🏈\n\n${sr}${po.length?` In the playoffs: ${nk(A)} ${pa}, ${nk(B)} ${pb}.`:''} Swipe for the craziest meeting and the series records.\n\nComment your final score. Closest guess gets a shoutout in our story.\n\nSource: nflverse game results and box scores. Older player lines can differ from official totals by a few yards.\n\n${TAGS}`};}
module.exports={build,pickGame};
