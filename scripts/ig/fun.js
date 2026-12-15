// Fun series (owner 2026-12-14: engaging football posts that don't need Hashmark's models). Each returns a series post (reel).
//   guess  (Thu): Guess the career - a retired player's seasons from data/tm.json (nflverse 1999-2025), clues, answer last.
//   weird  (Sat): Weird but true - oddities from data/weird.json (scripts/build_weird.py, play-by-play 1999+).
//   league (4th Monday): The league - relatable manager types; text only, themes below. No repeats (keys in state).
const fs=require('fs'),path=require('path');const ROOT=path.join(__dirname,'..','..');
const rd=n=>JSON.parse(fs.readFileSync(path.join(ROOT,'data',n),'utf8'));
const n0=x=>Math.round(x).toLocaleString('en-US');
const C=(ok,msg)=>({ok:!!ok,msg});
const NICK={ARI:'Cardinals',ATL:'Falcons',BAL:'Ravens',BUF:'Bills',CAR:'Panthers',CHI:'Bears',CIN:'Bengals',CLE:'Browns',DAL:'Cowboys',DEN:'Broncos',DET:'Lions',GB:'Packers',HOU:'Texans',IND:'Colts',JAX:'Jaguars',JAC:'Jaguars',KC:'Chiefs',LA:'Rams',LAR:'Rams',STL:'Rams',LAC:'Chargers',SD:'Chargers',LV:'Raiders',OAK:'Raiders',MIA:'Dolphins',MIN:'Vikings',NE:'Patriots',NO:'Saints',NYG:'Giants',NYJ:'Jets',PHI:'Eagles',PIT:'Steelers',SF:'49ers',SEA:'Seahawks',TB:'Buccaneers',TEN:'Titans',WAS:'Washington'};
const POSN={QB:'quarterback',RB:'running back',WR:'receiver',TE:'tight end'};
function guess(posted,TAGS,wkNo){const d=rd('tm.json'),P=d.P,last=d.last;const S={},tm={};
  for(const [k,v] of Object.entries(d.T)){const [t,y]=k.split('|');for(const r of v){const a=((S[r[0]]=S[r[0]]||{})[y]=S[r[0]][y]||Array(15).fill(0));for(let i=1;i<15;i++)a[i]+=r[i];(tm[r[0]]=tm[r[0]]||[]).push([+y,t]);}}
  const L=[];for(const [p,ss] of Object.entries(S)){const ys=Object.keys(ss).map(Number).sort((a,b)=>a-b),pl=P[p];
    if(!pl||!POSN[pl[1]]||pl[3]<1999||ys[ys.length-1]>last-1||ys.length<6)continue;L.push({p:+p,pl,ys,ss,pts:ys.reduce((s,y)=>s+ss[y][2],0)});}
  L.sort((a,b)=>b.pts-a.pts);const ORD=['WR','RB','QB','TE'];let x=null;
  for(let i=0;i<4&&!x;i++){const pos=ORD[(wkNo+i)%4];x=L.filter(z=>z.pl[1]===pos).slice(0,40).find(z=>!posted('guess-'+z.p));}
  if(!x)return null;const pos=x.pl[1],ys=x.ys,ss=x.ss,tot=i=>ys.reduce((s,y)=>s+ss[y][i],0);
  const teams=[];for(const [y,t] of (tm[x.p]||[]).sort((a,b)=>a[0]-b[0])){const n=NICK[t]||t;if(!teams.includes(n))teams.push(n);}
  const row=(y,i)=>{const a=ss[y],g=`${a[1]} game${a[1]===1?'':'s'}`;
    return pos==='QB'?{n:`Year ${i+1}`,m:`${n0(a[3])} of ${n0(a[4])} · ${a[7]} INT · ${g}`,a:n0(a[5]),b:String(a[6])}
      :pos==='RB'?{n:`Year ${i+1}`,m:`${n0(a[8])} carries · ${a[11]} catches · ${g}`,a:n0(a[9]),b:String(a[10]+a[13])}
      :{n:`Year ${i+1}`,m:`${a[11]} catches · ${g}`,a:n0(a[12]),b:String(a[13])};};
  const rows=ys.map(row),per=6,chunks=[];for(let i=0;i<rows.length;i+=per)chunks.push(rows.slice(i,i+per));if(chunks.length>4)return null;
  const colA=pos==='QB'?'PASS YDS':pos==='RB'?'RUSH YDS':'YARDS',colB=pos==='QB'?'TD':'TD';
  const tiles=pos==='QB'?[[n0(tot(5)),'passing yards'],[n0(tot(6)),'TD passes'],[n0(tot(7)),'interceptions']]:pos==='RB'?[[n0(tot(9)),'rushing yards'],[n0(tot(10)+tot(13)),'touchdowns'],[n0(tot(11)),'catches']]:[[n0(tot(11)),'catches'],[n0(tot(12)),'yards'],[n0(tot(13)),'touchdowns']];
  const nm=x.pl[0],col=(x.pl[2]||'').split(';')[0].trim(),first=ys[0],lastY=ys[ys.length-1];
  const slides=chunks.map((c,i)=>({type:'list',h:`Seasons ${i*per+1} to ${i*per+c.length}`,sub:i===0?'Too early? Keep going.':i===chunks.length-1?'Last call. Comment your guess.':'Got him yet?',colA,colB,rows:c}));
  const clues=[[`Rookie season: ${first}`,''],col?[`College: ${col}`,'']:null,[`Played for ${teams.length===1?'one team':`${teams.length} teams`}`,teams.length===1?'His whole career.':'']].filter(Boolean);
  slides.push({type:'steps',h:'Still stuck? Clues.',items:clues});
  slides.push({type:'text',h:'It was…',html:`<div style="font-family:G;font-weight:700;font-size:${nm.length>16?118:150}px;line-height:.95;letter-spacing:-5px;color:#FF7A2E">${nm.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</div><div style="margin-top:36px">${teams.join(', ')} · ${first} to ${lastY}<br><br><span class="mut">How many seasons did you need? Comment the year number.</span></div>`});
  const checks=[C(!posted('guess-'+x.p),'not posted yet'),C(rows.length===ys.length&&rows.length>=6,`${rows.length} seasons shown`),C(tiles.every(t=>/^[\d,]+$/.test(t[0])),'career totals are numbers'),
    C(rows.every(r=>/^[\d,]+$/.test(r.a)&&/^\d+$/.test(r.b)),'every season has numbers')];
  return {key:'guess-'+x.p,title:`Guess the career: ${nm}`,html:[],checks,game:{type:'name',ans:[nm]},
    series:{id:'guess',footL:'Comment your guess before the answer',cover:{lead:`${ys.length} seasons. ${teams.length===1?'1 team':`${teams.length} teams`}.`,h:`Name the<br>${POSN[pos]}.`,tiles,cta:'One season at a time. Comment the moment you know.'},slides},
    caption:`Guess the career 🏈\n\n${ys.length} seasons, one at a time. Comment your guess the moment you know, and how many seasons it took you. No googling.\n\nAnswer at the end.\n\nStats: nflverse, regular season. Official totals can differ by a few yards.\n\n${TAGS}`};}
function weird(posted,TAGS){const W=rd('weird.json');const t=(W.T||[]).find(z=>!posted('weird-'+z.id));if(!t)return null;
  const slides=[{type:'list',h:t.list,sub:'Regular season, since 1999',colA:t.colA,colB:t.colB,rows:t.rows}];
  slides.push({type:'text',h:'Your turn',html:`What’s the weirdest box score you remember?<br><br><span class="mut">Comment it. We’ll check the play-by-play and feature the best ones.</span>`});
  const checks=[C(!posted('weird-'+t.id),'not posted yet'),C(t.rows.length>=3,`${t.rows.length} rows`),C(t.rows.every(r=>/^[\d,]+$/.test(r.a)),'every row has a number')];
  return {key:'weird-'+t.id,title:`Weird but true: ${t.list}`,html:[],checks,
    series:{id:'weird',footL:'Box scores, 1999 to today',cover:{lead:t.lead,big:t.big,bigLab:t.bigLab,h:t.h,sub:t.sub},slides},
    caption:`Weird but true 🏈\n\n${t.list}, regular season since 1999.\n\nWhat’s the weirdest box score you remember? Comment it and we’ll check the play-by-play.\n\nSource: nflverse play-by-play.\n\n${TAGS}`};}
const LG=[
 {id:'managers',h:'Every league has one.',sub:'Which one is in yours? Which one are you?',types:[['The 2 a.m. trader','Sends 3-for-1 offers at 2:14 a.m. Gets mad when you sleep on it.'],['The ghost','Last lineup change: Week 4. Still 6–7 somehow.'],['The commish','Changes the playoff format in Week 11. “It’s for the league.”'],['The homer','Starts his team’s WR3 every week. Through every bye.'],['The FAAB maniac','Spent 87% of his budget on a backup RB in Week 2.'],['The veto squad','Calls every trade collusion. Every single one.'],['The lucky one','Last in points. First in the standings.'],['The spreadsheet guy','Has a model for everything. Still asks the chat who to start.']],tag:'the 2 a.m. trader'},
 {id:'draftday',h:'Every draft has one.',sub:'Draft day, ranked by chaos.',types:[['The magazine guy','Rankings printed in July. Two of his RBs retired.'],['The kicker in round 7','“Points are points.”'],['The autodraft','Never showed up. Somehow has the best team.'],['The homer','Took his team’s whole offense. In order.'],['The overthinker','Uses the full timer on every pick. Including round 15.'],['The reacher','“He’s going to break out, trust me.” Round 2.'],['The snack guy','Missed three picks getting wings.'],['The sniper','Takes the guy you wanted one pick before you. Every round.']],tag:'the autodraft'},
 {id:'groupchat',h:'Every group chat has one.',sub:'Your league chat, in eight people.',types:[['The screenshot guy','Posts your 0.4-point week before you wake up.'],['The silent lurker','Hasn’t said a word since August. Leading the league.'],['The trade pitcher','Every message is an offer.'],['The excuse machine','“If my kicker made that, I win.”'],['The stat sender','Sends a chart nobody asked for. (That’s us.)'],['The rules lawyer','Quotes the league constitution. Section 4b.'],['The meme lord','Responds to everything with a GIF.'],['The “who do I start” guy','Asks at 12:58 on Sunday.']],tag:'the screenshot guy'}];
function league(posted,TAGS){const t=LG.find(z=>!posted('league-'+z.id));if(!t)return null;
  return {key:'league-'+t.id,title:`The league: ${t.h}`,html:[],checks:[C(!posted('league-'+t.id),'not posted yet')],
    series:{id:'league',footL:'Tag your league',cover:{h:t.h,sub:t.sub,chips:[...t.types.slice(0,4).map(x=>x[0]),`+${t.types.length-4} more`]},
      slides:[{type:'steps',h:'Part 1',items:t.types.slice(0,4)},{type:'steps',h:'Part 2',items:t.types.slice(4,8)},{type:'text',h:'Tag them.',html:`Tag ${t.tag} in your league.<br><br><span class="mut">Missed one? Comment the type we forgot. Best ones make the next post.</span>`}]},
    caption:`${t.h} 😂\n\nTag ${t.tag} in your league. Missed one? Comment it.\n\n${TAGS}`};}
module.exports={guess,weird,league};
