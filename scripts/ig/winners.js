// Comment games (owner 2026-12-14): reads the comments on posts that carry a game (state.games, written by auto.sh when a
// post with post.game goes up) and picks winners. The owner writes every reply himself; this script only finds winners,
// tallies votes and tells him (GitHub issue, handle masked) so he can reply.
//   name / teamyear / year  first correct comment wins (guess the career, one stat, finish the five, name the team, name the year)
//   score                   closest final-score guess posted before kickoff (primetime spotlight), judged once the game is final
//   pick / vote / order     tallies only (A/B, 1-2-3, truth or trash, rank the pain): a coin flip has no real winner
// Usage: node scripts/ig/winners.js <state.json> <out dir>    (env IG_TOKEN, IG_USER_ID; IG_SEED json = register a post)
// Writes <out>/patch.json {games:{key:fields}, shout:[...]} (merged into the private state by the workflow) and
// <out>/issues.json [{title, body}] for the owner. Actions logs are public: this prints counts only, never handles or text.
const fs=require('fs'),path=require('path');
const [SF,OUT]=[process.argv[2]||'/tmp/ig-state.json',process.argv[3]||'/tmp/winners'];fs.mkdirSync(OUT,{recursive:true});
const STATE=(()=>{try{return JSON.parse(fs.readFileSync(SF,'utf8'));}catch(e){return {};}})();
const FB=()=>/^EA/.test((process.env.IG_TOKEN||'').trim());const API=()=>FB()?'https://graph.facebook.com/v23.0':'https://graph.instagram.com/v23.0';
async function call(url,params={}){const u=new URL(url.startsWith('http')?url:API()+url);for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);
  const r=await fetch(u,{headers:{authorization:'Bearer '+(process.env.IG_TOKEN||'').trim()}});const j=await r.json().catch(()=>({}));
  if(!r.ok||j.error)throw new Error(`GET ${u.pathname}: ${r.status} ${(j.error&&j.error.message)||''}`.slice(0,300));return j;}
async function comments(id){const out=[];let j=await call(`/${id}/comments`,{fields:'id,text,timestamp,username',limit:'50'});
  for(let i=0;i<20;i++){out.push(...(j.data||[]));const nx=j.paging&&j.paging.next;if(!nx)break;j=await call(nx);}return out;}

// ---------- matching ----------
const norm=s=>String(s||'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[’'`.]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const SUF=new Set(['jr','sr','ii','iii','iv','v']);
const STOP=new Set(['','i','its','is','was','has','had','be','to','gotta','that','thats','def','definitely','prob','probably','think','say','guess','my','mr','it','the','easy','obviously','clearly','got','its','gotta','im','sure','hello','ok','oh','thats','yeah','yes','must','answer','is','this','lol','bro','dude','man','has','to','be','gonna','like','who','he','hes','dat','dats','ez','its','huh','wait','pretty','sure','100']);
function nameHit(txt,full){const t=' '+norm(txt)+' ';const toks=norm(full).split(' ').filter(w=>!SUF.has(w));const f=toks.join(' '),last=toks[toks.length-1];
  if(t.includes(' '+f+' '))return 'full';if(last.length<4)return null;const w=t.trim().split(' ');
  for(let i=0;i<w.length;i++)if(w[i]===last&&(i===0||STOP.has(w[i-1])))return 'last';return null;}
const years=txt=>{const s=String(txt||'');const Y=new Set((s.match(/\b(19[89]\d|20[0-4]\d)\b/g)||[]).map(Number));
  for(const m of s.matchAll(/[’']\s?(\d{2})\b/g))Y.add(2000+ +m[1]>2045?1900+ +m[1]:2000+ +m[1]);return [...Y];};
const NICK={ARI:'Cardinals',ATL:'Falcons',BAL:'Ravens',BUF:'Bills',CAR:'Panthers',CHI:'Bears',CIN:'Bengals',CLE:'Browns',DAL:'Cowboys',DEN:'Broncos',DET:'Lions',GB:'Packers',HOU:'Texans',IND:'Colts',JAX:'Jaguars',KC:'Chiefs',LA:'Rams',LAC:'Chargers',LV:'Raiders',MIA:'Dolphins',MIN:'Vikings',NE:'Patriots',NO:'Saints',NYG:'Giants',NYJ:'Jets',PHI:'Eagles',PIT:'Steelers',SEA:'Seahawks',SF:'49ers',TB:'Buccaneers',TEN:'Titans',WAS:'Commanders'};
const CITY={ARI:'arizona',ATL:'atlanta',BAL:'baltimore',BUF:'buffalo',CAR:'carolina',CHI:'chicago',CIN:'cincinnati',CLE:'cleveland',DAL:'dallas',DEN:'denver',DET:'detroit',GB:'green bay',HOU:'houston',IND:'indianapolis',JAX:'jacksonville',KC:'kansas city',LV:'las vegas',MIA:'miami',MIN:'minnesota',NE:'new england',NO:'new orleans',PHI:'philadelphia',PIT:'pittsburgh',SEA:'seattle',SF:'san francisco',TB:'tampa bay',TEN:'tennessee',WAS:'washington'};
const ALIAS={JAX:['jags','jax'],PIT:['pitt','pit'],NE:['pats'],SF:['niners','sf'],TB:['bucs','tb'],DAL:['boys','dal'],SEA:['hawks','sea'],PHI:['birds','phi','philly'],LV:['raiders','lv','oakland'],LAC:['bolts','lac','san diego'],LA:['la rams','lar','st louis'],GB:['pack','gb'],KC:['kc'],
  WAS:['commies','commanders','redskins','football team','was','wsh'],NYG:['nyg','big blue'],NYJ:['nyj','gang green'],CIN:['cin','cincy'],CLE:['cle'],BUF:['buf'],BAL:['bal'],DEN:['den'],DET:['det'],HOU:['hou'],IND:['ind','indy'],MIA:['mia','fins','phins'],MIN:['min','vikes'],NO:['nola'],ATL:['atl','dirty birds'],CAR:['car'],CHI:['chi'],ARI:['ari','cards','zona'],TEN:['ten'],LA:['lar']};
const FR={OAK:'LV',SD:'LAC',STL:'LA',LAR:'LA',JAC:'JAX'},fr=t=>FR[t]||t;
const teamWords=t=>{t=fr(t);return [norm(NICK[t]),...(CITY[t]?[CITY[t]]:[]),...(ALIAS[t]||[])].map(norm).filter(Boolean);};
function teamPos(txt,t){const s=' '+norm(txt)+' ';let best=-1;for(const w of teamWords(t)){const i=s.indexOf(' '+w+' ');if(i>=0&&(best<0||i<best))best=i;}return best;}
// score guess: {a,h} oriented when a team is named (named team gets the number right after it; a team named after a bare
// pair gets the first number), else {lo,hi} unoriented
function parseScore(txt,A,H){const s=' '+norm(String(txt).replace(/(\d)\s*[-–—:/]\s*(\d)/g,'$1 to $2'))+' ';
  const nums=[...s.matchAll(/ (\d{1,2}) /g)].map(m=>({v:+m[1],i:m.index})).filter(x=>x.v<=80);
  const tp=t=>{let r=[];for(const w of teamWords(t)){let i=-1;while((i=s.indexOf(' '+w+' ',i+1))>=0)r.push({i,e:i+w.length+1});}return r;};
  const pa=tp(A),ph=tp(H);
  const after=(P)=>{for(const p of P){const n=nums.find(x=>x.i>=p.e&&x.i-p.e<=4);if(n)return n;}return null;};
  const na=after(pa),nh=after(ph);if(na&&nh&&na!==nh)return {a:na.v,h:nh.v};
  const pr=s.match(/ (\d{1,2}) to (\d{1,2}) /);if(!pr)return null;const x=+pr[1],y=+pr[2];if(x>80||y>80)return null;const pi=pr.index;
  const named=[...pa.map(p=>({t:'a',i:p.i})),...ph.map(p=>({t:'h',i:p.i}))].sort((a,b)=>Math.abs(a.i-pi)-Math.abs(b.i-pi));
  const only=new Set(named.map(n=>n.t));if(only.size===1){const t=named[0].t;return t==='a'?{a:x,h:y}:{a:y,h:x};}
  if(only.size===2){const first=named.filter(n=>n.i<pi).sort((a,b)=>b.i-a.i)[0]||named[0];return first.t==='a'?{a:x,h:y}:{a:y,h:x};}
  return {lo:Math.min(x,y),hi:Math.max(x,y)};}
function pickOf(txt,opts){const raw=String(txt||'');const w=norm(raw).split(' ');const hit=new Set();
  for(const o of opts){const lo=o.toLowerCase();
    if(/^[A-Z]$/.test(o)){if(new RegExp(`(^|[^A-Za-z])${o}(?![A-Za-z])(?!\\s+[a-z])`).test(raw))hit.add(o);if(w[0]===lo&&w.length<=3)hit.add(o);
      if(w.some((x,j)=>['option','player','pick','team','choice'].includes(x)&&w[j+1]===lo))hit.add(o);}
    else if(new RegExp(`(^|\\D)${o}(\\D|$)`).test(raw))hit.add(o);}
  return hit.size===1?[...hit][0]:null;}
function voteOf(txt){const s=String(txt||''),n=norm(s);const f=/🔥/.test(s)||/\btruth\b/.test(n),t=/🗑/.test(s)||/\btrash\b/.test(n);return f&&!t?'truth':t&&!f?'trash':null;}
function orderOf(txt,k){const d=(String(txt||'').match(/[1-9]/g)||[]);if(d.length!==k)return null;const set=new Set(d);if(set.size!==k||[...set].some(x=>+x>k))return null;return d.join('-');}

// ---------- helpers ----------
const mask=u=>!u?'someone':u.length<=2?u[0]+'•':u[0]+'•••'+u[u.length-1];
const clean=t=>String(t||'').replace(/@[\w.]+/g,'@…').replace(/\s+/g,' ').trim().slice(0,100);
const etTime=iso=>new Date(iso).toLocaleString('en-US',{timeZone:'America/New_York',weekday:'short',hour:'numeric',minute:'2-digit'});
function etToMs(day,hm){const [y,m,d]=day.split('-').map(Number),[H,M]=hm.split(':').map(Number);
  for(const off of [5,4]){const ms=Date.UTC(y,m-1,d,H+off,M);const p=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(ms));if(p===hm.padStart(5,'0'))return ms;}return Date.UTC(y,m-1,d,H+5,M);}
async function sched(){try{const r=await fetch('https://hashmarkff.com/data/sched.json',{signal:AbortSignal.timeout(15000)});if(r.ok)return await r.json();}catch(e){}
  return JSON.parse(fs.readFileSync(path.join(__dirname,'..','..','data','sched.json'),'utf8'));}
const ms=c=>new Date(c.timestamp).getTime();

async function main(){const patch={games:{},shout:[]},issues=[];const now=Date.now();
  let uid=(process.env.IG_USER_ID||'').trim();let me='hashmark_ff';
  if(process.env.IG_SEED){const S=JSON.parse(process.env.IG_SEED);if(!uid)uid=String((await call('/me',{fields:'user_id'})).user_id);
    const M=(await call(`/${uid}/media`,{fields:'id,caption,timestamp,permalink',limit:'40'})).data||[];const m=M.find(x=>(x.caption||'').startsWith(S.cap));
    if(!m){console.log('seed: no post found with that caption start');}else{patch.games[S.key]={...S.game,id:m.id,t:Math.floor(new Date(m.timestamp).getTime()/1000),url:m.permalink,title:S.title};console.log('seed: registered',S.key);}}
  try{if(uid)me=(await call('/'+uid,{fields:'username'})).username||me;}catch(e){}
  const G={...(STATE.games||{}),...patch.games};let SCH=null;
  for(const [k,g] of Object.entries(G)){if(g.done||!g.id)continue;const age=(now-g.t*1000)/36e5;const upd={};
    let C;try{C=(await comments(g.id)).filter(c=>c.username!==me&&c.text);}catch(e){console.log(k,'comments not readable:',e.message.slice(0,160));if(age>96)patch.games[k]={...(patch.games[k]||{}),done:true};continue;}
    C.sort((a,b)=>ms(a)-ms(b));upd.n=C.length;
    if(g.type==='name'||g.type==='teamyear'||g.type==='year'){
      const ok=C.filter(c=>g.type==='name'?g.ans.some(a=>nameHit(c.text,a)):g.type==='year'?(y=>y.length===1&&y[0]===g.year)(years(c.text)):teamPos(c.text,g.team)>=0&&years(c.text).includes(g.year));
      upd.nc=ok.length;
      if(ok.length&&!g.win){const w=ok[0];const yr=g.type==='name'&&g.year?years(w.text).includes(g.year):null;
        upd.win={u:w.username,t:w.timestamp,cid:w.id,yr};
        patch.shout.push({k,type:g.type,title:g.title,u:w.username,yr,ready:Math.floor(now/1000)});
        issues.push({title:`Winner: ${g.title}`,body:`Someone got it. **${g.title}**\n\nFirst correct answer: **@${mask(w.username)}** at ${etTime(w.timestamp)} ET: “${clean(w.text)}”${yr?' (and the year)':''}.\n${ok.length} correct of ${C.length} comments so far.\n\nOpen the post: ${g.url}\n\nTheir handle goes in tomorrow's 11:15 am shoutout story.`});}
      if(age>96)upd.done=true;}
    else if(g.type==='score'){SCH=SCH||await sched();const gm=(SCH.games||[]).find(x=>fr(x.a)===fr(g.a)&&fr(x.h)===fr(g.h)&&x.day===g.day);
      const kick=etToMs(g.day,g.time);const P=C.filter(c=>ms(c)<kick).map(c=>({c,s:parseScore(c.text,g.a,g.h)})).filter(x=>x.s);upd.n=P.length;
      if(gm&&gm.final&&gm.as!=null){const A=gm.as,H=gm.hs,win=Math.sign(A-H);
        const R=P.map(({c,s})=>{if(s.a!=null){const st=Math.sign(s.a-s.h)===win?0:2;return {c,s,st,d:Math.abs(s.a-A)+Math.abs(s.h-H)};}
          return {c,s,st:1,d:Math.abs(s.hi-Math.max(A,H))+Math.abs(s.lo-Math.min(A,H))};}).sort((x,y)=>(x.st===2)-(y.st===2)||x.d-y.d||x.st-y.st||ms(x.c)-ms(y.c));   // wrong winner last; then closest; a named right winner breaks ties
        const fin=`${NICK[fr(g.a)]} ${A}, ${NICK[fr(g.h)]} ${H}`;upd.final=fin;upd.done=true;
        if(R.length){const w=R[0];const ex=R.filter(r=>r.d===0&&r.st!==2).length;upd.win={u:w.c.username,t:w.c.timestamp,cid:w.c.id,d:w.d,txt:clean(w.c.text)};
          patch.shout.push({k,type:'score',title:g.title,u:w.c.username,final:fin,guess:clean(w.c.text).slice(0,40),d:w.d,n:R.length,ready:Math.floor(now/1000)});
          issues.push({title:`Winner: ${g.title}`,body:`Final: **${fin}**.\n\nClosest guess before kickoff: **@${mask(w.c.username)}** at ${etTime(w.c.timestamp)} ET: “${clean(w.c.text)}” (${w.d===0?'exact score':`off by ${w.d} point${w.d===1?'':'s'}`}${w.st===1?', no team named':''}).\n${R.length} score guesses before kickoff${ex>1?`, ${ex} exact`:''}.\n\nOpen the post: ${g.url}\n\nTheir handle goes in tomorrow's 11:15 am shoutout story.`});}
        else console.log(k,'final, no score guesses before kickoff');}
      else if(age>120)upd.done=true;}
    else if(g.type==='pick'||g.type==='vote'||g.type==='order'){
      const by={};for(const c of C){const v=g.type==='pick'?pickOf(c.text,g.opts):g.type==='vote'?voteOf(c.text):orderOf(c.text,g.n);if(v)by[c.username]=g.type==='vote'?v:(by[c.username]||v);}   // one vote each (truth/trash: latest)
      const tally={};for(const v of Object.values(by))tally[v]=(tally[v]||0)+1;const nv=Object.values(by).length;upd.tally=tally;upd.nv=nv;
      if(g.type==='order'){const avg=Array.from({length:g.n},(_,i)=>0);for(const v of Object.values(by))v.split('-').forEach((x,pos)=>avg[+x-1]+=pos);upd.avg=avg.map(x=>nv?x/nv:null);}
      const close=g.type==='vote'?48:20;
      if(age>=close&&!g.shouted){upd.shouted=true;if(nv>=3)patch.shout.push({k,type:g.type,title:g.title,tally,nv,ans:g.ans||null,opts:g.opts||null,items:g.items||null,take:g.take||null,avg:upd.avg||null,ready:Math.floor(now/1000)});}
      if(age>96)upd.done=true;}
    patch.games[k]={...(patch.games[k]||{}),...upd};
    console.log(k,g.type,`age ${age.toFixed(0)} h, ${C.length} comments`,upd.nc!=null?`${upd.nc} correct`:'',upd.nv!=null?`${upd.nv} votes`:'',upd.win&&!g.win?'WINNER FOUND':'',upd.final?'final':'');}
  fs.writeFileSync(path.join(OUT,'patch.json'),JSON.stringify(patch));fs.writeFileSync(path.join(OUT,'issues.json'),JSON.stringify(issues));
  console.log(`${Object.keys(patch.games).length} games checked, ${issues.length} new winners, ${patch.shout.length} results for the shoutout story`);
}
if(require.main===module)main().catch(e=>{console.error('ERROR',e.message);process.exit(1);});
module.exports={nameHit,years,parseScore,pickOf,voteOf,orderOf,teamPos};
