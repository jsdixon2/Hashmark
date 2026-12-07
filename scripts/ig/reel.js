// Reel from a carousel (owner 2026-12-06): animates the post's own slide HTML (<dir>/1.html, 2.html, ...) into a 1080x1920
// H.264 video: each slide is laid out for 9:16 in the Reels safe area, its parts slide in one after another, bars fill,
// numbers count up;
// an end card closes it. Frames are rendered one by one at fixed times (no screen recording), so the video is exact.
//   node scripts/ig/reel.js <dir>      -> <dir>/reel.mp4 (+ prints duration); needs ffmpeg
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');const {chromium}=require('playwright');
const DIR=process.argv[2];const FPS=30,S=.8,X=Math.round((1080-1080*S)/2),Y=260;
// Owner 2026-12-06: the scaled-down slide was too small and too fast. Slides with a .box are now laid out natively for
// 9:16 at full size inside the Reels safe area: phones crop ~100 px off each side of the video, the top ~240 px sits
// under the Reels header and the like/comment buttons cover the right edge of the lower half, so the box keeps
// x 96..920 and ends by y 1560 (shrunk to fit if needed); text is ~30-45% larger than the feed slide. Each slide holds 3 s + 0.75 s per row (6-12 s); a progress bar shows where you are.
const REELCSS=`body{width:1080px!important;height:1920px!important}.top{display:none!important}
.ey{top:262px!important;left:118px!important;right:118px!important;font-size:30px!important}
h1{top:306px!important;left:118px!important;right:118px!important;font-size:86px!important;line-height:1.02!important}
.box{top:var(--bt,560px)!important;left:110px!important;right:160px!important;transform-origin:50% 0;padding:18px 34px!important}
.foot{bottom:auto!important;top:var(--ft,1500px)!important;left:118px!important;right:170px!important;font-size:28px!important}
.box{height:auto!important;bottom:auto!important}.ey{line-height:1.25!important;white-space:normal!important}
.rw{height:auto!important;min-height:108px;padding:14px 0!important}.rw b{font-size:38px!important}.rw{gap:36px!important}.rw>div:first-child{min-width:0}.rw small{font-size:25px!important;max-width:580px!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;line-height:1.3!important}
.rw .n em,.rw em{font-size:44px!important}.rw .n span,.rw span{font-size:22px!important}.hd2{font-size:27px!important}
.cv{font-size:38px!important;padding:24px 0!important}.tk{font-size:36px!important}.tk i{flex:0 0 60px!important;height:60px!important}.hw{font-size:36px!important}
.big{font-size:200px!important}.bigs{font-size:36px!important}.chips span{font-size:27px!important}.note{font-size:27px!important}
.br{grid-template-columns:1fr 210px 120px!important;padding:24px 0!important}.bl b{font-size:33px!important}.bl small{font-size:24px!important}.br em{font-size:40px!important}
.kp b{font-size:64px!important}.kp small{font-size:24px!important}`;
const slides=fs.readdirSync(DIR).filter(f=>/^\d+\.html$/.test(f)).sort((a,b)=>parseInt(a)-parseInt(b)).map(f=>fs.readFileSync(path.join(DIR,f),'utf8'));
if(!slides.length){console.error('no slide html in',DIR);process.exit(1);}
const FR=path.join(DIR,'frames');fs.rmSync(FR,{recursive:true,force:true});fs.mkdirSync(FR);
const FONTF=path.join(__dirname,'..','..','fonts','inter-latin-wght-normal.woff2');const FONT=fs.existsSync(FONTF)?`@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,${fs.readFileSync(FONTF).toString('base64')}) format("woff2")}`:'';
const SHELL=`<!doctype html><html><head><meta charset="utf-8"><style>${FONT}*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;background:#06070A;overflow:hidden;position:relative;font-family:Inter,system-ui,sans-serif;color:#F5F5F7}
.g{position:absolute;inset:0;background:radial-gradient(60% 30% at 50% 100%,rgba(232,90,12,.25),transparent 70%),radial-gradient(50% 25% at 0% 0%,rgba(232,90,12,.15),transparent 70%)}
#f{position:absolute;border:0}#f.full{left:0;top:0;width:1080px;height:1920px}#f.fit{left:${X}px;top:${Y}px;width:1080px;height:1350px;transform:scale(${S});transform-origin:0 0;border-radius:40px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
#dots{position:absolute;top:214px;left:96px;right:96px;display:flex;gap:8px;z-index:2}#dots i{flex:1;height:6px;border-radius:3px;background:#2C2D33;overflow:hidden}#dots i b{display:block;height:100%;width:0;background:#FF7A2E}
#end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;opacity:0}#end b{font-size:120px;font-weight:800;letter-spacing:-.05em}#end p{font-size:42px;font-weight:700;color:#FF7A2E}#end small{font-size:32px;color:#8E8E93;font-weight:600}
</style></head><body><div class="g"></div><iframe id="f"></iframe><div id="dots">${slides.map(()=>'<i><b></b></i>').join('')}</div>
<div id="end"><b>hashmark</b><p>Win the week. Build the dynasty.</p><small>Free for your Sleeper leagues · link in bio</small></div></body></html>`;
// runs inside the page: prepare a slide's animation targets, then pose it at time t (seconds)
function prep(){const d=document.getElementById('f').contentDocument;const q=s=>[...d.querySelectorAll(s)];
  const items=q('.rw,.sr,.cv,.br,.tk,.kp>div,.chips span,.hd2,.big,.bigs,.hw,.note').filter(e=>!e.parentElement.closest('.rw,.sr,.cv,.br,.tk,.kp>div'));
  const num=/^([+−-]?)([\d,]*\.?\d+)(%?)$/;const nums=q('em,.big,.kp b,.n em').map(e=>{const m=e.textContent.trim().match(num);if(!m)return null;
    const dec=(m[2].split('.')[1]||'').length;return {e,sign:m[1],v:parseFloat(m[2].replace(/,/g,'')),dec,pct:m[3],comma:/,/.test(m[2]),it:items.findIndex(i=>i.contains(e))};}).filter(Boolean);
  const bars=q('.bt i').map(e=>({e,w:e.style.width,it:items.findIndex(i=>i.contains(e))}));
  // native layout: box right under the headline, shrunk only if it would run past y 1480; footnote under the box or hidden
  let bs=1;const bx=d.querySelector('.box'),h=d.querySelector('h1'),ft=d.querySelector('.foot');
  // owner 2026-12-07: a row's detail line only breaks between its " · " pieces, never inside one ("Hashmark closer" stays together)
  if(d.body.dataset.reel)for(const sm of d.querySelectorAll('.rw small')){if(sm.children.length)continue;const parts=sm.textContent.split(' · ');if(parts.length<2)continue;
    const last=/^(Hashmark|Sleeper) closer$/.test(parts[parts.length-1])?parts.pop():null;   // the verdict always gets its own line (owner 2026-12-07)
    sm.innerHTML=parts.map(t=>`<span style="white-space:nowrap">${t.replace(/&/g,'&amp;').replace(/</g,'&lt;')}</span>`).join(' · ')+(last?`<br><span style="white-space:nowrap">${last}</span>`:'');}
  if(ft&&d.body.dataset.reel)ft.innerHTML=ft.innerHTML.replace(/\s*Swipe[^.→]*(→|\.)?/g,'').trim();
  // owner 2026-12-07: a long eyebrow wrapped onto the headline; the headline now starts under the eyebrow's last line
  const ey=d.querySelector('.ey');if(ey&&h&&d.body.dataset.reel){const eb=ey.getBoundingClientRect().bottom;if(h.getBoundingClientRect().top<eb+16)h.style.setProperty('top',(eb+18)+'px','important');}
  if(bx&&d.body.dataset.reel){const hb=h?h.getBoundingClientRect().bottom:500;d.documentElement.style.setProperty('--bt',(hb+44)+'px');
    const r=bx.getBoundingClientRect();if(r.bottom>1560)bs=Math.max(.6,(1560-r.top)/r.height);const bot=r.top+r.height*bs;
    if(ft){d.documentElement.style.setProperty('--ft',(bot+30)+'px');if(bot+30+ft.getBoundingClientRect().height>1640)ft.style.display='none';}}
  window.A={d,ey:q('.ey'),h1:q('h1'),box:q('.box'),foot:q('.foot'),items,nums,bars,bs};return items.length;}
function pose(t,dur){const A=window.A,cl=x=>Math.max(0,Math.min(1,x)),ease=x=>1-Math.pow(1-cl(x),3);
  const mv=(els,st,du,dx,dy,sc)=>{const p=ease((t-st)/du);for(const e of els){e.style.opacity=p;e.style.transform=`translate(${dx*(1-p)}px,${dy*(1-p)}px)${sc&&sc!==1?` scale(${sc})`:''}`;}};
  mv(A.ey,.05,.4,0,20);mv(A.h1,.15,.5,0,34);mv(A.box,.4,.45,0,40,A.bs);mv(A.foot,1.4,.5,0,0);const st=i=>.8+i*.22;
  const dl=document.querySelectorAll('#dots i b');if(dl[window.SI])dl[window.SI].style.width=(cl(t/dur)*100)+'%';
  A.items.forEach((e,i)=>mv([e],st(i),.4,40,0));
  for(const b of A.bars){const p=ease((t-st(Math.max(0,b.it))-.1)/.7);b.e.style.width=`calc(${b.w} * ${p})`;}
  for(const n of A.nums){const p=ease((t-(n.it>=0?st(n.it):.5))/.8);let v=(n.v*p).toFixed(n.dec);if(n.comma)v=Number(v).toLocaleString('en-US',{minimumFractionDigits:n.dec,maximumFractionDigits:n.dec});n.e.textContent=n.sign+v+n.pct;}
  document.getElementById('f').style.opacity=t>dur-.25?cl((dur-t)/.25):cl(t/.2);}
// Cover image (owner 2026-12-06: reels showed as black tiles on the Reels tab): <dir>/cover.jpg, 1080x1920, everything that
// matters inside the middle 1080x1440 (the profile grid crops reels to 3:4). Logo, what the post is (from its key), the
// post's title and its first headline.
const KL={proj:'Projections',receipts:'Receipts',reportcard:'Report card',playoffs:'Playoff schedules',spotlight:'Spotlight',devy:'Devy spotlight',nflresults:'NFL results',research:'Research',injuries:'Injury report',
  lineup:'Lineups',lgrade:'Lineup grades',streamers:'Streamers',sunday:'Gameday',early:'Early slate',recap:'Slate recap',breakout:'Breakouts',
  matchups:'Matchups',edges:'Edges',scorecard:'Scorecard',picks:'NFL picks',power:'Power rankings',buysell:'Buy low · sell high',twins:'Historical twins',redraft:'Rookie re-draft',ask:'You ask, we test'};
async function cover(){let P={};try{P=JSON.parse(fs.readFileSync(path.join(DIR,'post.json'),'utf8'));}catch(e){}
  const kind=String(P.key||'').split('-')[0],lab=KL[kind]||'Hashmark';const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
  const title=String(P.title||lab).replace(/^Story:\s*/,'');const h=(slides[0].match(/<h1[^>]*>([\s\S]*?)<\/h1>/)||[])[1]||'';
  const sub=h.replace(/<br\s*\/?>/g,' ').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();const ts=title.length>22?118:title.length>14?140:160;
  const MARK=`<svg viewBox="10 10 80 80" width="92" height="92"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="#F5F5F7"/><rect x="20" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="20" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/></svg>`;
  const html=`<!doctype html><html><head><meta charset="utf-8"><style>${FONT}*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;background:#06070A;overflow:hidden;position:relative;font-family:Inter,system-ui,sans-serif;color:#F5F5F7}
   .g{position:absolute;inset:0;background:radial-gradient(70% 34% at 50% 108%,rgba(232,90,12,.42),transparent 70%),radial-gradient(55% 26% at 0% 12%,rgba(232,90,12,.2),transparent 70%)}
   .in{position:absolute;left:96px;right:96px;top:300px;bottom:300px;display:flex;flex-direction:column;justify-content:center}
   .lg{display:flex;align-items:center;gap:22px;font-size:66px;font-weight:800;letter-spacing:-.04em;margin-bottom:96px}
   .ey{display:inline-block;align-self:flex-start;font-size:34px;font-weight:800;letter-spacing:.14em;text-transform:uppercase;color:#FF7A2E;border:3px solid rgba(255,122,46,.5);border-radius:999px;padding:14px 30px;margin-bottom:44px}
   h1{font-size:${ts}px;line-height:.98;font-weight:800;letter-spacing:-.045em}.sub{margin-top:48px;font-size:50px;line-height:1.2;font-weight:700;color:#A1A1A6;letter-spacing:-.02em}
   .bar{width:140px;height:12px;border-radius:6px;background:linear-gradient(90deg,#B8430A,#FF7A2E);margin-top:60px}.ft{position:absolute;left:96px;bottom:330px;font-size:32px;color:#8E8E93;font-weight:600}</style></head>
   <body><div class="g"></div><div class="in"><div class="lg">${MARK}hashmark</div><div class="ey">${esc(lab)}</div><h1>${esc(title)}</h1>${sub&&sub.toLowerCase()!==title.toLowerCase()?`<div class="sub">${esc(sub)}</div>`:''}<div class="bar"></div></div></body></html>`;
  const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});await pg.setContent(html);await pg.evaluate(()=>document.fonts.ready);
  // keep the text block inside the 3:4 crop: shrink the title until it fits
  await pg.evaluate(()=>{const i=document.querySelector('.in'),h=document.querySelector('h1');let s=parseFloat(getComputedStyle(h).fontSize);while(i.scrollHeight>i.clientHeight&&s>70){s-=6;h.style.fontSize=s+'px';}});
  await pg.screenshot({path:path.join(DIR,'cover.jpg'),type:'jpeg',quality:92});await b.close();
  if(process.env.IG_TEST==='1')console.log('COVERB64 '+fs.readFileSync(path.join(DIR,'cover.jpg')).toString('base64'));}
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});await pg.setContent(SHELL);await pg.addScriptTag({content:prep.toString()+'\n'+pose.toString()});let fr=0,total=0;
  const shot=async()=>{await pg.screenshot({path:path.join(FR,String(fr++).padStart(5,'0')+'.jpg'),type:'jpeg',quality:90});};
  for(const [i,h0] of slides.entries()){const nat=/class="box"/.test(h0);const h=nat?h0.replace('</style>',REELCSS+'</style>').replace('<body>','<body data-reel="1">'):h0;
    await pg.evaluate(([h,i,nat])=>new Promise(r=>{const f=document.getElementById('f');f.className=nat?'full':'fit';f.onload=()=>r();f.srcdoc=h;window.SI=i;
      document.querySelectorAll('#dots i b').forEach((d,j)=>d.style.width=j<i?'100%':'0');}),[h,i,nat]);
    await pg.evaluate(()=>document.getElementById('f').contentDocument.fonts.ready);await pg.waitForTimeout(150);
    const n=await pg.evaluate(()=>prep());const dur=i===0?Math.max(5,3+n*.5):Math.min(12,Math.max(6,3+n*.75));total+=dur;
    for(let k=0;k<Math.round(dur*FPS);k++){await pg.evaluate(([t,d])=>pose(t,d),[k/FPS,dur]);await shot();}}
  // end card
  await pg.evaluate(()=>{document.getElementById('f').style.opacity=0;document.getElementById('dots').style.opacity=0;});
  for(let k=0;k<Math.round(2.5*FPS);k++){await pg.evaluate(p=>{const e=document.getElementById('end');e.style.opacity=p;e.style.transform=`scale(${.96+.04*p})`;},Math.min(1,k/(.4*FPS)));await shot();}
  total+=2.5;await b.close();
  execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(FPS),'-i',path.join(FR,'%05d.jpg'),'-f','lavfi','-i','anullsrc=channel_layout=stereo:sample_rate=48000',
    '-shortest','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-r',String(FPS),'-c:a','aac','-b:a','128k','-movflags','+faststart',path.join(DIR,'reel.mp4')]);
  await cover();const mb=fs.statSync(path.join(DIR,'reel.mp4')).size/1e6;console.log(`reel ${path.join(DIR,'reel.mp4')} ${total.toFixed(1)} s, ${fr} frames, ${mb.toFixed(1)} MB`);
  if(process.env.IG_TEST==='1')for(const k of [Math.round(FPS*4.5),Math.round(fr*.3),Math.round(fr*.6),fr-30])console.log(`REELB64 ${k} `+fs.readFileSync(path.join(FR,String(Math.max(0,Math.min(fr-1,k))).padStart(5,'0')+'.jpg')).toString('base64'));
})().catch(e=>{console.error(e);process.exit(1);});
