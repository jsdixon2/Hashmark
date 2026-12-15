// Series look (owner 2026-12-13, "Hashmark Instagram redesign" canvas): every feed post belongs to a series with one fixed
// cover layout; one idea per cover (a name or a number readable at grid size), the detail on slides 2+.
//   Dark = weekly calls, light = proof and research, graphite = injuries/devy, orange = start here (pins).
// S.slides(series) -> [html 1080x1350]; S.toReel(out, pngs, series) -> reel.mp4 + cover.jpg (slides in a 9:16 frame);
// S.storyFrames(pngs, out) -> 1080x1920 story images (feed-style slide centred). Fonts embedded from the repo.
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');
const ROOT=path.join(__dirname,'..','..');
const f64=n=>{const p=path.join(ROOT,'fonts',n);return fs.existsSync(p)?'data:font/woff2;base64,'+fs.readFileSync(p).toString('base64'):'https://hashmarkff.com/fonts/'+n;};
const FI=f64('inter-latin-wght-normal.woff2'),FG=f64('space-grotesk-latin-wght-normal.woff2');
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const TH={dark:{bg:'#0B0B0C',fg:'#FFFFFF',mut:'#A1A1A6',line:'rgba(255,255,255,.14)',acc:'#E85A0C',accT:'#FF7A2E',mk:'#FFFFFF',card:'rgba(255,255,255,.07)',inv:'#FFFFFF'},
  graphite:{bg:'#1C1C1F',fg:'#FFFFFF',mut:'#A1A1A6',line:'rgba(255,255,255,.14)',acc:'#E85A0C',accT:'#FF7A2E',mk:'#FFFFFF',card:'rgba(255,255,255,.07)',inv:'#FFFFFF'},
  light:{bg:'#F4F1EC',fg:'#111111',mut:'#5C5C60',line:'rgba(0,0,0,.14)',acc:'#E85A0C',accT:'#B8430A',mk:'#111111',card:'rgba(0,0,0,.05)',inv:'#111111'},
  orange:{bg:'#E85A0C',fg:'#FFFFFF',mut:'rgba(255,255,255,.88)',line:'rgba(255,255,255,.38)',acc:'#111111',accT:'#111111',mk:'#FFFFFF',card:'rgba(0,0,0,.12)',inv:'#111111'}};
const SER={call:['THE CALL','dark'],startem:['START ’EM','dark'],playing:['WHO’S PLAYING','graphite'],tested:['WE TESTED IT','light'],receipts:['RECEIPTS','light'],
  throwback:['THROWBACK','dark'],breakout:['BREAKOUT WATCH','dark'],devy:['DEVY','graphite'],pin:['START HERE','orange'],record:['OUR RECORD','light'],how:['HOW TO START','dark'],
  prime:['PRIMETIME','dark'],
  nameteam:["NAME THE TEAM", "dark"],onestat:["ONE STAT", "dark"],truth:["TRUTH OR TRASH", "light"],blind:["BLIND RÉSUMÉ", "graphite"],five:["FINISH THE FIVE", "graphite"],wyr:["WOULD YOU RATHER", "light"],pain:["RANK THE PAIN", "light"],rushmore:["MOUNT RUSHMORE", "light"],confess:["CONFESSION BOOTH", "light"],twotruths:["TWO TRUTHS AND A LIE", "dark"],whohad:["WHO HAD MORE?", "dark"],nameyear:["NAME THE YEAR", "graphite"],bestfive:["BEST FIVE EVER", "graphite"],sentence:["FINISH THE SENTENCE", "light"],unpopular:["UNPOPULAR OPINIONS", "light"],budget:["$10 LINEUP", "dark"],draftback:["DRAFT IT BACK", "dark"],tellme:["TELL ME WITHOUT TELLING ME", "light"],
  guess:['GUESS THE CAREER','dark'],weird:['WEIRD BUT TRUE','graphite'],league:['THE LEAGUE','light']};
const MARK=(fg,bar)=>`<svg width="44" height="44" viewBox="10 10 80 80" aria-hidden="true"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="${fg}"/>${[[20,12.5],[66,12.5],[20,60.5],[66,60.5]].map(([x,y])=>`<rect x="${x}" y="${y}" width="14" height="27" rx="3" fill="${bar}"/>`).join('')}</svg>`;
const G=`font-family:G;font-weight:700`;
function frame(id,inner,footL,footR,tag){const [tg,th]=SER[id]||SER.call,t=TH[th];
  return `<!doctype html><html><head><meta charset="utf-8"><style>@font-face{font-family:I;font-weight:100 900;src:url(${FI}) format("woff2")}@font-face{font-family:G;font-weight:300 700;src:url(${FG}) format("woff2")}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1350px;overflow:hidden;background:${t.bg};color:${t.fg};font-family:I;font-feature-settings:"tnum"}
.wrap{width:1080px;height:1350px;padding:68px 72px 60px;display:flex;flex-direction:column}.top{display:flex;justify-content:space-between;align-items:center}
.wm{display:flex;align-items:center;gap:16px;${G};font-size:38px;letter-spacing:-.6px}.tag{font-size:24px;font-weight:800;letter-spacing:3.6px;padding:16px 26px;border-radius:999px;border:3px solid ${t.line}}
.mid{flex:1;display:flex;flex-direction:column;justify-content:center}.foot{display:flex;justify-content:space-between;align-items:center;gap:24px;font-size:26px;font-weight:600;color:${t.mut};padding-top:32px;border-top:2px solid ${t.line}}
.mut{color:${t.mut}}.acc{color:${t.accT}}h1{${G};letter-spacing:-.04em;line-height:.98}
.rw{display:flex;justify-content:space-between;align-items:center;gap:24px;padding:22px 0;border-bottom:2px solid ${t.line}}.rw:last-child{border:0}
.rw b{display:block;font-size:40px;font-weight:700;letter-spacing:-.01em}.rw small{display:block;font-size:27px;font-weight:600;color:${t.mut};margin-top:4px}
.rw.cp{padding:14px 0}.rw.cp b{font-size:34px}.rw.cp small{font-size:24px;margin-top:2px}.rw.cp .a{font-size:46px}.rw .v{display:flex;gap:30px;align-items:baseline;flex:none}.rw .a{${G};font-size:54px;color:${t.accT}}.rw .b{font-size:32px;font-weight:600;color:${t.mut};min-width:92px;text-align:right}
.ch{display:flex;justify-content:flex-end;gap:30px;font-size:22px;font-weight:800;letter-spacing:2.6px;color:${t.mut};padding-bottom:8px}
.tk{display:flex;gap:28px;align-items:flex-start;padding:26px 0;border-bottom:2px solid ${t.line}}.tk:last-child{border:0}.tk i{font-style:normal;flex:0 0 72px;height:72px;border-radius:50%;background:${t.acc};color:${th==='orange'?'#fff':'#fff'};display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:800}
.tk b{display:block;font-size:38px;font-weight:700}.tk small{display:block;font-size:29px;line-height:1.35;color:${t.mut};font-weight:500;margin-top:6px}
</style></head><body><div class="wrap"><div class="top"><div class="wm">${MARK(t.mk,th==='orange'?'#111111':'#E85A0C')}<span>hashmark</span></div><div class="tag">${esc(tag||tg)}</div></div>
<div class="mid">${inner}</div><div class="foot"><span>${footL||'hashmarkff.com'}</span><span>${footR||''}</span></div></div></body></html>`;}
const th=id=>TH[(SER[id]||SER.call)[1]];
// ---------- covers ----------
const box=(t,v,l,on)=>`<div style="flex:1;padding:34px 40px;border-radius:44px;${on?`background:${t.acc};color:#fff`:`border:3px solid ${t.line}`}"><div style="${G};font-size:116px;line-height:1;letter-spacing:-4px${on?'':`;color:${t.mut}`}">${esc(v)}</div><div style="font-size:30px;font-weight:700;margin-top:12px${on?'':`;color:${t.mut}`}">${esc(l)}</div></div>`;
const C={
  call:d=>{const t=th('call');return `<div style="font-size:40px;font-weight:600" class="mut">${esc(d.lead)}</div><h1 style="font-size:${d.name.length>15?118:140}px;margin:16px 0 44px">${esc(d.name)}</h1>
    <div style="display:flex;gap:28px">${box(t,d.ours,'Hashmark',true)}${box(t,d.theirs,'Sleeper')}</div><div style="font-size:34px;font-weight:600;margin-top:28px" class="mut">${esc(d.sub||'')}</div>`;},
  startem:d=>`<div style="font-size:40px;font-weight:600" class="mut">${esc(d.lead)}</div><h1 style="font-size:${d.name.length>15?118:140}px;margin-top:16px">${esc(d.name)}</h1>
    <div style="display:flex;align-items:baseline;gap:28px;margin-top:40px"><span class="acc" style="${G};font-size:230px;line-height:.85;letter-spacing:-10px">${esc(d.big)}</span><span style="font-size:40px;font-weight:700;line-height:1.25">${esc(d.bigLab)}<br><span class="mut">${esc(d.bigSub||'')}</span></span></div>
    ${d.why?`<div style="font-size:36px;font-weight:600;margin-top:36px" class="mut">${esc(d.why)}</div>`:''}`,
  playing:d=>{const t=th('playing');const tile=(v,l,c)=>`<div style="flex:1;padding:40px;border-radius:44px;background:${t.card}"><div style="${G};font-size:144px;line-height:.9;color:${c}">${esc(v)}</div><div style="font-size:32px;font-weight:700;margin-top:16px">${esc(l)}</div></div>`;
    return `<h1 style="font-size:108px">${esc(d.h)}</h1><div style="display:flex;gap:28px;margin-top:48px">${tile(d.q,'questionable','#FFB020')}${tile(d.d,'doubtful or out','#FF5A5F')}</div>
    ${d.top?`<div style="display:flex;justify-content:space-between;align-items:center;gap:20px;margin-top:28px;padding:32px 40px;border-radius:36px;border:3px solid ${t.line}"><span style="font-size:40px;font-weight:700">${esc(d.top.name)}<br><span class="mut" style="font-size:30px">${esc(d.top.sub)}</span></span><span style="${G};font-size:68px;text-align:right">${esc(d.top.pct)}<br><span class="mut" style="font-family:I;font-size:26px;font-weight:600">usually play</span></span></div>`:''}`;},
  tested:d=>`<h1 style="font-size:${d.h.replace(/<[^>]+>/g,'').length>34?96:112}px">${d.h}</h1><div class="acc" style="${G};font-size:${String(d.big).length>5?170:256}px;line-height:.9;letter-spacing:-10px;margin-top:40px">${esc(d.big)}</div>
    <div style="font-size:42px;line-height:1.3;font-weight:600;margin-top:24px">${esc(d.sub)}</div>`,
  receipts:d=>{const t=th('receipts');return `<div style="font-size:40px;font-weight:600" class="mut">${esc(d.lead)}</div><h1 style="font-size:120px;margin:16px 0 40px">${esc(d.h)}</h1>
    <div style="display:flex;gap:28px"><div style="flex:1;padding:36px;border-radius:40px;background:#111111;color:#fff"><div style="${G};font-size:92px;line-height:1">${esc(d.ours)}</div><div style="font-size:28px;font-weight:700;margin-top:12px">Hashmark avg miss</div></div>
    <div style="flex:1;padding:36px;border-radius:40px;border:3px solid ${t.line}"><div class="mut" style="${G};font-size:92px;line-height:1">${esc(d.theirs)}</div><div class="mut" style="font-size:28px;font-weight:700;margin-top:12px">Sleeper avg miss</div></div></div>
    <div style="font-size:36px;font-weight:700;margin-top:30px">${esc(d.season||'')}</div>`;},
  throwback:d=>`<div style="${G};font-size:300px;line-height:.85;letter-spacing:-14px;color:rgba(255,255,255,.12)">${esc(d.year)}</div><h1 style="font-size:${d.name.length>16?112:128}px;margin-top:-56px">${esc(d.name)}</h1>
    <div class="mut" style="font-size:40px;font-weight:600;margin:8px 0 32px">${esc(d.sub)}</div><div style="display:flex;align-items:baseline;gap:24px"><span class="acc" style="${G};font-size:192px;line-height:.9;letter-spacing:-8px">${esc(d.big)}</span><span style="font-size:40px;font-weight:700;line-height:1.25">${d.bigLab}</span></div>
    ${d.small?`<div class="mut" style="font-size:36px;font-weight:600;margin-top:24px">${esc(d.small)}</div>`:''}`,
  breakout:d=>{const t=th('breakout');return `<div class="mut" style="font-size:40px;font-weight:600">${esc(d.lead)}</div><h1 style="font-size:${d.name.length>15?118:132}px;margin-top:16px">${esc(d.name)}</h1><div class="mut" style="font-size:38px;font-weight:600;margin-top:12px">${esc(d.sub)}</div>
    <div style="margin-top:40px;height:36px;border-radius:18px;background:${t.card};overflow:hidden"><div style="width:${Math.round(d.p*100)}%;height:100%;background:${t.acc};border-radius:18px"></div></div>
    <div style="display:flex;align-items:baseline;gap:24px;margin-top:20px"><span style="${G};font-size:168px;line-height:.95;letter-spacing:-6px">${Math.round(d.p*100)}%</span><span style="font-size:36px;font-weight:700;line-height:1.3">${d.lab}</span></div>`;},
  devy:d=>{const t=th('devy');return `<div class="mut" style="font-size:40px;font-weight:600">${esc(d.lead)}</div><h1 style="font-size:${d.name.length>15?118:132}px;margin-top:16px">${esc(d.name)}</h1><div class="mut" style="font-size:38px;font-weight:600;margin-top:12px">${esc(d.sub)}</div>
    <div style="display:flex;gap:24px;margin-top:40px">${d.tiles.map(([v,l])=>`<div style="flex:1;padding:32px;border-radius:36px;background:${t.card}"><div style="${G};font-size:80px;line-height:1">${esc(v)}</div><div class="mut" style="font-size:28px;font-weight:700;margin-top:12px">${esc(l)}</div></div>`).join('')}</div>
    ${d.note?`<div class="acc" style="font-size:36px;font-weight:700;margin-top:28px">${esc(d.note)}</div>`:''}`;},
  pin:()=>`<h1 style="font-size:132px;letter-spacing:-5px">Your Sleeper leagues, decoded.</h1><div style="font-size:44px;line-height:1.35;font-weight:500;margin-top:44px;color:rgba(255,255,255,.88)">Who to start, who to add, which trades to make. Built for redraft, keeper and dynasty.</div>`,
  record:d=>`<div class="acc" style="font-size:30px;font-weight:800;letter-spacing:3.2px">EVERY CALL IS GRADED</div><div style="${G};font-size:208px;line-height:.9;letter-spacing:-8px;margin-top:36px">${esc(d.big)}</div>
    <div style="font-size:48px;line-height:1.3;font-weight:600;margin-top:36px">${esc(d.sub)}</div><div class="mut" style="display:flex;flex-direction:column;gap:20px;margin-top:52px;font-size:34px;font-weight:600">${d.lines.map(l=>`<span>${esc(l)}</span>`).join('')}</div>`,
  how:()=>{const t=th('how');return `<h1 style="font-size:116px">Set up in <span class="acc">10 seconds.</span></h1><div style="display:flex;flex-direction:column;gap:36px;margin-top:64px">${['Go to hashmarkff.com','Type your Sleeper username','See every move for every league'].map((s,i)=>`<div style="display:flex;gap:32px;align-items:center"><b style="width:88px;height:88px;border-radius:50%;background:${t.acc};display:flex;align-items:center;justify-content:center;font-size:40px;flex:none">${i+1}</b><span style="font-size:44px;font-weight:600">${s}</span></div>`).join('')}</div>`;},
  gen:d=>`${d.lead?`<div class="mut" style="font-size:38px;font-weight:600">${esc(d.lead)}</div>`:''}
    ${d.big?`<div class="acc" style="${G};font-size:${d.bs||(String(d.big).length>5?230:300)}px;line-height:.85;letter-spacing:-12px;margin-top:12px">${esc(d.big)}</div>`:''}
    <h1 style="font-size:${d.hs||(String(d.h).replace(/<[^>]+>/g,'').length>34?96:116)}px;margin-top:${d.big?28:14}px">${d.h}</h1>
    ${d.sub?`<div class="mut" style="font-size:40px;line-height:1.35;font-weight:500;margin-top:28px">${d.sub}</div>`:''}${d.extra||''}`,
  prime:d=>`<div class="mut" style="font-size:38px;font-weight:600">${esc(d.lead)}</div>
    <div class="acc" style="${G};font-size:${String(d.big).length>5?240:300}px;line-height:.85;letter-spacing:-12px;margin-top:14px">${esc(d.big)}</div>
    <h1 style="font-size:104px;margin-top:30px">${d.h}</h1><div class="mut" style="font-size:38px;font-weight:600;margin-top:28px">${esc(d.sub)}</div>`,
  guess:d=>`<div class="mut" style="font-size:40px;font-weight:600">${esc(d.lead)}</div>
    <div style="display:flex;align-items:center;gap:44px;margin-top:20px"><span class="acc" style="${G};font-size:400px;line-height:.8;letter-spacing:-12px">?</span><h1 style="font-size:118px">${d.h}</h1></div>
    <div style="display:flex;gap:24px;margin-top:48px">${d.tiles.map(([v,l])=>`<div style="flex:1;padding:32px;border-radius:36px;background:${th('guess').card}"><div style="${G};font-size:${v.length>6?72:84}px;line-height:1">${esc(v)}</div><div class="mut" style="font-size:28px;font-weight:700;margin-top:12px">${esc(l)}</div></div>`).join('')}</div>
    <div style="font-size:36px;font-weight:700;margin-top:32px">${esc(d.cta)}</div>`,
  weird:d=>`<div class="mut" style="font-size:40px;font-weight:600">${esc(d.lead)}</div>
    <div style="display:flex;align-items:baseline;gap:36px;margin-top:8px"><span class="acc" style="${G};font-size:${String(d.big).length>2?260:340}px;line-height:.85;letter-spacing:-14px">${esc(d.big)}</span><span style="${G};font-size:72px;line-height:1.02;letter-spacing:-2px">${d.bigLab}</span></div>
    <h1 style="font-size:${String(d.h).length>16?84:100}px;margin-top:36px">${esc(d.h)}</h1><div class="mut" style="font-size:38px;font-weight:600;margin-top:22px">${esc(d.sub)}</div>`,
  league:d=>`<h1 style="font-size:150px;letter-spacing:-6px">${esc(d.h)}</h1><div style="font-size:44px;line-height:1.35;font-weight:500;margin-top:40px" class="mut">${esc(d.sub)}</div>
    <div style="display:flex;flex-wrap:wrap;gap:18px;margin-top:52px">${d.chips.map((c,i)=>`<span style="font-size:34px;font-weight:700;padding:20px 32px;border-radius:999px;${i===0?'background:#E85A0C;color:#fff':`border:3px solid ${th('league').line}`}">${esc(c)}</span>`).join('')}</div>`,
};
// ---------- inside slides ----------
const listSlide=(s,p)=>`<div style="${G};font-size:${p.h.length>26?60:68}px;letter-spacing:-1.6px;line-height:1.05;margin-bottom:${p.sub?8:20}px">${esc(p.h)}</div>${p.sub?`<div class="mut" style="font-size:30px;font-weight:600;margin-bottom:18px">${esc(p.sub)}</div>`:''}
  ${p.colA?`<div class="ch"><span class="acc">${esc(p.colA)}</span>${p.colB?`<span style="min-width:92px;text-align:right">${esc(p.colB)}</span>`:''}</div>`:''}
  ${p.rows.slice(0,9).map(r=>`<div class="rw${p.rows.length>7?' cp':''}"><div style="min-width:0"><b>${esc(r.n)}</b>${r.m?`<small>${esc(r.m)}</small>`:''}</div><div class="v">${r.a!=null?`<span class="a">${esc(r.a)}</span>`:''}${r.b!=null?`<span class="b">${esc(r.b)}</span>`:''}</div></div>`).join('')}`;
const stepSlide=(s,p)=>`<div style="${G};font-size:72px;letter-spacing:-1.8px;line-height:1.02;margin-bottom:20px">${esc(p.h)}</div>${p.items.map((x,i)=>`<div class="tk"><i>${i+1}</i><div><b>${esc(x[0])}</b>${x[1]?`<small>${esc(x[1])}</small>`:''}</div></div>`).join('')}`;
const textSlide=(s,p)=>`<div style="${G};font-size:72px;letter-spacing:-1.8px;line-height:1.02;margin-bottom:32px">${esc(p.h)}</div><div style="font-size:40px;line-height:1.45;font-weight:500">${p.html||esc(p.text)}</div>`;
// series = {id, cover:{...}, footL, footR, slides:[{type:'list'|'steps'|'text', ...}]}
function slides(S){const n=1+(S.slides||[]).length;const out=[frame(S.id,(C[S.id]||C.gen)(S.cover),S.footL,S.footR||(n>1?`1 / ${n}`:''),S.tag)];
  (S.slides||[]).forEach((p,i)=>{const body=p.type==='steps'?stepSlide(S.id,p):p.type==='text'?textSlide(S.id,p):listSlide(S.id,p);
    out.push(frame(S.id,`<div class="box">${body}</div>`,p.foot||S.footL,`${i+2} / ${n}`,S.tag));});return out;}
// ---------- reel + story frames (ffmpeg, Playwright) ----------
function bgOf(id){return th(id).bg;}
async function endCard(b,id,file){const t=th(id);const pg=await b.newPage({viewport:{width:1080,height:1920}});
  await pg.setContent(`<!doctype html><html><head><style>@font-face{font-family:I;src:url(${FI})}@font-face{font-family:G;font-weight:300 700;src:url(${FG})}*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;background:${t.bg};color:${t.fg};font-family:I;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:44px;text-align:center}</style></head><body>
  <div style="display:flex;align-items:center;gap:28px;${G};font-size:120px;letter-spacing:-4px">${MARK(t.mk,'#E85A0C').replace(/width="44" height="44"/,'width="128" height="128"')}hashmark</div>
  <div style="${G};font-size:58px;line-height:1.2">Win the week.<br><span style="color:${t.accT}">Build the dynasty.</span></div>
  <div style="margin-top:40px;padding:34px 72px;border-radius:999px;background:#E85A0C;color:#fff;font-size:52px;font-weight:700">hashmarkff.com</div>
  <div style="font-size:40px;font-weight:600;color:${t.mut}">📌 Save this · free for your Sleeper leagues</div></body></html>`,{waitUntil:'load'});
  await pg.evaluate(()=>document.fonts.ready);await pg.screenshot({path:file});await pg.close();}
// slide PNG (1080x1350) centred on a 1080x1920 canvas in the series colour
async function pad(b,png,id,file,type='png'){const pg=await b.newPage({viewport:{width:1080,height:1920}});
  await pg.setContent(`<html><body style="margin:0;width:1080px;height:1920px;background:${bgOf(id)};display:flex;align-items:center"><img src="data:image/png;base64,${fs.readFileSync(png).toString('base64')}" style="width:1080px;height:1350px;display:block"></body></html>`);
  await pg.screenshot(type==='jpeg'?{path:file,type:'jpeg',quality:92}:{path:file});await pg.close();}
async function toReel(b,out,pngs,S){const dir=path.join(out,'reelf');fs.mkdirSync(dir,{recursive:true});const fr=[],dur=[];
  for(const [i,p] of pngs.entries()){const f=path.join(dir,`${i}.png`);await pad(b,p,S.id,f);fr.push(f);const sl=(S.slides||[])[i-1];
    dur.push(i===0?4.5:sl&&sl.type==='list'?Math.min(10,3.2+.55*Math.min(8,sl.rows.length)):sl&&sl.type==='steps'?Math.min(10,3+1.2*sl.items.length):6);}
  const ec=path.join(dir,'end.png');await endCard(b,S.id,ec);fr.push(ec);dur.push(3);
  await pad(b,pngs[0],S.id,path.join(out,'cover.jpg'),'jpeg');
  const X=.4,args=['-y','-v','error'];fr.forEach((f,i)=>args.push('-loop','1','-t',String(dur[i]+X),'-i',f));
  args.push('-f','lavfi','-t','60','-i','anullsrc=r=44100:cl=stereo');
  let fc='',last='[0:v]',off=0;for(let i=1;i<fr.length;i++){off+=dur[i-1];fc+=`${last}[${i}:v]xfade=transition=fade:duration=${X}:offset=${off.toFixed(2)}[x${i}];`;last=`[x${i}]`;}
  fc+=`${last}format=yuv420p[v]`;const total=dur.reduce((a,b)=>a+b,0)+X;
  args.push('-filter_complex',fc,'-map','[v]','-map',`${fr.length}:a`,'-t',total.toFixed(2),'-r','30','-c:v','libx264','-preset','veryfast','-crf','20','-c:a','aac','-shortest','-movflags','+faststart',path.join(out,'reel.mp4'));
  execFileSync('ffmpeg',args,{stdio:'inherit'});return {seconds:total};}
async function storyFrames(b,out,pngs,id='dark',max=6){const files=[];for(const [i,p] of pngs.slice(0,max).entries()){const f=path.join(out,`s${i+1}.png`);await pad(b,p,id in SER?id:'call',f);files.push(f);}return files;}
module.exports={slides,toReel,storyFrames,pad,SER,TH,esc};
