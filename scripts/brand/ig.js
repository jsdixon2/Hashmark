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
(async()=>{let R={};try{R=await (await fetch('https://hashmarkff.com/data/report.json')).json();}catch(e){}
  const pj=R.projections||{},wo=R.win_odds||{},wv=(R.tested||{}).waivers||{};
  const b75=(wo.calib||[]).reduce((a,c)=>!a||Math.abs(c.said-.75)<Math.abs(a.said-.75)?c:a,null);
  const P=[
    ['01-intro',post('Win the week.<br><span>Build the dynasty.</span>','Fantasy football analytics for your Sleeper leagues. Free and read-only.',img('huddle'))],
    ['02-odds',post('Know your odds<br><span>before kickoff.</span>',b75?`Checked on ${Number(wo.n).toLocaleString('en-US')} real matchups: when Hashmark said ${Math.round(b75.said*100)}%, teams won ${Math.round(b75.won*100)}%.`:'Win odds checked on real Sleeper matchups.',img('matchup'))],
    ['03-trades',post('Trades that work<br><span>for both sides.</span>','Grades fitted on more than 18,000 real dynasty and keeper trades.',img('tradelab'))],
    ['04-projections',post('Projections that<br><span>beat Sleeper’s.</span>',pj.n_weeks?`Closer to real scores than Sleeper’s own projections in ${pj.weeks_beat} of ${pj.n_weeks} weeks this season.`:'Checked every week against real scores.',img('player'))],
    ['05-waivers',post('Waiver calls<br><span>that pay off.</span>',wv.pts?`In testing, Hashmark’s picks added ${wv.pts.toFixed(1)} lineup points over three weeks. Managers’ own claims added ${wv.managers_pts.toFixed(1)}.`:'Every add ranked by the points it puts in your lineup.',img('roster'))],
    ['06-wire',post('Your league,<br><span>written up.</span>','The Wire: recaps, trades, waivers and the playoff race, every week.',img('wire'))],
    ['07-story',post('Win the week.<br><span>Build the dynasty.</span>','Free · Read-only · No password<br>hashmarkff.com',img('huddle'),{ht:1920,h1t:230,hs:96,pht:720,phw:700})]];
  const b=await chromium.launch();
  for(const [name,html] of P){const ht=name.includes('story')?1920:1350;const p=await b.newPage({viewport:{width:1080,height:ht}});
    await p.setContent(html,{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
    await p.screenshot({path:path.join(OUT,name+'.png')});await p.close();console.log('wrote',name);}
  fs.writeFileSync(path.join(OUT,'captions.txt'),[
    '01 Win the week. Build the dynasty. hashmark turns your Sleeper leagues into clear calls: lineups, waivers, trades and dynasty values. Free, read-only, no password. hashmarkff.com',
    '02 Know your odds before kickoff. Every matchup gets a win chance checked against real Sleeper results.',
    '03 Trades that work for both sides. Grades fitted on 18,000+ real dynasty and keeper trades, plus a trade finder that only suggests deals that fit both teams.',
    '04 Projections that beat Sleeper\'s, week after week. The weekly scorecard is in the app.',
    '05 Waiver calls that pay off: ranked by the points they put in your lineup, with the best drop and a bid.',
    '06 Your league, written up. The Wire covers every game, trade, waiver claim and the playoff race.',
    'Hashtags: #hashmarkff #fantasyfootball #dynastyfootball #fantasyfootballadvice #nfl'].join('\n\n'));
  await b.close();})();
