// Fan series, set 2 (owner 2026-12-14 "build it all"). Weekly: nameteam (Tue), onestat (Wed), truth (Fri), blind (Sat),
// five (Sun). Fan slot `fan` (Tue/Wed/Sat 9 pm) rotates FMT below; every format has a prompt bank or builds from data, and
// no exact prompt repeats (keys in state). Stats: data/tm.json (nflverse season totals). Number formats use seasons from
// 2006 on (older nflverse lines can miss yards: Corey Dillon 2000 251 vs official 278). Team results: bt/nfl/h2h.json.gz.
const fs=require('fs'),path=require('path'),zlib=require('zlib');const ROOT=path.join(__dirname,'..','..');
const NICK={ARI:'Cardinals',ATL:'Falcons',BAL:'Ravens',BUF:'Bills',CAR:'Panthers',CHI:'Bears',CIN:'Bengals',CLE:'Browns',DAL:'Cowboys',DEN:'Broncos',DET:'Lions',GB:'Packers',HOU:'Texans',IND:'Colts',JAX:'Jaguars',KC:'Chiefs',LA:'Rams',LAC:'Chargers',LV:'Raiders',MIA:'Dolphins',MIN:'Vikings',NE:'Patriots',NO:'Saints',NYG:'Giants',NYJ:'Jets',PHI:'Eagles',PIT:'Steelers',SF:'49ers',SEA:'Seahawks',TB:'Buccaneers',TEN:'Titans',WAS:'Washington'};
const FR={OAK:'LV',SD:'LAC',STL:'LA',LAR:'LA',JAC:'JAX'},fr=t=>FR[t]||t,nk=t=>NICK[fr(t)]||t;
const n0=x=>Math.round(x).toLocaleString('en-US');const C=(ok,msg)=>({ok:!!ok,msg});const MIN=2006;
const POSN={QB:'quarterback',RB:'running back',WR:'receiver',TE:'tight end'};
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
let _tm=null;function TM(){if(_tm)return _tm;const d=JSON.parse(fs.readFileSync(path.join(ROOT,'data/tm.json'),'utf8'));
  const S={};for(const [k,v] of Object.entries(d.T)){const [t,y]=k.split('|');for(const r of v){const o=((S[r[0]]=S[r[0]]||{})[y]=S[r[0]][y]||{a:Array(15).fill(0),t:[]});for(let i=1;i<15;i++)o.a[i]+=r[i];o.t.push(fr(t));}}
  return _tm={P:d.P,T:d.T,S,last:d.last};}
let _h=null;const H2H=()=>_h||(_h=JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT,'bt/nfl/h2h.json.gz'))).toString()).P);
const seed=k=>{let h=2166136261;for(const c of String(k))h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0;};
const nm=(T,p)=>T.P[p][0];
// stat value of a season row: field index
const F={g:1,pts:2,cmp:3,att:4,pyd:5,ptd:6,int:7,car:8,ryd:9,rtd:10,rec:11,wyd:12,wtd:13};
const season=(T,p,y)=>T.S[p]&&T.S[p][y]&&T.S[p][y].a;
const teamOf=(T,p,y)=>{const o=T.S[p]&&T.S[p][y];return o?o.t.map(nk).join(' / '):'';};

// ---------- One stat (Wed) ----------
const STATS=[['pyd','passing yards','QB'],['ptd','passing touchdowns','QB'],['ryd','rushing yards','RB'],['rtd','rushing touchdowns','RB'],['rec','catches','WR'],['wyd','receiving yards','WR'],['wtd','receiving touchdowns','WR'],['wyd','receiving yards','TE'],['rec','catches','TE'],['ryd','rushing yards','QB']];
function onestat(posted,TAGS,wkNo){const T=TM();
  for(let k=0;k<STATS.length;k++){const [f,lab,pos]=STATS[(wkNo+k)%STATS.length];const L=[];
    for(const [p,ys] of Object.entries(T.S)){if(T.P[p][1]!==pos)continue;for(const [y,o] of Object.entries(ys)){if(+y<MIN)continue;L.push({p:+p,y:+y,v:o.a[F[f]],a:o.a});}}
    L.sort((a,b)=>b.v-a.v);const top=L.slice(0,25);const x=top.find(z=>!posted(`onestat-${z.p}-${z.y}`));if(!x)continue;
    const a=x.a,rank=L.indexOf(x)+1,team=teamOf(T,x.p,x.y),col=(T.P[x.p][2]||'').split(';')[0].trim();
    const other=pos==='QB'?(f==='ryd'?`${n0(a[5])} passing yards, ${a[6]} TD passes`:f==='pyd'?`${a[6]} TD passes, ${a[7]} interceptions`:`${n0(a[5])} passing yards`)
      :pos==='RB'?(f==='ryd'?`${a[10]} rushing TDs, ${a[11]} catches`:`${n0(a[9])} rushing yards`):`${a[11]} catches, ${n0(a[12])} yards, ${a[13]} TD`.replace(new RegExp(`^${a[F[f]]} catches, `),'');
    const clues=[[`A ${POSN[pos]}. That year he also had ${other}.`,''],[`He played for the ${team}.`,''],col?[`College: ${col}`,'']:[`He was in his ${ordinal(Object.keys(T.S[x.p]).filter(y=>+y<=x.y).length)} season.`,'']];
    return {key:`onestat-${x.p}-${x.y}`,title:`One stat: ${nm(T,x.p)} ${x.y}`,html:[],game:{type:'name',ans:[nm(T,x.p)],year:x.y},checks:[C(!posted(`onestat-${x.p}-${x.y}`),'not posted yet'),C(x.v>0&&rank<=25,`#${rank} since ${MIN}`)],
      series:{id:'onestat',footL:'Comment the player and the year',cover:{lead:'One number. Name the player.',big:n0(x.v),h:`${cap(lab)}.<br>One season.`,sub:`The #${rank} season by a ${POSN[pos]} since ${MIN}. Comment the player and the year.`},
        slides:[{type:'steps',h:'Clues',items:clues},{type:'text',h:'It was…',html:ans(`${nm(T,x.p)}, ${x.y}`,`${team}. ${n0(x.v)} ${lab}.<br><br><span class="mut">How many clues did you need?</span>`)}]},
      caption:`One stat 🏈\n\n${n0(x.v)} ${lab} in one season. Name the player and the year. Clues inside, answer at the end.\n\nStats: nflverse, regular season since ${MIN}.\n\n${TAGS}`};}
  return null;}
const ordinal=n=>n+(['th','st','nd','rd'][(n%100-20)%10]||['th','st','nd','rd'][n%100]||'th');
const cap=s=>s[0].toUpperCase()+s.slice(1);
const ans=(big,body)=>`<div style="font-family:G;font-weight:700;font-size:${big.length>20?104:130}px;line-height:.95;letter-spacing:-4px;color:#FF7A2E">${esc(big)}</div><div style="margin-top:34px">${body}</div>`;

// ---------- Blind résumé (Sat) ----------
function blind(posted,TAGS,wkNo){const T=TM();const ORD=['WR','RB','QB','TE'];
  const used=new Set();for(const k of (posted.keys?posted.keys():[]))if(k.startsWith('blind-'))k.slice(6).split('-').forEach(x=>used.add(+x));
  for(let k=0;k<4;k++){const pos=ORD[(wkNo+k)%4];const Q=[];
    for(const [p,ys] of Object.entries(T.S)){const pl=T.P[p];if(pl[1]!==pos||pl[3]<MIN-1||used.has(+p))continue;const yy=Object.keys(ys).map(Number).sort((a,b)=>a-b);if(yy.length<5||yy[0]!==pl[3]||yy[yy.length-1]>T.last-1)continue;
      const f3=[0,0,0];const idx=pos==='QB'?[5,6,7]:pos==='RB'?[9,10,11]:[11,12,13];for(const y of yy.slice(0,3))idx.forEach((i,j)=>f3[j]+=ys[y].a[i]);
      const car=yy.reduce((s,y)=>s+ys[y].a[pos==='QB'?5:pos==='RB'?9:12],0);Q.push({p:+p,yy,f3,car});}
    let best=null;for(let i=0;i<Q.length;i++)for(let j=i+1;j<Q.length;j++){const a=Q[i],b=Q[j];if(Math.min(a.f3[pos==='QB'?0:1],b.f3[pos==='QB'?0:1])<(pos==='QB'?7000:pos==='TE'?1500:2400))continue;
      const d=a.f3.reduce((s,v,k2)=>s+Math.abs(v-b.f3[k2])/Math.max(v,b.f3[k2],1),0);const gap=Math.max(a.car,b.car)/Math.max(1,Math.min(a.car,b.car));
      if(gap<1.6||d>.25)continue;const sc=gap-6*d;if(!best||sc>best.sc)best={a,b,sc,d};}
    if(!best)continue;let [A,B]=[best.a,best.b];if(seed(A.p+'x'+B.p)%2)[A,B]=[B,A];const key=`blind-${A.p}-${B.p}`;if(posted(key))continue;
    const lab=pos==='QB'?['passing yards','TD passes','interceptions']:pos==='RB'?['rushing yards','rushing TD','catches']:['catches','yards','TD'];
    const rnd=v=>v>=1000?`about ${n0(Math.round(v/50)*50)}`:String(v);
    const desc=x=>pos==='QB'||pos==='RB'?`${rnd(x.f3[0])} ${lab[0]}<br>${x.f3[1]} ${lab[1]} · ${x.f3[2]} ${lab[2]}`:`${x.f3[0]} ${lab[0]}<br>${rnd(x.f3[1])} ${lab[1]} · ${x.f3[2]} ${lab[2]}`;
    const longer=A.car>B.car?A:B,other=longer===A?B:A,L=longer===A?'A':'B';const cl=x=>(T.P[x.p][2]||'').split(';')[0].trim();
    const carTxt=x=>`${x.yy.length} seasons · ${n0(x.car)} career ${pos==='QB'?'passing':pos==='RB'?'rushing':'receiving'} yards`;
    const box=(lbl,x)=>`<div style="flex:1;padding:32px;border-radius:36px;background:rgba(255,255,255,.08)"><div style="font-family:G;font-weight:700;font-size:48px">Player ${lbl}</div><div class="mut" style="font-size:30px;font-weight:600;margin-top:10px">${desc(x)}</div></div>`;
    return {key,title:`Blind résumé: ${nm(T,A.p)} vs ${nm(T,B.p)}`,html:[],game:{type:'pick',opts:['A','B'],ans:L},checks:[C(!posted(key),'not posted yet'),C(best.d<=.25,'first three seasons within 25%')],
      series:{id:'blind',footL:'Stats: first three NFL seasons',cover:{lead:`Two ${POSN[pos]}s. First three seasons.`,h:'Same start.<br>Who kept going?',hs:116,extra:`<div style="display:flex;gap:20px;margin-top:44px">${box('A',A)}${box('B',B)}</div>`},
        slides:[{type:'steps',h:'One clue each',items:[[`Player A: rookie year ${A.yy[0]}${cl(A)?`, ${cl(A)}`:''}`,''],[`Player B: rookie year ${B.yy[0]}${cl(B)?`, ${cl(B)}`:''}`,'']]},
          {type:'text',h:'Comment A or B',html:`Which one finished with ${n0(longer.car)} career ${pos==='QB'?'passing':pos==='RB'?'rushing':'receiving'} yards?<br><br><span class="mut">Answer on the next slide.</span>`},
          {type:'text',h:`Player ${L}`,html:ans(nm(T,longer.p),`${carTxt(longer)}.<br><br>Player ${L==='A'?'B':'A'} was <b>${esc(nm(T,other.p))}</b>: ${carTxt(other)}.`)}]},
      caption:`Blind résumé 🏈\n\nTwo ${POSN[pos]}s with nearly the same first three seasons. One kept going. Comment A or B before you swipe to the answer.\n\nStats: nflverse, regular season. First-three-season yards rounded.\n\n${TAGS}`};}
  return null;}

// ---------- Finish the five (Sun) ----------
const LISTS=[['ryd','rushing yards',null,'Most rushing yards in a season'],['wyd','receiving yards',null,'Most receiving yards in a season'],['pyd','passing yards','QB','Most passing yards in a season'],
  ['ptd','TD passes','QB','Most TD passes in a season'],['rec','catches',null,'Most catches in a season'],['wtd','receiving TDs',null,'Most receiving TDs in a season'],['rtd','rushing TDs',null,'Most rushing TDs in a season'],
  ['wyd','receiving yards','TE','Most receiving yards by a tight end'],['ryd','rushing yards','QB','Most rushing yards by a quarterback'],['ryd','rushing yards','rookie','Most rushing yards by a rookie'],['wyd','receiving yards','rookie','Most receiving yards by a rookie'],['pts','PPR points','RB','Most PPR points by a running back']];
function five(posted,TAGS,wkNo){const T=TM();
  for(let k=0;k<LISTS.length;k++){const li=(wkNo+k)%LISTS.length,[f,lab,flt,h]=LISTS[li];const key=`five-${li}`;if(posted(key))continue;const L=[];
    for(const [p,ys] of Object.entries(T.S)){const pl=T.P[p];for(const [y,o] of Object.entries(ys)){if(+y<MIN)continue;if(flt==='rookie'&&+y!==pl[3])continue;if(flt&&flt!=='rookie'&&pl[1]!==flt)continue;L.push({p:+p,y:+y,v:f==='pts'?o.a[2]/10:o.a[F[f]],o});}}
    L.sort((a,b)=>b.v-a.v);const top=L.slice(0,5);if(top.length<5||top[3].v===top[4].v)continue;const hid=1+seed(key)%3;const x=top[hid];
    const fmt=v=>f==='pts'?v.toFixed(1):n0(v);
    const rows=top.map((z,i)=>i===hid?{n:'? ? ?',m:'Who is it?',a:'?'}:{n:`${nm(T,z.p)} · ${z.y}`,m:teamOf(T,z.p,z.y),a:fmt(z.v)});
    const col=(T.P[x.p][2]||'').split(';')[0].trim();
    return {key,title:`Finish the five: ${h}`,html:[],game:{type:'name',ans:[nm(T,x.p)],year:x.y},checks:[C(!posted(key),'not posted yet'),C(rows.length===5,'five rows')],
      series:{id:'five',footL:`Regular season, ${MIN} to today`,cover:{lead:`${h}, since ${MIN}`,h:`Five seasons.<br>We’ll show <span class="acc">four.</span>`,hs:124,sub:'Name the one we hid.'},
        slides:[{type:'list',h,sub:`Since ${MIN}`,colA:lab.toUpperCase().split(' ').pop(),rows},
          {type:'steps',h:'Clues',items:[[`${fmt(x.v)} ${lab} in ${x.y}`,''],[`He played for the ${teamOf(T,x.p,x.y)}`,''],col?[`College: ${col}`,'']:[`A ${POSN[T.P[x.p][1]]}`,'']]},
          {type:'text',h:'It was…',html:ans(`${nm(T,x.p)}, ${x.y}`,`${teamOf(T,x.p,x.y)}. ${fmt(x.v)} ${lab}.<br><br><span class="mut">Got it? Next week: a new list.</span>`)}]},
      caption:`Finish the five 🏈\n\n${h} since ${MIN}: we show four, you name the fifth. Comment before the answer.\n\nStats: nflverse, regular season.\n\n${TAGS}`};}
  return null;}

// ---------- Name the team (Tue) ----------
function teamSeasons(){const P=H2H();const R={};for(const L of Object.values(P))for(const g of L){for(const [t,o] of [[g.a,g.h],[g.h,g.a]]){const k=`${t}|${g.s}`;const r=R[k]=R[k]||{t,s:g.s,w:0,l:0,tie:0,pf:0,pa:0,po:[],reg:0};
  const pf=t===g.a?g.as:g.hs,pa=t===g.a?g.hs:g.as;if(g.t==='REG'){r.reg++;r.pf+=pf;r.pa+=pa;pf>pa?r.w++:pf<pa?r.l++:r.tie++;}else r.po.push({t:g.t,w:pf>pa});}}return R;}
function nameteam(posted,TAGS){const T=TM();const R=teamSeasons();
  const C2=Object.values(R).filter(r=>r.s>=MIN&&r.s<=T.last&&(r.w>=13||r.pf/r.reg>=30||r.po.some(x=>x.t==='SB'&&x.w)||r.w<=2)).sort((a,b)=>seed(a.t+a.s)-seed(b.t+b.s));
  const r=C2.find(z=>!posted(`nameteam-${z.t}-${z.s}`));if(!r)return null;const key=`nameteam-${r.t}-${r.s}`;
  const rows=(T.T[`${r.t}|${r.s}`]||T.T[`${Object.keys(FR).find(k=>FR[k]===r.t)}|${r.s}`]||[]);
  if(!rows.length)return null;const by=(pos,i)=>rows.filter(x=>T.P[x[0]][1]===pos).sort((a,b)=>b[i]-a[i]);
  const qb=by('QB',5)[0],rb=by('RB',9)[0],wr=[...by('WR',12),...by('TE',12)].sort((a,b)=>b[12]-a[12]).slice(0,2);
  const L=[];if(qb)L.push({n:'Quarterback',m:`${qb[3]} of ${qb[4]} passing · ${qb[7]} INT`,a:n0(qb[5]),b:String(qb[6])});
  wr.forEach((x,i)=>L.push({n:`Receiver ${i+1}`,m:`${x[11]} catches · ${POSN[T.P[x[0]][1]]}`,a:n0(x[12]),b:String(x[13])}));
  if(rb)L.push({n:'Lead back',m:`${rb[8]} carries`,a:n0(rb[9]),b:String(rb[10])});
  const all=Object.values(R).filter(z=>z.s===r.s&&z.reg);const rank=1+all.filter(z=>z.pf>r.pf).length;
  const PO={WC:'the Wild Card round',DIV:'the Divisional round',CON:'the conference title game',SB:'the Super Bowl'};const lastPo=r.po[r.po.length-1];
  const fin=!r.po.length?'They missed the playoffs.':lastPo.w&&lastPo.t==='SB'?'They won the Super Bowl.':`Their season ended in ${PO[lastPo.t]||'the playoffs'}.`;
  const qcol=qb?(T.P[qb[0]][2]||'').split(';')[0].trim():'';const rec=`${r.w}–${r.l}${r.tie?`–${r.tie}`:''}`;
  return {key,title:`Name the team: ${r.s} ${nk(r.t)}`,html:[],game:{type:'teamyear',team:fr(r.t),nick:nk(r.t),year:r.s},checks:[C(!posted(key),'not posted yet'),C(L.length>=3,`${L.length} offense rows`),C(r.reg>=16,'full season')],
    series:{id:'nameteam',footL:'Comment your guess before the answer',cover:{lead:'One season. No names.',big:rec,h:'Name the team.',extra:`<div style="display:flex;gap:20px;margin-top:40px">${[[n0(r.pf),'points scored'],[n0(r.pa),'points allowed']].map(([v,l])=>`<div style="flex:1;padding:30px;border-radius:36px;background:#1C1C1F"><div style="font-family:G;font-weight:700;font-size:72px;line-height:1">${v}</div><div class="mut" style="font-size:28px;font-weight:700;margin-top:12px">${l}</div></div>`).join('')}</div>`},
      slides:[{type:'list',h:'The offense',sub:'Regular season',colA:'YARDS',colB:'TD',rows:L},
        {type:'steps',h:'Still stuck? Clues.',items:[[`Points scored: #${rank} in the NFL that year`,''],[fin,''],qcol?[`Their QB played college ball at ${qcol}`,'']:[`It was after ${MIN}`,'']]},
        {type:'text',h:'It was…',html:ans(`${r.s} ${nk(r.t)}`,`${rec}. ${n0(r.pf)} points scored.<br><br><span class="mut">Which season should we do next? Comment a team and year.</span>`)}]},
    caption:`Name the team 🏈\n\nOne season, no names: ${rec}, ${n0(r.pf)} points scored. Comment your guess before you swipe to the answer.\n\nStats: nflverse, regular season.\n\n${TAGS}`};}

// ---------- Truth or trash (Fri): previews the topic Monday's "We tested it" posts next ----------
const TAKES={wind:'Wind and cold barely matter for fantasy.',revenge:'Always start a player in his revenge game.',restweek:'Players come off the bye fresh and score more.',history:'If he torched a team before, he’ll do it again.',
  latescratch:'Checking inactives before kickoff is overkill.',handcuffs:'Every RB1 needs his handcuff on your bench.',futurepicks:'A future 1st is worth the same as next year’s 1st.',draftclass:'Some rookie classes are just loaded.',
  coordinators:'A new coordinator changes everything for fantasy.',contracts:'Old vets on expiring deals lose dynasty value.',tradehabits:'Every manager in your league is equally open to trades.',rookiewall:'Rookies hit a wall in December.'};
const TBANK=['Kickers should be removed from fantasy.','You should never draft a QB before round 5.','Zero RB is the best draft strategy.','Handcuffs are a waste of a roster spot.','Best ball is better than managed leagues.','Your first-round pick decides your season.','Defenses win fantasy championships.','PPR ruined fantasy football.'];
function truth(posted,TAGS){const RS=require('./research.js'),AK=require('./asks.js').T.filter(x=>!x.html);
  const next=AK.find(t=>!posted('ask-'+t.id))||RS.T.find(t=>!posted('research-'+t.id));let take=next&&TAKES[next.id],link=!!take,key=next?`truth-${next.id}`:null;
  if(!take||posted(key)){link=false;const i=TBANK.findIndex((t,j)=>!posted(`truth-bank-${j}`));if(i<0)return null;take=TBANK[i];key=`truth-bank-${i}`;}
  return {key,title:`Truth or trash: ${take}`,html:[],game:{type:'vote',take,topic:link?next.id:null},checks:[C(!posted(key),'not posted yet')],
    series:{id:'truth',footL:'Comment 🔥 truth or 🗑️ trash',cover:{lead:'This week’s take',h:`“${esc(take)}”`,hs:take.length>48?88:100,sub:'Truth or trash? Comment 🔥 for truth, 🗑️ for trash.'},
      slides:[{type:'steps',h:'How it works',items:[['Vote in the comments','🔥 truth or 🗑️ trash.'],[link?'Monday: the data verdict':'We test the best takes','We run it against years of real results.'],['Got a take?','Comment it. The best ones end up here.']]}]},
    caption:`Truth or trash? 🔥🗑️\n\n“${take}”\n\nComment 🔥 for truth or 🗑️ for trash.${link?' Monday we post what the data says.':''}\n\nGot a take you want tested? Comment it.\n\n${TAGS}`};}

// ---------- Fan slot formats ----------
const WYR=[['Guaranteed 15 points every week','A coin flip: 5 or 30'],['The 1.01 every year','The best waiver wire every year'],['Win your league with the worst team on paper','Lose the final with the highest score ever'],['A WR1 for 10 years','An RB1 for 4 years'],['Your league’s commissioner forever','Never set a lineup again (it autopilots)'],['Win the title but finish last in points','Win the points title but miss the playoffs'],['Draft first every year','Get every trade you want accepted'],['Lose by 0.01','Lose by 50'],['A QB who throws 40 TDs','An RB who scores 25 TDs'],['Two guaranteed playoff spots','One guaranteed title in the next 5 years'],['Never lose a starter to injury','Never lose a game on Monday night'],['Your league chat goes silent forever','Your league chat never stops'],['Start your opponent’s worst player every week','Lose your best player for the playoffs'],['Know every injury 24 hours early','Know every breakout 1 season early'],['A dynasty team that wins in 3 years','A redraft title this year']];
const PAIN=[['Draft day',[['Your pick gets sniped one spot ahead','Every time.'],['Autodraft took a kicker in round 8',''],['Your first-rounder tears his ACL in August',''],['You drafted a player who already retired',''],['The commish forgot to set the draft order',''],['Your internet dies on the clock','']]],
  ['Waivers',[['You lost the bid by $1',''],['You dropped him the week he broke out',''],['Waivers ran before you woke up',''],['You picked up the wrong brother',''],['The guy you added got hurt that Sunday',''],['You forgot to set a bid at all','']]],
  ['Playoff week',[['Your stud sits for rest in Week 17',''],['Snow game, your QB throws for 90 yards',''],['You lose on a Monday night kneel-down',''],['Your bench outscores your lineup',''],['A 50-yard TD called back',''],['Your kicker gets hurt in warmups','']]],
  ['Trades',[['You accepted, then he went off for 40',''],['League vetoed your fair trade',''],['You traded away a breakout for a bust',''],['The trade processed after the deadline',''],['You offered 3-for-1 and got laughed at',''],['You traded with the guy who beat you in the final','']]]];
const RUSH=['QB','RB','WR','TE','all-time fantasy seasons','your league'];
const CONF=[['Worst trade','What did you give up, and for what?'],['Worst draft pick','The pick you still think about.'],['Worst drop','The guy you cut right before he went off.'],['Most painful start/sit','The bench score that still hurts.'],['Luckiest win','The win you didn’t deserve.'],['Pettiest league move','We won’t tell anyone.'],['Biggest bench blunder','The points you left on the bench.'],['Worst waiver bid','How much did you blow, and on who?']];
const SENT=['You know you’re losing your league when…','The worst fantasy advice I ever took was…','My league’s last-place punishment is…','I knew my season was over when…','The player I’ll never draft again is…','My commissioner’s worst rule is…','The trade I’d undo is…','My fantasy team name this year is…'];
const UNPOP=['Your most unpopular fantasy opinion','Your hottest fantasy take','The fantasy rule you’d change','The most overrated player this season','The most underrated player this season','The strategy everyone should stop using'];
const TELL=[['You know a backup TE’s injury status in a city you’ve never visited',''],['You’ve cheered for a garbage-time touchdown in a blowout',''],['You checked a snap count at a family dinner',''],['You refresh a game you can’t even watch',''],['You know your kicker’s home stadium weather',''],['You’ve rooted against your favorite team’s defense',''],['You set an alarm for Sunday inactives',''],['You’ve lost a week by less than a point and still think about it',''],['You know what “handcuff” means and it isn’t about police',''],['You’re reading this instead of working','']];
function textPost(id,key,title,cover,slides,cap,TAGS,foot){return {key,title,html:[],checks:[C(true,'prompt from the bank')],series:{id,footL:foot,cover,slides},caption:`${cap}\n\n${TAGS}`};}
const FAN={
 wyr:(posted,TAGS)=>{const i=WYR.findIndex((x,j)=>!posted(`wyr-${j}`));if(i<0)return null;const [a,b]=WYR[i];
   const _w=textPost('wyr',`wyr-${i}`,`Would you rather: ${a} / ${b}`,{lead:'Pick one. No “both”.',h:'Would you rather…',extra:`<div style="display:flex;flex-direction:column;gap:22px;margin-top:44px"><div style="padding:36px;border-radius:36px;background:#E85A0C;color:#fff"><div style="font-family:G;font-weight:700;font-size:54px;line-height:1.1">A · ${esc(a)}</div></div><div style="padding:36px;border-radius:36px;border:3px solid rgba(0,0,0,.14)"><div style="font-family:G;font-weight:700;font-size:54px;line-height:1.1">B · ${esc(b)}</div></div></div>`},
     [{type:'text',h:'Your turn',html:`Comment A or B, and why.<br><br><span class="mut">Bonus: tell us your record this season. Does it change your answer?</span>`}],`Would you rather? 🤔\n\nA: ${a}\nB: ${b}\n\nComment A or B.`,TAGS,'Comment A or B');_w.game={type:'pick',opts:['A','B'],ans:null,a,b};return _w;},
 pain:(posted,TAGS)=>{const i=PAIN.findIndex((x,j)=>!posted(`pain-${j}`));if(i<0)return null;const [t,items]=PAIN[i];
   const _p=textPost('pain',`pain-${i}`,`Rank the pain: ${t}`,{lead:`${t} edition`,h:'Rank the pain.',hs:140,sub:'Six ways it goes wrong. Worst first.<br><br><b>Comment your order: 3-1-6-2-5-4</b>'},
     [{type:'steps',h:`${t}: the options`,items},{type:'text',h:'Your turn',html:`Comment your order, worst first.<br><br><span class="mut">We’ll share your verdict in our story.</span>`}],`Rank the pain: ${t.toLowerCase()} edition 😩\n\nSix ways it goes wrong. Comment your order, worst first.`,TAGS,'Comment your order, worst first');_p.game={type:'order',n:items.length,items:items.map(x=>x[0])};return _p;},
 rushmore:(posted,TAGS)=>{const pool=[...Object.keys(NICK).filter(t=>t!=='JAC').map(t=>['team',t]),...RUSH.map(x=>['x',x])];const it=pool.find(([k,v])=>!posted(`rushmore-${v}`));if(!it)return null;const [k,v]=it;
   const what=k==='team'?`${nk(v)} fantasy`:v==='your league'?'your league’s':`fantasy ${v}`;const slots=k==='team'||!['your league'].includes(v)?['','','','']:['The champ','The trade king','The waiver genius','The one who never wins'];
   return textPost('rushmore',`rushmore-${v}`,`Mount Rushmore: ${what}`,{lead:'Mount Rushmore',h:`${cap(what)}.<br>Four names.`,hs:120,extra:`<div style="display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:44px">${slots.map((x,i)=>`<div style="height:120px;padding:24px;border-radius:30px;border:3px dashed rgba(0,0,0,.2);font-size:32px;font-weight:700;display:flex;align-items:center;justify-content:center;text-align:center">${x||i+1}</div>`).join('')}</div>`},
     [{type:'text',h:'Fill it in',html:k==='team'?`Comment the four ${nk(v)} who belong on the fantasy Mount Rushmore.<br><br><span class="mut">Fantasy production only. Rings don’t count.</span>`:v==='your league'?`Tag the four people who belong on your league’s Rushmore.<br><br><span class="mut">Bonus points for tagging the one who never wins.</span>`:`Comment your four.<br><br><span class="mut">Fantasy production only.</span>`}],
     `Mount Rushmore: ${what} 🗿\n\nFour names. Comment yours.`,TAGS,'Comment your four');},
 confess:(posted,TAGS)=>{const i=CONF.findIndex((x,j)=>!posted(`confess-${j}`));if(i<0)return null;const [t,d]=CONF[i];
   return textPost('confess',`confess-${i}`,`Confession booth: ${t}`,{lead:'Confession booth',h:`${t}.`,hs:140,sub:`${d} Be honest.`},
     [{type:'text',h:'Hall of Shame',html:`Confess in the comments.<br><br><span class="mut">The most painful ones get featured in our story.</span>`}],`Confession booth: ${t.toLowerCase()} 🙈\n\n${d} Confess in the comments.`,TAGS,'Confess in the comments');},
 sentence:(posted,TAGS)=>{const i=SENT.findIndex((x,j)=>!posted(`sentence-${j}`));if(i<0)return null;
   return textPost('sentence',`sentence-${i}`,`Finish the sentence: ${SENT[i]}`,{lead:'Finish the sentence',h:esc(SENT[i]),hs:104},[{type:'text',h:'Your turn',html:`Finish it in the comments.<br><br><span class="mut">The best answers make our story.</span>`}],`Finish the sentence ✍️\n\n${SENT[i]}`,TAGS,'Finish it in the comments');},
 unpopular:(posted,TAGS)=>{const i=UNPOP.findIndex((x,j)=>!posted(`unpopular-${j}`));if(i<0)return null;
   return textPost('unpopular',`unpopular-${i}`,`Unpopular opinions: ${UNPOP[i]}`,{lead:'Unpopular opinions',h:`${esc(UNPOP[i])}.<br>Go.`,hs:110,sub:'The best ones become a Truth or trash post, and the data decides.'},[{type:'text',h:'Your turn',html:`Drop it in the comments.<br><br><span class="mut">If it’s testable, we’ll test it.</span>`}],`Unpopular opinions 🌶️\n\n${UNPOP[i]}. Drop it in the comments. The best ones become a Truth or trash post.`,TAGS,'Drop it in the comments');},
 tellme:(posted,TAGS)=>{if(posted('tellme-0'))return null;return textPost('tellme','tellme-0','Tell me you play fantasy without telling me',{h:'Tell me you play fantasy without telling me.',hs:108,sub:'Ten signs. How many are you?'},
   [{type:'steps',h:'1 to 5',items:TELL.slice(0,5)},{type:'steps',h:'6 to 10',items:TELL.slice(5)},{type:'text',h:'Your score?',html:`Comment how many out of 10.<br><br><span class="mut">Tag the friend who’s a 10.</span>`}],'Tell me you play fantasy without telling me 😅\n\nTen signs. Comment your score out of 10, and tag the friend who’s a 10.',TAGS,'Send this to your league chat');},
 twotruths:(posted,TAGS)=>{const T=TM();const C3=[];for(const [p,ys] of Object.entries(T.S)){const pl=T.P[p];const yy=Object.keys(ys).map(Number);if(pl[3]<MIN||yy.length<5||!POSN[pl[1]])continue;const pts=yy.reduce((s,y)=>s+ys[y].a[2],0);C3.push({p:+p,pts,yy});}
   C3.sort((a,b)=>b.pts-a.pts);const x=C3.slice(0,120).sort((a,b)=>seed(a.p)-seed(b.p)).find(z=>!posted(`twotruths-${z.p}`));if(!x)return null;const pl=T.P[x.p],ys=T.S[x.p],pos=pl[1];
   const i=pos==='QB'?5:pos==='RB'?9:12,lab=pos==='QB'?'passing yards':pos==='RB'?'rushing yards':'receiving yards';const bestY=x.yy.reduce((b,y)=>ys[y].a[i]>ys[b].a[i]?y:b,x.yy[0]);
   const tds=x.yy.reduce((s,y)=>s+ys[y].a[pos==='QB'?6:pos==='RB'?10:13],0);const col=(pl[2]||'').split(';')[0].trim();
   const facts=[[`His best season: ${n0(ys[bestY].a[i])} ${lab} (${bestY})`,true],[`He has ${tds} career ${pos==='QB'?'TD passes':pos==='RB'?'rushing TDs':'receiving TDs'} since entering the league`,true],[`He was a rookie in ${pl[3]}`,true],col?[`He played college ball at ${col}`,true]:null].filter(Boolean);
   const lieI=seed(x.p)%facts.length;const lie=facts[lieI];let bad;
   if(/best season/.test(lie[0]))bad=`His best season: ${n0(Math.round(ys[bestY].a[i]*1.28/10)*10)} ${lab} (${bestY})`;else if(/career/.test(lie[0]))bad=lie[0].replace(String(tds),String(Math.round(tds*1.45)+3));else if(/rookie/.test(lie[0]))bad=`He was a rookie in ${pl[3]-2}`;else{const o=T.P.find(q=>q&&q[1]===pos&&q[2]&&q[2].split(';')[0].trim()!==col&&q[3]>=MIN);bad=`He played college ball at ${o[2].split(';')[0].trim()}`;}
   const three=facts.slice(0,3);if(lieI>=3)three[2]=facts[lieI];const lieIdx=three.indexOf(lie);three[lieIdx]=[bad,false];
   const key=`twotruths-${x.p}`;return {key,title:`Two truths and a lie: ${pl[0]}`,html:[],game:{type:'pick',opts:['1','2','3'],ans:String(lieIdx+1)},checks:[C(!posted(key),'not posted yet'),C(three.filter(z=>!z[1]).length===1,'exactly one lie')],
     series:{id:'twotruths',footL:'Comment 1, 2 or 3',cover:{lead:`${cap(POSN[pos])} · ${pl[0]}`,h:'Two truths.<br>One lie.',hs:140,sub:'Which one is fake? Comment 1, 2 or 3.'},
       slides:[{type:'steps',h:'Which one is the lie?',items:three.map(z=>[z[0],''])},{type:'text',h:`Number ${lieIdx+1} was the lie`,html:`<b>The truth:</b> ${esc(lie[0])}.<br><br><span class="mut">Did you get it? Stats: nflverse, regular season.</span>`}]},
     caption:`Two truths and a lie 🕵️\n\n${pl[0]}: two of these are true, one is fake. Comment 1, 2 or 3 before you swipe.\n\nStats: nflverse, regular season.\n\n${TAGS}`};},
 whohad:(posted,TAGS)=>{const T=TM();const Q=[];for(const [p,ys] of Object.entries(T.S)){const pl=T.P[p];const yy=Object.keys(ys).map(Number);if(pl[3]<MIN||yy.length<4||!POSN[pl[1]])continue;const i=pl[1]==='QB'?5:pl[1]==='RB'?9:12;Q.push({p:+p,pos:pl[1],v:yy.reduce((s,y)=>s+ys[y].a[i],0),n:yy.length});}
   for(const pos of ['WR','RB','QB','TE']){const L=Q.filter(z=>z.pos===pos).sort((a,b)=>b.v-a.v).slice(0,60);for(let i=0;i+1<L.length;i++){const a=L[i],b=L[i+1];const key=`whohad-${a.p}-${b.p}`;if(posted(key)||a.v-b.v<40||(a.v-b.v)/a.v>.06)continue;
     const [A,B]=seed(key)%2?[a,b]:[b,a];const lab=pos==='QB'?'passing yards':pos==='RB'?'rushing yards':'receiving yards';
     return {key,title:`Who had more: ${nm(T,a.p)} or ${nm(T,b.p)}`,html:[],game:{type:'pick',opts:['A','B'],ans:a===A?'A':'B'},checks:[C(!posted(key),'not posted yet'),C(a.v>b.v,'answer is the larger total')],
       series:{id:'whohad',footL:'Career, regular season, since each player’s rookie year',cover:{lead:`Career ${lab}`,h:'Who had more?',hs:140,extra:`<div style="display:flex;flex-direction:column;gap:22px;margin-top:44px">${[A,B].map((z,j)=>`<div style="padding:36px;border-radius:36px;background:#1C1C1F"><div style="font-family:G;font-weight:700;font-size:58px">${'AB'[j]} · ${esc(nm(T,z.p))}</div><div class="mut" style="font-size:32px;margin-top:8px">${z.n} seasons</div></div>`).join('')}</div>`},
         slides:[{type:'text',h:'Comment A or B',html:`Gut call, no googling.<br><br><span class="mut">Answer on the next slide.</span>`},{type:'text',h:`${a===A?'A':'B'}: ${esc(nm(T,a.p))}`,html:`${esc(nm(T,a.p))}: ${n0(a.v)} career ${lab}.<br>${esc(nm(T,b.p))}: ${n0(b.v)}.<br><br><span class="mut">Separated by ${n0(a.v-b.v)} yards.</span>`}]},
       caption:`Who had more? 🤔\n\nCareer ${lab} through ${T.last}: ${nm(T,A.p)} or ${nm(T,B.p)}? Comment A or B before you swipe.\n\nStats: nflverse, regular season.\n\n${TAGS}`};}}return null;},
 nameyear:(posted,TAGS)=>{const T=TM();const yrs=[];for(let y=MIN;y<=T.last;y++)if(!posted(`nameyear-${y}`))yrs.push(y);if(!yrs.length)return null;const y=yrs[seed('ny'+yrs.length)%yrs.length];
   const L=[];for(const [p,ys] of Object.entries(T.S))if(ys[y]&&POSN[T.P[p][1]])L.push({p:+p,v:ys[y].a[2]/10});L.sort((a,b)=>b.v-a.v);const top=L.slice(0,5);const key=`nameyear-${y}`;
   const champ=Object.values(H2H()).flat().find(g=>g.s===y&&g.t==='SB');const sbw=champ?nk(champ.as>champ.hs?champ.a:champ.h):'';
   return {key,title:`Name the year: ${y}`,html:[],game:{type:'year',year:y},checks:[C(!posted(key),'not posted yet'),C(top.length===5,'five rows')],
     series:{id:'nameyear',footL:'PPR points, regular season',cover:{lead:'The top 5 fantasy scorers of one season',h:'Name the year.',hs:140,sub:'Comment the year before the answer.'},
       slides:[{type:'list',h:'The top five',sub:'PPR points, regular season',colA:'PTS',rows:top.map(z=>({n:nm(T,z.p),m:`${T.P[z.p][1]} · ${teamOf(T,z.p,y)}`,a:z.v.toFixed(1)}))},
         {type:'steps',h:'Clues',items:[[sbw?`The ${sbw} won the Super Bowl that season`:'It was after 2005',''],[`The #1 scorer was in his ${ordinal(Object.keys(T.S[top[0].p]).filter(q=>+q<=y).length)} season`,'']]},
         {type:'text',h:'It was…',html:ans(String(y),'<span class="mut">How close were you?</span>')}]},
     caption:`Name the year 📅\n\nThe top five fantasy scorers of one season. Comment the year before you swipe.\n\nStats: nflverse, PPR, regular season.\n\n${TAGS}`};},
 bestfive:(posted,TAGS)=>{const T=TM();const teams=Object.keys(NICK).filter(t=>t!=='JAC'&&!posted(`bestfive-${t}`));if(!teams.length)return null;const t=teams[seed('bf'+teams.length)%teams.length];
   const best={};for(const [k,rows] of Object.entries(T.T)){const [tt,y]=k.split('|');if(fr(tt)!==t||+y<MIN)continue;for(const r of rows){const pos=T.P[r[0]][1];if(!POSN[pos])continue;(best[pos]=best[pos]||[]).push({p:r[0],y:+y,v:r[2]/10});}}
   const pick=(pos,n)=>{const out=[];for(const z of (best[pos]||[]).sort((a,b)=>b.v-a.v)){if(out.some(o=>o.p===z.p))continue;out.push(z);if(out.length===n)break;}return out;};
   const lu=[...pick('QB',1).map(z=>['QB',z]),...pick('RB',1).map(z=>['RB',z]),...pick('WR',2).map(z=>['WR',z]),...pick('TE',1).map(z=>['TE',z])];if(lu.length<5)return null;const key=`bestfive-${t}`;
   return {key,title:`Best five ever: ${nk(t)}`,html:[],checks:[C(!posted(key),'not posted yet'),C(lu.length===5,'full lineup')],
     series:{id:'bestfive',footL:`${nk(t)} seasons since ${MIN}, PPR`,cover:{lead:`${nk(t)} · since ${MIN}`,h:'Build the best<br>fantasy five.',hs:120,sub:'QB, RB, two WRs, TE. One season each, one player once. Comment your five, then swipe.'},
       slides:[{type:'text',h:'Your turn',html:`Comment your five before you swipe.<br><br><span class="mut">Best single seasons in PPR points.</span>`},{type:'list',h:'The best possible five',sub:'Best single seasons, PPR',colA:'PTS',rows:lu.map(([pos,z])=>({n:`${nm(T,z.p)} · ${z.y}`,m:pos,a:z.v.toFixed(1)}))}]},
     caption:`Best five ever: ${nk(t)} edition 🏈\n\nBuild the best fantasy five from ${nk(t)} seasons since ${MIN}: QB, RB, two WRs, TE. Comment yours, then swipe for the answer.\n\nStats: nflverse, PPR.\n\n${TAGS}`};},
 budget:(posted,TAGS)=>{const T=TM();const yrs=[];for(let y=MIN+4;y<=T.last;y++)if(!posted(`budget-${y}`))yrs.push(y);if(!yrs.length)return null;const y=yrs[seed('bg'+yrs.length)%yrs.length];
   const menu={};for(const pos of ['QB','RB','WR','TE']){const L=[];for(const [p,ys] of Object.entries(T.S))if(ys[y]&&T.P[p][1]===pos)L.push({p:+p,v:ys[y].a[2]/10,pos});L.sort((a,b)=>b.v-a.v);menu[pos]=[[L[0],5],[L[9],3],[L[19],1]].filter(z=>z[0]);}
   let best=null;const Q=menu.QB,R=menu.RB,W=menu.WR,E=menu.TE;for(const q of Q)for(const r of R)for(const w of W)for(const e of E)for(const f of [...R,...W]){if(f===r||f===w)continue;const c=q[1]+r[1]+w[1]+e[1]+f[1];if(c>10)continue;const v=q[0].v+r[0].v+w[0].v+e[0].v+f[0].v;if(!best||v>best.v)best={v,c,l:[q,r,w,e,f]};}
   const key=`budget-${y}`;const row=([z,pr])=>({n:nm(T,z.p),m:`${z.pos} · ${teamOf(T,z.p,y)}`,a:`$${pr}`,b:z.pos});
   return {key,title:`$10 lineup: ${y}`,html:[],checks:[C(!posted(key),'not posted yet'),C(best&&best.c<=10,'best lineup within budget')],
     series:{id:'budget',footL:`${y} season, PPR, full season`,cover:{lead:`5 spots. $10. ${y} season.`,big:'$10',h:'Build the best lineup.',sub:'QB, RB, WR, TE and a flex (RB or WR). Comment your five, then swipe for the answer.'},
       slides:[{type:'list',h:'The menu',sub:'Prices in dollars',colA:'PRICE',colB:'POS',rows:[...Q,...R].map(row)},{type:'list',h:'The menu, part 2',sub:'Prices in dollars',colA:'PRICE',colB:'POS',rows:[...W,...E].map(row)},
         {type:'list',h:`The best five: ${best.v.toFixed(1)} points`,sub:`Costs $${best.c}${best.c<10?`: $${10-best.c} left over`:''}`,colA:'PTS',rows:best.l.map(([z,pr])=>({n:nm(T,z.p),m:`${z.pos} · $${pr}`,a:z.v.toFixed(1)}))}]},
     caption:`$10 lineup 💸\n\n${y} season: QB, RB, WR, TE and a flex for $10. Comment your five, then swipe for the best possible lineup.\n\nStats: nflverse, PPR, full season.\n\n${TAGS}`};},
 draftback:async(posted,TAGS)=>{const T=TM();let txt;const lp='/tmp/hm_dl/players.csv';try{txt=fs.readFileSync(lp,'utf8');}catch(e){const r=await fetch('https://github.com/nflverse/nflverse-data/releases/download/players/players.csv');txt=await r.text();}
   const csvRow=l=>{const o=[];let cur='',q=false;for(let i=0;i<l.length;i++){const ch=l[i];if(q){if(ch==='"'){if(l[i+1]==='"'){cur+='"';i++;}else q=false;}else cur+=ch;}else if(ch==='"')q=true;else if(ch===','){o.push(cur);cur='';}else cur+=ch;}o.push(cur);return o;};const lines=txt.split('\n');const hd=csvRow(lines[0]);const I=k=>hd.indexOf(k);const ix={n:I('display_name'),pos:I('position'),y:I('draft_year'),rd:I('draft_round'),pk:I('draft_pick'),t:I('draft_team')};
   const D=[];for(const l of lines.slice(1)){const c=csvRow(l);if(c.length<hd.length-2)continue;if(c[ix.rd]!=='1'||!POSN[c[ix.pos]])continue;D.push({n:c[ix.n],pos:c[ix.pos],y:+c[ix.y],pk:+c[ix.pk],t:c[ix.t]});}
   const ys=[];for(let y=2010;y<=T.last-4;y++)if(!posted(`draftback-${y}`))ys.push(y);if(!ys.length)return null;const y=ys[seed('db'+ys.length)%ys.length];
   const cls=D.filter(d=>d.y===y).sort((a,b)=>a.pk-b.pk).slice(0,12);if(cls.length<6)return null;
   const byName={};for(const [p,s] of Object.entries(T.S)){const pl=T.P[p];if(pl[3]===y)byName[pl[0]]=Object.values(s).reduce((a,o)=>a+o.a[2]/10,0);}
   const res=cls.map(d=>({...d,v:byName[d.n]})).filter(d=>d.v!=null);if(res.length<cls.length)return null;const key=`draftback-${y}`;
   return {key,title:`Draft it back: ${y}`,html:[],checks:[C(!posted(key),'not posted yet'),C(res.length>=6,`${res.length} players`)],
     series:{id:'draftback',footL:`${y} NFL Draft, round 1`,cover:{lead:`The ${y} draft. Round 1.`,big:'1.01',h:'Who goes first now?',sub:`All ${res.length} first-round fantasy players. Redraft it with what you know now.`},
       slides:[...(res.length>9?[res.slice(0,Math.ceil(res.length/2)),res.slice(Math.ceil(res.length/2))]:[res]).map((c,i,A)=>({type:'list',h:i?'Where they went, continued':'Where they went',sub:'Real NFL draft order',colA:'PICK',rows:c.map(d=>({n:d.n,m:`${d.pos} · ${nk(d.t)}`,a:String(d.pk)}))})),
         {type:'text',h:'Your turn',html:`Comment your top 3, in order.<br><br><span class="mut">Swipe for the real answer: career fantasy points.</span>`},
         ...(()=>{const R=[...res].sort((a,b)=>b.v-a.v);const C2=R.length>9?[R.slice(0,Math.ceil(R.length/2)),R.slice(Math.ceil(R.length/2))]:[R];return C2.map((c,i)=>({type:'list',h:i?'The rest':`Fantasy points since ${y}`,sub:'PPR, regular season',colA:'POINTS',colB:'PICK',rows:c.map(d=>({n:d.n,m:d.pos,a:n0(d.v),b:String(d.pk)}))}));})()]},
     caption:`Draft it back 🔁\n\nThe ${y} draft's first-round fantasy players, in real draft order. Who goes 1.01 now? Comment your top 3, then swipe for career fantasy points.\n\nStats: nflverse, PPR, regular season.\n\n${TAGS}`};}};
const FMT=['wyr','whohad','pain','nameyear','rushmore','twotruths','confess','bestfive','sentence','budget','unpopular','draftback','tellme'];
async function fan(posted,TAGS){const n=posted.keys?posted.keys().filter(k=>FMT.some(f=>k.startsWith(f+'-'))).length:0;for(let k=0;k<FMT.length;k++){const f=FMT[(n+k)%FMT.length];const P=await FAN[f](posted,TAGS);if(P){P.series.fmt=f;return P;}}return null;}
module.exports={onestat,blind,five,nameteam,truth,fan,FAN,FMT};
