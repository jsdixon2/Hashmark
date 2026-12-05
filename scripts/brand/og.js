// Link-preview image (og.png, 1200x630) for hashmarkff.com. Run from the repo with the site served on :8765:
//   python3 -m http.server 8765 & node scripts/brand/og.js
const {chromium}=require('playwright');
const MARK=`<svg viewBox="10 10 80 80" width="64" height="64"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="#F5F5F7"/><rect x="20" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="20" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/></svg>`;
const html=`<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:100 900;src:url(/fonts/inter-latin-wght-normal.woff2) format("woff2")}
*{box-sizing:border-box;margin:0}body{width:1200px;height:630px;overflow:hidden;background:#06070A;font-family:Inter;color:#F5F5F7;position:relative}
.glow{position:absolute;inset:0;background:radial-gradient(60% 70% at 10% 0%,rgba(232,90,12,.30),transparent 60%),radial-gradient(50% 60% at 95% 100%,rgba(232,90,12,.14),transparent 60%)}
.l{position:absolute;left:80px;top:96px;width:560px}.wm{display:flex;align-items:center;gap:16px;font-weight:750;font-size:56px;letter-spacing:-.035em}
h1{margin-top:58px;font-size:70px;line-height:1.02;font-weight:800;letter-spacing:-.04em}h1 span{color:#FF7A2E}
p{margin-top:28px;font-size:24px;line-height:1.4;color:#A1A1A6;font-weight:500}
.r{position:absolute;right:70px;top:70px;width:440px;display:flex;flex-direction:column;gap:18px}
.c{background:#121316;border:1px solid #26272c;border-radius:26px;padding:22px 26px;box-shadow:0 20px 50px rgba(0,0,0,.45)}
.k{font-size:15px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#8E8E93}.v{font-size:42px;font-weight:800;letter-spacing:-.03em;margin-top:6px}
.bar{height:12px;border-radius:8px;background:#26272c;margin-top:14px;overflow:hidden}.bar i{display:block;height:100%;width:72%;border-radius:8px;background:linear-gradient(90deg,#E85A0C,#FF9A52)}
.row{display:flex;align-items:baseline;justify-content:space-between}.g{font-size:46px;font-weight:850;color:#FF7A2E}.s{font-size:20px;color:#A1A1A6;font-weight:600}
.c2{margin-left:40px}.c3{margin-right:40px}</style></head><body><div class="glow"></div>
<div class="l"><div class="wm">${MARK}hashmark</div><h1>Win the week.<br><span>Build the dynasty.</span></h1><p>Fantasy football analytics for your Sleeper leagues, tested on real games.</p></div>
<div class="r"><div class="c"><div class="k">Win chance</div><div class="row"><div class="v">72%</div><div class="s">proj 128.4 – 113.9</div></div><div class="bar"><i></i></div></div>
<div class="c c2"><div class="k">Trade grade</div><div class="row"><div class="g">A−</div><div class="s">Do it. +11% value</div></div></div>
<div class="c c3"><div class="k">Waiver pick</div><div class="row"><div class="v">+18.6</div><div class="s">lineup pts, 4 wks</div></div></div></div></body></html>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1200,height:630}});
await p.route('http://localhost:8765/og-src.html',r=>r.fulfill({status:200,contentType:'text/html',body:html}));
await p.goto('http://localhost:8765/og-src.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(300);
await p.screenshot({path:'og.png'});await b.close();console.log('og.png written');})();
