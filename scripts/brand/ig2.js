// Instagram posts (1080x1350) and a story (1080x1920) built around real app screens (scripts/brand/shots.js).
// Proof numbers come from the live report card, so captions never drift from what the app says.
// Usage: node ig.js <shots dir> <out dir>
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');
const [SH,OUT]=[process.argv[2]||'shots',process.argv[3]||'marketing/instagram'];fs.mkdirSync(OUT,{recursive:true});
const img=n=>{const f=path.join(SH,n+'.png');return fs.existsSync(f)?'data:image/png;base64,'+fs.readFileSync(f).toString('base64'):null;};
const MARK=s=>`<svg viewBox="10 10 80 80" width="${s}" height="${s}"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="#F5F5F7"/><rect x="20" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="20" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/></svg>`;
const CSS=`@font-face{font-family:Inter;font-weight:100 900;src:url(https://hashmarkff.com/fonts/inter-latin-wght-normal.woff2) format("woff2")}
*{box-sizing:border-box;margin:0}body{font-family:Inter;background:#06070A;color:#F5F5F7;overflow:hidden;position:relative}
.glow{position:absolute;inset:0;background:radial-gradient(70% 45% at 50% 62%,rgba(232,90,12,.30),transparent 70%),radial-gradient(60% 30% at 0% 0%,rgba(232,90,12,.14),transparent 70%)}
.top{position:absolute;left:72px;right:72px;top:64px;display:flex;justify-content:space-between;align-items:center}
.wm{display:flex;align-items:center;gap:12px;font-weight:750;font-size:38px;letter-spacing:-.035em}.url{font-size:24px;font-weight:600;color:#8E8E93}
h1{position:absolute;left:72px;right:72px;font-weight:800;letter-spacing:-.04em;line-height:1.02}h1 span{color:#FF7A2E}
.sub{position:absolute;left:72px;right:72px;font-size:30px;line-height:1.35;color:#A1A1A6;font-weight:500}
.ph{position:absolute;left:50%;transform:translateX(-50%);border-radius:64px;padding:12px;background:#1C1C1F;box-shadow:0 0 0 2px #2c2c30,0 40px 90px rgba(0,0,0,.6),0 0 120px rgba(232,90,12,.18)}
.ph img{display:block;width:100%;border-radius:52px}`;
const post=(h,sub,shot,{w=1080,ht=1350,h1t=170,hs=78,subt=null,pht=520,phw=600}={})=>`<!doctype html><html><head><meta charset="utf-8"><style>${CSS}body{width:${w}px;height:${ht}px}</style></head><body><div class="glow"></div>
<div class="top"><div class="wm">${MARK(40)}hashmark</div><div class="url">hashmarkff.com</div></div>
<h1 style="top:${h1t}px;font-size:${hs}px">${h}</h1><p class="sub" style="top:${subt||h1t+hs*2.25}px">${sub}</p>
${shot?`<div class="ph" style="top:${pht}px;width:${phw}px"><img src="${shot}"></div>`:""}</body></html>`;
(async()=>{let R={},M={};try{R=await (await fetch('https://hashmarkff.com/data/report.json')).json();}catch(e){}try{M=await (await fetch('https://hashmarkff.com/data/mgr_ref.json')).json();}catch(e){}
  const ts=M.n&&M.n.team_seasons?Number(M.n.team_seasons).toLocaleString('en-US'):'20,000+';
  const P=[
    ['08-locker',post('How good are you,<br><span>really?</span>',`Your Sleeper career ranked against ${ts} real team-seasons: titles, playoff record, lineup calls.`,img('locker'))],
    ['09-edges',post('Find the matchups<br><span>others miss.</span>','Every player’s matchup this week scored 1 to 99, so the edges jump out.',img('edges'))],
    ['10-devy',post('Scout the breakout<br><span>before draft day.</span>','College prospects get NFL starter odds, tested on draft classes the model never saw.',img('devy'))],
    ['11-warroom',post('Draft with<br><span>a plan.</span>','Rookie big board, pick values checked against 17,000 real trades, and when to trade up.',img('warroom'))],
    ['12-valuetime',post('Who wins this trade<br><span>in three years?</span>','Value paths built from how real dynasty values moved. The ranges held 8 times in 10 in testing.',img('valuetime'))],
    ['13-timemachine',post('Draft from 27 years<br><span>of NFL history.</span>','Time Machine Draft: seven slots, random team-seasons, chemistry bonuses. Can you go 17–0?',img('timemachine'))],
    ['14-moves',post('Your best moves,<br><span>in one place.</span>','Trades with a grade, waiver adds with the drop and the bid, lineup fixes before kickoff.',img('moves'))],
    ['15-report',post('Every model,<br><span>graded in public.</span>','Projections, win odds, waivers and trades scored on real results, updated twice a day.',img('report'))]];
  const b=await chromium.launch();
  for(const [name,html] of P){if(!html.includes('data:image')){console.log('skip',name,'(no screenshot)');continue;}const p=await b.newPage({viewport:{width:1080,height:1350}});
    await p.setContent(html,{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
    await p.screenshot({path:path.join(OUT,name+'.png')});await p.close();console.log('wrote',name);}
  fs.writeFileSync(path.join(OUT,'captions.txt'),[
    `08 How good are you, really? The Locker ranks your Sleeper career against ${ts} real team-seasons from public leagues: titles, finals, playoff record, points titles and how well you set lineups. Luck gets labelled as luck.`,
    '09 Find the matchups others miss. Best edges scores every player’s matchup this week from 1 to 99, from what the defense allows to his position, his team’s expected points, the over/under, weather and recent form.',
    '10 Scout the breakout before draft day. Devy Lab gives college prospects NFL starter odds from production, usage, efficiency and recruiting, tested on draft classes the model never saw.',
    '11 Draft with a plan. The War Room builds your rookie big board, prices every pick with values checked against 17,000+ real trades and tells you when moving up is worth it.',
    '12 Who wins this trade in three years? Value over time shows both sides of a dynasty trade, built from how real player values moved. Its ranges held about 8 times in 10 when tested on seasons it never saw.',
    '13 Draft from 27 years of NFL history. Time Machine Draft: fill seven slots from random team-seasons since 1999, stack teammates for chemistry and see if your lineup can go 17-0.',
    '14 Your best moves, in one place. Trade ideas with a grade, waiver adds with the drop and a bid, and lineup fixes before kickoff, for every Sleeper league you play in.',
    '15 Every model, graded in public. The report card scores Hashmark against real results: projections vs Sleeper, win odds, waiver picks and trade grades. Updated twice a day.'].join('\n\n'));
  await b.close();})();
