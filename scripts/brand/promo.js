// Pinned promo carousel (6 slides, 1080x1350): what hashmark is, every feature in one line, tested proof, how to start.
// Proof numbers read data/report.json + data/mgr_ref.json. Phone screens come from marketing/instagram/drafts/raw.
// Usage: node scripts/brand/promo.js [out dir]
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const ROOT=path.join(__dirname,'..','..');const OUT=process.argv[2]||path.join(ROOT,'marketing/instagram/promo');fs.mkdirSync(OUT,{recursive:true});
const R=JSON.parse(fs.readFileSync(path.join(ROOT,'data/report.json'))),M=JSON.parse(fs.readFileSync(path.join(ROOT,'data/mgr_ref.json')));
const pj=R.projections,wo=R.win_odds,wv=R.tested.waivers,b75=wo.calib.reduce((a,c)=>Math.abs(c.said-.75)<Math.abs(a.said-.75)?c:a);
const n=x=>Number(x).toLocaleString('en-US'),pc=x=>Math.round(x*100)+'%',ts=n(M.n.team_seasons);
const font=f=>'data:font/woff2;base64,'+fs.readFileSync(path.join(ROOT,'fonts',f)).toString('base64');
const img=f=>{const p=path.join(ROOT,'marketing/instagram/drafts/raw',f+'.png');return fs.existsSync(p)?'data:image/png;base64,'+fs.readFileSync(p).toString('base64'):'';};
const MARK=s=>`<svg viewBox="10 10 80 80" width="${s}" height="${s}"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="#F5F5F7"/><rect x="20" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="20" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/></svg>`;
const I={proj:'<path d="M4 18l5-6 4 3 7-9"/>',odds:'<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',edge:'<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  wv:'<path d="M12 5v14M5 12h14"/>',live:'<circle cx="12" cy="12" r="3"/><path d="M5.6 5.6a9 9 0 000 12.8M18.4 5.6a9 9 0 010 12.8"/>',val:'<path d="M5 19V9m7 10V5m7 14v-7"/>',
  tr:'<path d="M7 7h11l-3-3M17 17H6l3 3"/>',find:'<circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/>',draft:'<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>',
  devy:'<path d="M12 4l9 4-9 4-9-4z"/><path d="M7 10v5c3 2 7 2 10 0v-5"/>',brk:'<path d="M13 3L5 14h6l-1 7 8-11h-6z"/>',wire:'<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8M8 13h5"/>',
  lock:'<circle cx="12" cy="8.5" r="3.6"/><path d="M5 20c.9-3.5 3.7-5.4 7-5.4s6.1 1.9 7 5.4"/>',aw:'<circle cx="12" cy="9" r="5"/><path d="M9 13.5L7.5 21 12 18.5 16.5 21 15 13.5"/>',
  tm:'<circle cx="12" cy="12" r="8"/><path d="M12 7v5h4"/>',rep:'<path d="M5 12l4 4 10-10"/>'};
const ico=k=>`<svg viewBox="0 0 24 24">${I[k]}</svg>`;
const CSS=`@font-face{font-family:Inter;font-weight:100 900;src:url(${font('inter-latin-wght-normal.woff2')}) format("woff2")}
@font-face{font-family:SG;font-weight:300 700;src:url(${font('space-grotesk-latin-wght-normal.woff2')}) format("woff2")}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1350px;font-family:Inter;background:#06070A;color:#F5F5F7;overflow:hidden;position:relative}
.glow{position:absolute;inset:0;background:radial-gradient(70% 40% at 80% 100%,rgba(232,90,12,.22),transparent 70%),radial-gradient(60% 30% at 0% 0%,rgba(232,90,12,.14),transparent 70%)}
.top{position:absolute;left:72px;right:72px;top:64px;display:flex;justify-content:space-between;align-items:center}
.wm{display:flex;align-items:center;gap:12px;font-weight:750;font-size:38px;letter-spacing:-.035em}.pg{font-size:24px;font-weight:700;color:#636366;letter-spacing:.04em}
.ey{position:absolute;left:72px;top:170px;font-size:26px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#FF7A2E}
h1{position:absolute;left:72px;right:72px;top:214px;font-weight:800;font-size:76px;letter-spacing:-.045em;line-height:1.02}h1 span{color:#FF7A2E}
.list{position:absolute;left:72px;right:72px;top:420px;display:flex;flex-direction:column;gap:18px}
.f{display:flex;gap:26px;align-items:flex-start;background:#111215;border:2px solid #212227;border-radius:30px;padding:26px 30px}
.f svg{flex:none;width:52px;height:52px;padding:11px;border-radius:16px;background:rgba(232,90,12,.14);fill:none;stroke:#FF7A2E;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.f b{display:block;font-size:33px;font-weight:800;letter-spacing:-.02em;margin:2px 0 6px}.f p{font-size:25px;line-height:1.35;color:#A1A1A6;font-weight:500}.f p em{font-style:normal;color:#F5F5F7;font-weight:700}
.swipe{position:absolute;left:72px;bottom:60px;font-size:24px;font-weight:700;color:#8E8E93}.swipe:after{content:" →";color:#FF7A2E}
.foot{position:absolute;left:72px;bottom:60px;font-size:24px;color:#8E8E93;font-weight:600}`;
const top=(i)=>`<div class="glow"></div><div class="top"><div class="wm">${MARK(40)}hashmark</div><div class="pg">${i} / 6</div></div>`;
const page=(i,body,extra='')=>`<!doctype html><html><head><meta charset="utf-8"><style>${CSS}${extra}</style></head><body>${top(i)}${body}</body></html>`;
const feats=(L)=>`<div class="list">${L.map(([k,t,d])=>`<div class="f">${ico(k)}<div><b>${t}</b><p>${d}</p></div></div>`).join('')}</div>`;
const S=[
 page(1,`<div class="ey">For Sleeper fantasy football</div><h1 style="font-size:100px;top:220px">Win the week.<br><span>Build the dynasty.</span></h1>
  <p style="position:absolute;left:72px;right:520px;top:500px;font-size:34px;line-height:1.35;color:#C7C7CC;font-weight:500">Every Sleeper league you play in, turned into clear calls: who to start, who to add, which trades to make and what every player is really worth.</p>
  <div style="position:absolute;left:72px;top:790px;display:flex;flex-direction:column;gap:16px">${['Free','Read-only, no password','Redraft, keeper and dynasty'].map(t=>`<div style="display:flex;gap:14px;align-items:center;font-size:30px;font-weight:700"><span style="width:14px;height:14px;border-radius:50%;background:#FF7A2E;box-shadow:0 0 14px rgba(255,122,46,.7)"></span>${t}</div>`).join('')}</div>
  <div class="ph" style="right:-40px;top:440px;transform:rotate(6deg)"><img src="${img('moves')}"></div>
  <div class="swipe">Swipe to see everything it does</div>`,`.ph{position:absolute;width:470px;border-radius:56px;padding:12px;background:#1C1C1F;box-shadow:0 0 0 2px #2c2c30,0 40px 90px rgba(0,0,0,.6),0 0 120px rgba(232,90,12,.2)}.ph img{display:block;width:100%;border-radius:46px}`),
 page(2,`<div class="ey">Win the week</div><h1>Every lineup call,<br><span>backed by numbers.</span></h1>`+feats([
  ['proj','Projections that beat Sleeper’s',`Closer to real scores than Sleeper’s own in <em>${pj.weeks_beat} of ${pj.n_weeks} weeks</em> this season.`],
  ['odds','Win odds you can trust',`When Hashmark says ${pc(b75.said)}, teams win <em>${pc(b75.won)}</em>. Checked on ${n(wo.n)} matchups.`],
  ['edge','Best edges + start/sit','Every matchup scored 1–99, with the call for every lineup spot.'],
  ['wv','Waivers that pay off',`Adds ranked by lineup points, with the drop and a bid. Tested: <em>+${wv.pts.toFixed(1)} pts</em> vs managers’ +${wv.managers_pts.toFixed(1)}.`],
  ['live','Gameday, live','Scores, win odds and every play that moves your matchup.']])),
 page(3,`<div class="ey">Build the dynasty</div><h1>Trade smarter.<br><span>Draft sharper.</span></h1>`+feats([
  ['val','Dynasty values that age right','Five dynasty markets blended with production and real age curves, tuned to your league’s format.'],
  ['tr','Trade calculator with a grade','Fitted on <em>18,000+ real trades</em>, plus who’s ahead in three years.'],
  ['find','A trade finder that fits both teams','Only deals that make sense for you and the other manager.'],
  ['draft','War Room + Devy Lab','Rookie big board, pick values, and NFL odds for college prospects.'],
  ['brk','Breakout odds','Tested: players given 30%+ broke out <em>about 10× as often</em> as average.']])),
 page(4,`<div class="ey">Know your league</div><h1>Your league,<br><span>like never before.</span></h1>`+feats([
  ['wire','The Wire','Your league written up every week: games, trades, waivers, the playoff race.'],
  ['lock','The Locker',`Your Sleeper career ranked against <em>${ts} real team-seasons</em>.`],
  ['aw','Weekly awards','Shareable cards for the best (and worst) of every week.'],
  ['tm','Time Machine Draft','Draft from 27 years of NFL history. Can you go 17–0?'],
  ['rep','Report card','Every model graded in public against what really happened.']])),
 page(5,`<div class="ey">Graded in public</div><h1>Don’t trust us.<br><span>Check the numbers.</span></h1>
  <div class="grid">${[[`${pj.weeks_beat}/${pj.n_weeks}`,'weeks closer to real scores than Sleeper’s projections'],[`${pc(b75.said)} → ${pc(b75.won)}`,`said ${pc(b75.said)}, teams won ${pc(b75.won)}: ${n(wo.n)} matchups`],[`+${wv.pts.toFixed(1)}`,`lineup points from waiver picks, vs +${wv.managers_pts.toFixed(1)} from managers’ own claims`],['18,000+','real dynasty and keeper trades behind every grade']].map(([a,b])=>`<div class="st"><b>${a}</b><p>${b}</p></div>`).join('')}</div>
  <div class="foot">Every number is tested on seasons the models never saw, and updated twice a day in the app.</div>`,
  `.grid{position:absolute;left:72px;right:72px;top:430px;display:grid;grid-template-columns:1fr 1fr;gap:22px}.st{background:#111215;border:2px solid #212227;border-radius:32px;padding:36px 32px;min-height:330px}
  .st b{font-feature-settings:"tnum";display:block;font-size:74px;font-weight:800;letter-spacing:-.04em;color:#FF7A2E;white-space:nowrap}.st p{margin-top:14px;font-size:27px;line-height:1.35;color:#A1A1A6;font-weight:500}`),
 page(6,`<div class="ey">Get started</div><h1 style="font-size:96px">Free.<br>Read-only.<br><span>30 seconds.</span></h1>
  <div class="steps">${[['1','Open hashmarkff.com','On your phone, add it to your home screen.'],['2','Enter your Sleeper username','No password. Hashmark can’t change anything.'],['3','Every league loads','Redraft, keeper and dynasty, side by side.']].map(([a,b,c])=>`<div class="sp"><i>${a}</i><div><b>${b}</b><p>${c}</p></div></div>`).join('')}</div>
  <div class="url">hashmarkff.com</div><div class="foot">Link in bio · Not affiliated with Sleeper or the NFL</div>`,
  `.steps{position:absolute;left:72px;right:72px;top:600px;display:flex;flex-direction:column;gap:18px}.sp{display:flex;gap:26px;align-items:center;background:#111215;border:2px solid #212227;border-radius:30px;padding:26px 30px}
  .sp i{flex:none;width:60px;height:60px;border-radius:50%;background:rgba(232,90,12,.16);color:#FF7A2E;font:800 30px/60px Inter;text-align:center;font-style:normal}.sp b{display:block;font-size:33px;font-weight:800}.sp p{font-size:25px;color:#A1A1A6;margin-top:4px}
  .url{position:absolute;left:72px;right:72px;top:1130px;text-align:center;background:linear-gradient(90deg,#D9500B,#FF7A2E);border-radius:999px;padding:26px;font-size:40px;font-weight:800;letter-spacing:-.02em;box-shadow:0 20px 60px rgba(232,90,12,.35)}`)];
(async()=>{const b=await chromium.launch();for(const [i,h] of S.entries()){const p=await b.newPage({viewport:{width:1080,height:1350}});await p.setContent(h,{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(200);
  const over=await p.evaluate(()=>[...document.querySelectorAll('.list,.grid,.steps,.url,h1,p')].filter(e=>e.getBoundingClientRect().bottom>1300).map(e=>e.className||e.tagName));if(over.length)console.log('slide',i+1,'overflow',over);
  await p.screenshot({path:path.join(OUT,`${String(i+1).padStart(2,'0')}-promo.png`)});await p.close();}await b.close();
  fs.writeFileSync(path.join(OUT,'caption.txt'),`Win the week. Build the dynasty. 🏈

hashmark turns every Sleeper league you play in into clear calls: who to start, who to add, which trades to make and what every player is really worth. Redraft, keeper and dynasty.

Win the week
• Projections closer to real scores than Sleeper's own in ${pj.weeks_beat} of ${pj.n_weeks} weeks this season
• Win odds that hold up: when it says ${pc(b75.said)}, teams win ${pc(b75.won)} (${n(wo.n)} matchups)
• Best edges and start/sit for every lineup spot
• Waiver adds ranked by lineup points, with the drop and a bid
• Live gameday: scores, odds and every play that moves your matchup

Build the dynasty
• Dynasty values blended from five markets, production and real age curves
• Trade calculator graded on 18,000+ real trades, plus who's ahead in three years
• A trade finder that only suggests deals that fit both teams
• War Room, Devy Lab and breakout odds

Know your league
• The Wire: your league written up every week
• The Locker: your Sleeper career ranked against ${ts} real team-seasons
• Weekly awards, Time Machine Draft and a public report card

Free. Read-only. No password. Just your Sleeper username.
👉 hashmarkff.com (link in bio)

#hashmarkff #fantasyfootball #dynastyfootball #fantasyfootballadvice #nfl #dynastyleague #fantasyfootballcommunity`);
  console.log('done');})();
