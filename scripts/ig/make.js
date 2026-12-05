// Instagram post maker: renders one post (1080x1350 images + caption) from live Hashmark data.
// Kinds: picks (this week's NFL win chances, Sunday), scorecard (projections vs Sleeper, Tuesday),
//        power (NFL power rankings), feature (one of the evergreen posts in marketing/instagram), auto (by weekday).
// Usage: node scripts/ig/make.js <kind> <out dir>   -> <out>/post.json {kind, title, caption, images:[file]}
// Data: hashmarkff.com/data/*.json (falls back to the repo's data/ when offline). No logos, no player photos.
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const ROOT=path.join(__dirname,'..','..');
let [KIND,OUT]=[process.argv[2]||'auto',process.argv[3]||'/tmp/ig'];fs.mkdirSync(OUT,{recursive:true});
async function data(n){try{const r=await fetch('https://hashmarkff.com/data/'+n,{signal:AbortSignal.timeout(15000)});if(r.ok)return await r.json();}catch(e){}
  return JSON.parse(fs.readFileSync(path.join(ROOT,'data',n),'utf8'));}
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pc=x=>Math.round(x*100)+'%';
const MARK=s=>`<svg viewBox="10 10 80 80" width="${s}" height="${s}"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="#F5F5F7"/><rect x="20" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="20" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/></svg>`;
const FONT=fs.existsSync(path.join(ROOT,'fonts','inter-latin-wght-normal.woff2'))?'data:font/woff2;base64,'+fs.readFileSync(path.join(ROOT,'fonts','inter-latin-wght-normal.woff2')).toString('base64'):'https://hashmarkff.com/fonts/inter-latin-wght-normal.woff2';
const page=(body,extra='')=>`<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:Inter;font-weight:100 900;src:url(${FONT}) format("woff2")}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1350px;font-family:Inter;background:#06070A;color:#F5F5F7;overflow:hidden;position:relative;font-feature-settings:"tnum"}
.glow{position:absolute;inset:0;background:radial-gradient(70% 40% at 50% 100%,rgba(232,90,12,.22),transparent 70%),radial-gradient(60% 30% at 0% 0%,rgba(232,90,12,.14),transparent 70%)}
.top{position:absolute;left:72px;right:72px;top:64px;display:flex;justify-content:space-between;align-items:center}
.wm{display:flex;align-items:center;gap:12px;font-weight:750;font-size:38px;letter-spacing:-.035em}.url{font-size:24px;font-weight:600;color:#8E8E93}
.ey{position:absolute;left:72px;top:160px;font-size:26px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#FF7A2E}
h1{position:absolute;left:72px;right:72px;top:204px;font-weight:800;font-size:70px;letter-spacing:-.04em;line-height:1.04}h1 span{color:#FF7A2E}
.box{position:absolute;left:72px;right:72px;background:#121316;border:2px solid #232429;border-radius:36px;padding:28px 36px}
.foot{position:absolute;left:72px;right:72px;bottom:56px;font-size:23px;line-height:1.4;color:#8E8E93;font-weight:500}
${extra}</style></head><body><div class="glow"></div><div class="top"><div class="wm">${MARK(40)}hashmark</div><div class="url">hashmarkff.com</div></div>${body}</body></html>`;
const TAGS='#fantasyfootball #nfl #sleeper #fantasyfootballadvice #dynastyfootball';

async function picks(){const T=await data('teams.json');const open=T.games.filter(g=>!g.final);if(!open.length)return null;
  const wk=Math.min(...open.map(g=>g.wk));const G=open.filter(g=>g.wk===wk).map(g=>{const fav=g.p>=.5;return {fav:fav?g.h:g.a,dog:fav?g.a:g.h,p:fav?g.p:1-g.p,home:fav};}).sort((a,b)=>b.p-a.p);
  const c=T.card||{};const n=G.length,rh=Math.min(60,Math.floor(760/n));
  const rows=G.map(g=>`<div class="pr" style="height:${rh}px"><b>${g.fav}</b><span class="vs">${g.home?'vs':'@'} ${g.dog}</span><div class="bar"><i style="width:${(g.p*100).toFixed(1)}%"></i></div><em>${pc(g.p)}</em></div>`).join('');
  const html=page(`<div class="ey">Week ${wk} · win chances</div><h1>Every game,<br><span>one number.</span></h1>
  <div class="box" style="top:390px;padding:20px 36px">${rows}</div>
  <div class="foot">${c.n>=16?`This season Hashmark's pregame favorite won ${pc(c.acc)} of ${c.n} graded games. `:''}Win chance for the favorite in each game. Not betting advice.</div>`,
  `.pr{display:flex;align-items:center;gap:18px;font-size:${Math.min(30,rh*.52)}px;border-bottom:1px solid #232429}.pr:last-child{border:0}.pr b{width:92px;font-weight:800}.pr .vs{width:120px;color:#8E8E93;font-weight:600}
  .bar{flex:1;height:12px;background:#232429;border-radius:6px;overflow:hidden}.bar i{display:block;height:100%;background:linear-gradient(90deg,#B8430A,#FF7A2E);border-radius:6px}.pr em{width:84px;text-align:right;font-style:normal;font-weight:800}`);
  const top=G[0],close=G[G.length-1];
  return {title:`Week ${wk} win chances`,html:[html],caption:`Week ${wk}, every game in one number.\n\nBiggest favorite: ${top.fav} (${pc(top.p)}) ${top.home?'vs':'at'} ${top.dog}. Closest call: ${close.fav} ${close.home?'vs':'at'} ${close.dog}, ${pc(close.p)}.\n\n${c.n>=16?`Hashmark's pregame favorites have won ${pc(c.acc)} of ${c.n} graded games this season. `:''}Your own matchups get the same treatment in the app: free, read-only, just your Sleeper username. Link in bio.\n\nNot betting advice.\n\n${TAGS}`};}

async function scorecard(){const R=await data('report.json');const p=R.projections;if(!p||!p.weeks)return null;
  const W=Object.entries(p.weeks).map(([w,v])=>({w:+w,...v})).sort((a,b)=>a.w-b.w);const last=W[W.length-1];
  const D=W.map(x=>({...x,d:x.sl-x.hm}));const md=Math.max(.05,...D.map(x=>Math.abs(x.d)));const H=420,Z=Math.round(H*Math.max(...D.map(x=>x.d),0)/(Math.max(...D.map(x=>x.d),0)+Math.max(0,...D.map(x=>-x.d))||1)),bw=Math.floor(840/W.length),sc=H/(Math.max(...D.map(x=>x.d),0)+Math.max(0,...D.map(x=>-x.d)));
  const bars=D.map(x=>`<div class="wk" style="width:${bw}px"><div class="col"><i class="${x.d>=0?'up':'dn'}" style="height:${Math.max(3,Math.abs(x.d)*sc).toFixed(0)}px;${x.d>=0?`bottom:${H-Z}px`:`top:${Z}px`}"></i></div><span${x.d>0?' class="won"':''}>${x.w}</span></div>`).join('');
  const lead=((1-p.mae_hm/p.mae_sleeper)*100).toFixed(1);
  const html=page(`<div class="ey">Projection scorecard · week ${last.w}</div><h1>Closer than Sleeper<br><span>${p.weeks_beat} of ${p.n_weeks} weeks.</span></h1>
  <div class="box" style="top:420px"><div class="lg"><span>Points per player Hashmark was closer than Sleeper, by week</span></div><div class="ch"><div class="zl" style="top:${Z}px"></div>${bars}</div>
  <div class="tot"><div><b>${p.mae_hm.toFixed(2)}</b><small>Hashmark avg miss</small></div><div><b class="g">${p.mae_sleeper.toFixed(2)}</b><small>Sleeper avg miss</small></div><div><b>${lead}%</b><small>smaller misses</small></div></div></div>
  <div class="foot">Average miss = points between a player's projection and his real score. Week ${last.w}: Hashmark ${last.hm.toFixed(2)}, Sleeper ${last.sl.toFixed(2)} (${last.n} players). Bars above the line: Hashmark was closer.</div>`,
  `.lg{font-size:23px;color:#A1A1A6;font-weight:600}
  .ch{position:relative;display:flex;height:${H+44}px;margin-top:22px}.zl{position:absolute;left:0;right:0;height:2px;background:#3A3A3F}.wk{display:flex;flex-direction:column;align-items:center}
  .col{position:relative;height:${H}px;width:100%}.col i{position:absolute;left:50%;transform:translateX(-50%);width:${Math.max(14,bw-30)}px;border-radius:6px}.col i.up{background:linear-gradient(0deg,#B8430A,#FF7A2E)}.col i.dn{background:#3A3A3F}
  .wk span{margin-top:14px;font-size:20px;color:#636366;font-weight:700}.wk span.won{color:#FF7A2E}
  .tot{display:flex;justify-content:space-between;margin-top:22px;padding-top:22px;border-top:1px solid #232429}.tot b{display:block;font-size:52px;font-weight:800;letter-spacing:-.03em}.tot b.g{color:#8E8E93}.tot small{font-size:21px;color:#8E8E93;font-weight:600}`);
  return {title:`Projection scorecard, week ${last.w}`,html:[html],caption:`Week ${last.w} is graded. Hashmark's projections landed closer to real scores than Sleeper's own in ${p.weeks_beat} of ${p.n_weeks} weeks this season.\n\nAverage miss per player: ${p.mae_hm.toFixed(2)} pts for Hashmark vs ${p.mae_sleeper.toFixed(2)} for Sleeper. Every projection is replayed from the inputs the app had before kickoff, and the full report card is in the app.\n\nFree for your Sleeper leagues. Link in bio.\n\n${TAGS}`};}

async function power(){const T=await data('teams.json');const L=Object.entries(T.teams).map(([k,v])=>({k,...v})).sort((a,b)=>a.rank-b.rank).slice(0,12);
  const rows=L.map(t=>`<div class="pw"><em>${t.rank}</em><b>${t.k}</b><span class="rec">${t.rec[0]}-${t.rec[1]}${t.rec[2]?'-'+t.rec[2]:''}</span><span class="rt">${t.r>0?'+':''}${t.r.toFixed(1)}</span></div>`).join('');
  const nx=L[0].next&&L[0].next[0];
  const html=page(`<div class="ey">NFL power rankings · week ${nx?nx.wk:''}</div><h1>The top 12,<br><span>by points, not vibes.</span></h1>
  <div class="box" style="top:400px;padding:12px 36px"><div class="pw hd"><em>#</em><b>Team</b><span class="rec">Record</span><span class="rt">vs avg</span></div>${rows}</div>
  <div class="foot">Rating = points better than an average team on a neutral field, from every score this season, adjusted for opponents.</div>`,
  `.pw{display:flex;align-items:center;height:58px;font-size:31px;border-bottom:1px solid #232429}.pw:last-child{border:0}.pw em{width:70px;font-style:normal;color:#FF7A2E;font-weight:800}.pw b{flex:1;font-weight:800}
  .pw .rec{width:200px;color:#A1A1A6;font-weight:600}.pw .rt{width:140px;text-align:right;font-weight:800}.pw.hd{height:52px;font-size:20px;color:#636366;text-transform:uppercase;letter-spacing:.06em}.pw.hd *{color:#636366!important;font-weight:700}`);
  return {title:`NFL power rankings${nx?', week '+nx.wk:''}`,html:[html],caption:`NFL power rankings${nx?' heading into week '+nx.wk:''}. ${L[0].k} on top at ${L[0].r>0?'+':''}${L[0].r.toFixed(1)} points better than an average team.\n\nThe rating moves with every score, adjusted for who each team played, and it feeds Hashmark's fantasy playoff schedules and streamers.\n\nFree for your Sleeper leagues. Link in bio.\n\n${TAGS}`};}

function feature(i){const dir=path.join(ROOT,'marketing','instagram');const files=fs.readdirSync(dir).filter(f=>/^0[1-6]-.*\.png$/.test(f)).sort();if(!files.length)return null;
  const caps=fs.readFileSync(path.join(dir,'captions.txt'),'utf8').split(/\n\n/);const f=files[i%files.length];const n=f.slice(0,2);
  const cap=(caps.find(c=>c.startsWith(n+' '))||'').slice(3);
  return {title:'Feature: '+f.replace(/^\d+-|\.png$/g,''),files:[path.join(dir,f)],caption:`${cap}\n\n${/read-only/.test(cap)?'Link in bio.':'Free for your Sleeper leagues, read-only, no password. Link in bio.'}\n\n${TAGS}`};}

(async()=>{const now=new Date(),day=now.getUTCDay(),wkNo=Math.floor(now/6048e5);
  if(KIND==='auto')KIND=day===0?'picks':day===2?'scorecard':(wkNo%2?'power':'feature');
  let P=KIND==='picks'?await picks():KIND==='scorecard'?await scorecard():KIND==='power'?await power():KIND==='feature'?feature(+(process.env.IG_FEATURE||wkNo)):null;
  if(!P&&KIND!=='feature'){console.log(KIND,'has no data right now; using a feature post');KIND='feature';P=feature(wkNo);}
  if(!P)throw new Error('nothing to post');
  const images=[];
  if(P.html){const b=await chromium.launch();for(const [i,h] of P.html.entries()){const pg=await b.newPage({viewport:{width:1080,height:1350}});await pg.setContent(h,{waitUntil:'load'});
      await pg.evaluate(()=>document.fonts.ready);await pg.waitForTimeout(200);const f=path.join(OUT,`${i+1}.png`);await pg.screenshot({path:f});images.push(f);await pg.close();}await b.close();}
  else for(const [i,f] of P.files.entries()){const t=path.join(OUT,`${i+1}.png`);fs.copyFileSync(f,t);images.push(t);}
  const post={kind:KIND,title:P.title,caption:P.caption,images:images.map(f=>path.basename(f))};
  if(post.caption.length>2200)throw new Error('caption too long');
  fs.writeFileSync(path.join(OUT,'post.json'),JSON.stringify(post,null,1));console.log(JSON.stringify(post,null,1));})().catch(e=>{console.error(e);process.exit(1);});
