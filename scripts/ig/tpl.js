// Instagram slide template v2 (owner 2026-12-10, "We keep score" redesign): series badge + week top row, one idea per slide,
// headline that states the finding, definitions on the slide, footer with the logo, hashmarkff.com and the page number.
// Charts are plain HTML/SVG: weekly bars (start at 0), dumbbells (projection -> real score), calibration dots, split bars.
const fs=require('fs'),path=require('path');const ROOT=path.join(__dirname,'..','..');
const f64=n=>{const p=path.join(ROOT,'fonts',n);return fs.existsSync(p)?'data:font/woff2;base64,'+fs.readFileSync(p).toString('base64'):'https://hashmarkff.com/fonts/'+n;};
const FI=f64('inter-latin-wght-normal.woff2'),FG=f64('space-grotesk-latin-wght-normal.woff2');
const LOGO=`<svg viewBox="10 10 80 80" width="44" height="44"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="#F2F1EC"/><rect x="20" y="12.5" width="14" height="27" rx="3" fill="#FF6B1A"/><rect x="66" y="12.5" width="14" height="27" rx="3" fill="#FF6B1A"/><rect x="20" y="60.5" width="14" height="27" rx="3" fill="#FF6B1A"/><rect x="66" y="60.5" width="14" height="27" rx="3" fill="#FF6B1A"/></svg>`;
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const SERIES='We keep score';
const CSS=`@font-face{font-family:I;src:url(${FI}) format('woff2');font-weight:100 900}@font-face{font-family:G;src:url(${FG}) format('woff2');font-weight:300 700}
*{box-sizing:border-box;margin:0;padding:0}body{width:1080px;height:1350px;background:#0B0C0E;color:#F5F5F7;font-family:I;overflow:hidden;position:relative;font-feature-settings:"tnum"}
.glow{position:absolute;right:-260px;top:-260px;width:760px;height:760px;border-radius:50%;background:radial-gradient(circle,rgba(255,107,26,.16),rgba(255,107,26,0) 65%)}
.top{position:absolute;left:72px;right:72px;top:64px;display:flex;align-items:center;justify-content:space-between}
.badge{display:flex;align-items:center;gap:12px;font:800 24px I;letter-spacing:.14em;text-transform:uppercase;color:#FF7A2E}.badge i{width:12px;height:12px;border-radius:3px;background:#FF7A2E;box-shadow:0 0 18px rgba(255,122,46,.7)}
.wk{font:600 26px I;color:#8E8E93}
.foot{position:absolute;left:72px;right:72px;bottom:56px;display:flex;align-items:center;justify-content:space-between;font:600 24px I;color:#6E6E73}
.foot .b{display:flex;align-items:center;gap:12px;color:#C7C7CC;font:700 28px G;letter-spacing:-.02em}.foot .pg{margin-left:22px;color:#4A4C52}
h1{font:700 80px/1.03 G;letter-spacing:-.035em}h1 em{font-style:normal;color:#FF7A2E}
.sub{font:500 32px/1.38 I;color:#A1A1A6;margin-top:20px}.sub b{color:#F5F5F7}
.main{position:absolute;left:72px;right:72px;top:150px}
.card{background:#141518;border:1px solid #23252A;border-radius:32px;padding:34px 38px}
.k{font:700 22px I;letter-spacing:.1em;text-transform:uppercase;color:#8E8E93}
.def{background:#141518;border-radius:24px;padding:24px 30px;font:500 27px/1.42 I;color:#A1A1A6}.def b{color:#F5F5F7}
.dot{display:inline-block;width:18px;height:18px;border-radius:5px;vertical-align:-2px;margin-right:10px}.h{background:#FF7A2E}.s{background:#5C5F68}
.lg{display:flex;gap:30px;font:600 26px I;color:#A1A1A6}.lg .me{color:#F5F5F7}
table{width:100%;border-collapse:collapse}th{font:700 21px I;letter-spacing:.08em;text-transform:uppercase;color:#8E8E93;text-align:left;padding:0 0 16px}
td{font:600 32px I;padding:20px 0;border-top:1px solid #23252A;vertical-align:middle}td.n,th.n{text-align:right}td small{display:block;font:500 23px I;color:#8E8E93;margin-top:6px}`;
// o: {badge, wk, pg, body, css}
const page=o=>`<!doctype html><html><head><meta charset="utf-8"><style>${CSS}${o.css||''}</style></head><body><div class="glow"></div>
<div class="top"><div class="badge"><i></i>${esc(o.badge||SERIES)}</div><div class="wk">${esc(o.wk||'')}</div></div><div class="main">${o.body}</div>
<div class="foot"><div class="b">${LOGO}hashmark</div><div>hashmarkff.com${o.pg?`<span class="pg">${esc(o.pg)}</span>`:''}</div></div></body></html>`;
// weekly bars: rows [{w, hm, sl}] -> both bars from 0, gap on the right ("0.14 closer" / "0.05 behind")
function weekBars(rows,{max}={}){const M=max||Math.max(...rows.map(r=>Math.max(r.hm,r.sl)))*1.08,X=v=>Math.round(v/M*430);
  const h=rows.length>6?22:34,gap=rows.length>6?14:26;
  return rows.map(r=>{const d=+(r.sl.toFixed(2)-r.hm.toFixed(2)).toFixed(2),won=d>0;/* gap from the rounded numbers shown, so readers can check it */return `<div style="display:grid;grid-template-columns:150px 1fr 150px;align-items:center;gap:20px;margin-bottom:${gap}px">
  <div style="font:700 ${rows.length>6?26:30}px I">Week ${r.w}</div><div>
   <div style="display:flex;align-items:center;gap:16px"><div style="height:${h}px;width:${X(r.hm)}px;border-radius:9px;background:linear-gradient(90deg,#E85A0C,#FF7A2E)"></div><b style="font:700 ${rows.length>6?24:28}px I">${r.hm.toFixed(2)}</b></div>
   <div style="display:flex;align-items:center;gap:16px;margin-top:${rows.length>6?6:10}px"><div style="height:${h}px;width:${X(r.sl)}px;border-radius:9px;background:#3A3D45"></div><span style="font:600 ${rows.length>6?24:28}px I;color:#A1A1A6">${r.sl.toFixed(2)}</span></div></div>
  <div style="text-align:right"><div style="font:700 ${rows.length>6?28:32}px G;color:${won?'#FF7A2E':'#8E8E93'}">${Math.abs(d).toFixed(2)}</div><div style="font:600 20px I;color:#8E8E93">${won?'closer':'behind'}</div></div></div>`;}).join('');}
// dumbbell rows [{name, sub, p (projection), a (actual)}] on a 0..top axis, 560px wide
function dumbbell(rows,top=30){const sx=v=>Math.round(Math.max(0,Math.min(top,v))/top*560);
  return rows.map(d=>{const a=sx(d.p),b=sx(d.a),l=Math.min(a,b),w=Math.abs(a-b),up=d.a>=d.p;
  return `<div style="display:grid;grid-template-columns:330px 1fr;align-items:center;height:70px;border-top:1px solid #23252A">
  <div style="min-width:0"><div style="font:700 29px I;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(d.name)}</div><div style="font:500 22px I;color:#8E8E93">${esc(d.sub)}</div></div>
  <div style="position:relative;height:40px"><div style="position:absolute;left:0;right:0;top:19px;height:2px;background:#1E2024"></div>
   <div style="position:absolute;left:${l}px;width:${w}px;top:16px;height:8px;border-radius:4px;background:${up?'rgba(52,199,123,.55)':'rgba(255,69,58,.5)'}"></div>
   <div style="position:absolute;left:${a-13}px;top:7px;width:26px;height:26px;border-radius:13px;border:4px solid #8E8E93;background:#0B0C0E"></div>
   <div style="position:absolute;left:${b-15}px;top:5px;width:30px;height:30px;border-radius:15px;background:${up?'#34C77B':'#FF453A'}"></div>
   <div style="position:absolute;left:${up?b+22:b-92}px;top:2px;width:70px;text-align:${up?'left':'right'};font:700 26px I">${d.a.toFixed(1)}</div></div></div>`;}).join('')+
  `<div style="display:grid;grid-template-columns:330px 1fr;font:500 21px I;color:#6E6E73;border-top:1px solid #23252A;padding-top:10px"><div>half-PPR points</div><div style="display:flex;justify-content:space-between">${[0,1,2,3].map(i=>`<span>${Math.round(top*i/3)}</span>`).join('')}</div></div>`;}
const dumbLegend=`<div style="display:flex;gap:26px;font:600 24px I;color:#A1A1A6"><span><span style="display:inline-block;width:20px;height:20px;border-radius:10px;border:4px solid #8E8E93;vertical-align:-3px;margin-right:8px"></span>our projection</span><span><span style="display:inline-block;width:20px;height:20px;border-radius:10px;background:#34C77B;vertical-align:-3px;margin-right:8px"></span>beat it</span><span><span style="display:inline-block;width:20px;height:20px;border-radius:10px;background:#FF453A;vertical-align:-3px;margin-right:8px"></span>fell short</span></div>`;
// calibration: bins [{said, won}] -> svg, the bin nearest `hi` highlighted
function calib(bins,hi){const P=v=>Math.round(v*600);let best=bins[0];for(const b of bins)if(Math.abs(b.said-hi)<Math.abs(best.said-hi))best=b;
  return `<svg width="600" height="580" viewBox="-70 -20 690 680">
   ${[0,25,50,75,100].map(v=>`<line x1="0" x2="600" y1="${600-P(v/100)}" y2="${600-P(v/100)}" stroke="#23252A" stroke-width="2"/><text x="-16" y="${608-P(v/100)}" fill="#6E6E73" font-family="I" font-size="22" font-weight="600" text-anchor="end">${v}%</text><text x="${P(v/100)}" y="640" fill="#6E6E73" font-family="I" font-size="22" font-weight="600" text-anchor="middle">${v}%</text>`).join('')}
   <line x1="0" y1="600" x2="600" y2="0" stroke="#5C5F68" stroke-width="3" stroke-dasharray="10 10"/>
   <text x="250" y="300" fill="#8E8E93" font-family="I" font-size="22" font-weight="600" transform="rotate(-45 250 300)">perfect match line</text>
   ${bins.map(c=>`<circle cx="${P(c.said)}" cy="${600-P(c.won)}" r="${c===best?17:12}" fill="#FF7A2E" ${c===best?'stroke="#fff" stroke-width="4"':''}/>`).join('')}
   <text x="${P(best.said)-24}" y="${600-P(best.won)-30}" fill="#F5F5F7" font-family="I" font-size="24" font-weight="700" text-anchor="end">said ${Math.round(best.said*100)}% · won ${Math.round(best.won*100)}%</text></svg>`;}
// split bars for games [{a, h, p (home win chance)}]
function splitBars(G){const rh=Math.min(56,Math.floor(760/G.length));return G.map(g=>{const pa=Math.round((1-g.p)*100),ph=100-pa,fa=pa>ph;
  return `<div style="display:grid;grid-template-columns:96px 1fr 104px;align-items:center;gap:16px;height:${rh}px">
  <div style="font:${fa?800:600} 27px I;color:${fa?'#F5F5F7':'#8E8E93'}">${esc(g.a)}</div>
  <div style="display:flex;height:30px;border-radius:9px;overflow:hidden;font:700 20px I"><div style="width:${pa}%;min-width:64px;background:${fa?'#FF7A2E':'#2A2C31'};color:${fa?'#0B0C0E':'#A1A1A6'};display:flex;align-items:center;padding-left:12px">${pa}%</div><div style="width:${ph}%;min-width:64px;background:${fa?'#2A2C31':'#FF7A2E'};color:${fa?'#A1A1A6':'#0B0C0E'};display:flex;align-items:center;justify-content:flex-end;padding-right:12px">${ph}%</div></div>
  <div style="font:${fa?600:800} 27px I;color:${fa?'#8E8E93':'#F5F5F7'};text-align:right">@${esc(g.h)}</div></div>`;}).join('');}
const TAGS2='#hashmarkff #fantasyfootball #fantasyfootballadvice #dynastyfootball #nfl';
module.exports={page,weekBars,dumbbell,dumbLegend,calib,splitBars,esc,SERIES,TAGS2};
