// Reel from a carousel (owner 2026-12-06): animates the post's own slide HTML (<dir>/1.html, 2.html, ...) into a 1080x1920
// H.264 video: each slide sits in the Reels safe area, its parts slide in one after another, bars fill, numbers count up;
// an end card closes it. Frames are rendered one by one at fixed times (no screen recording), so the video is exact.
//   node scripts/ig/reel.js <dir>      -> <dir>/reel.mp4 (+ prints duration); needs ffmpeg
const fs=require('fs'),path=require('path'),{execFileSync}=require('child_process');const {chromium}=require('playwright');
const DIR=process.argv[2];const FPS=30,S=.78,X=Math.round((1080-1080*S)/2),Y=210;
const slides=fs.readdirSync(DIR).filter(f=>/^\d+\.html$/.test(f)).sort((a,b)=>parseInt(a)-parseInt(b)).map(f=>fs.readFileSync(path.join(DIR,f),'utf8'));
if(!slides.length){console.error('no slide html in',DIR);process.exit(1);}
const FR=path.join(DIR,'frames');fs.rmSync(FR,{recursive:true,force:true});fs.mkdirSync(FR);
const FONTF=path.join(__dirname,'..','..','fonts','inter-latin-wght-normal.woff2');const FONT=fs.existsSync(FONTF)?`@font-face{font-family:Inter;font-weight:100 900;src:url(data:font/woff2;base64,${fs.readFileSync(FONTF).toString('base64')}) format("woff2")}`:'';
const SHELL=`<!doctype html><html><head><meta charset="utf-8"><style>${FONT}*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;background:#06070A;overflow:hidden;position:relative;font-family:Inter,system-ui,sans-serif;color:#F5F5F7}
.g{position:absolute;inset:0;background:radial-gradient(60% 30% at 50% 100%,rgba(232,90,12,.25),transparent 70%),radial-gradient(50% 25% at 0% 0%,rgba(232,90,12,.15),transparent 70%)}
#f{position:absolute;left:${X}px;top:${Y}px;width:1080px;height:1350px;border:0;transform:scale(${S});transform-origin:0 0;border-radius:40px;box-shadow:0 30px 80px rgba(0,0,0,.6)}
#dots{position:absolute;top:${Y+1350*S+34}px;left:0;right:0;display:flex;justify-content:center;gap:12px}#dots i{width:12px;height:12px;border-radius:6px;background:#2C2D33}#dots i.on{width:36px;background:#FF7A2E}
#end{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;opacity:0}#end b{font-size:120px;font-weight:800;letter-spacing:-.05em}#end p{font-size:42px;font-weight:700;color:#FF7A2E}#end small{font-size:32px;color:#8E8E93;font-weight:600}
</style></head><body><div class="g"></div><iframe id="f"></iframe><div id="dots">${slides.map(()=>'<i></i>').join('')}</div>
<div id="end"><b>hashmark</b><p>Win the week. Build the dynasty.</p><small>Free for your Sleeper leagues · link in bio</small></div></body></html>`;
// runs inside the page: prepare a slide's animation targets, then pose it at time t (seconds)
function prep(){const d=document.getElementById('f').contentDocument;const q=s=>[...d.querySelectorAll(s)];
  const items=q('.rw,.sr,.cv,.br,.tk,.kp>div,.chips span,.hd2,.big,.bigs,.hw,.note').filter(e=>!e.parentElement.closest('.rw,.sr,.cv,.br,.tk,.kp>div'));
  const num=/^([+−-]?)([\d,]*\.?\d+)(%?)$/;const nums=q('em,.big,.kp b,.n em').map(e=>{const m=e.textContent.trim().match(num);if(!m)return null;
    const dec=(m[2].split('.')[1]||'').length;return {e,sign:m[1],v:parseFloat(m[2].replace(/,/g,'')),dec,pct:m[3],comma:/,/.test(m[2]),it:items.findIndex(i=>i.contains(e))};}).filter(Boolean);
  const bars=q('.bt i').map(e=>({e,w:e.style.width,it:items.findIndex(i=>i.contains(e))}));
  window.A={d,ey:q('.ey'),h1:q('h1'),box:q('.box'),foot:q('.foot'),items,nums,bars};return items.length;}
function pose(t,dur){const A=window.A,cl=x=>Math.max(0,Math.min(1,x)),ease=x=>1-Math.pow(1-cl(x),3);
  const mv=(els,st,du,dx,dy)=>{const p=ease((t-st)/du);for(const e of els){e.style.opacity=p;e.style.transform=`translate(${dx*(1-p)}px,${dy*(1-p)}px)`;}};
  mv(A.ey,.05,.4,0,20);mv(A.h1,.15,.5,0,34);mv(A.box,.35,.45,0,40);mv(A.foot,1.1,.5,0,0);const st=i=>.65+i*.09;
  A.items.forEach((e,i)=>mv([e],st(i),.4,40,0));
  for(const b of A.bars){const p=ease((t-st(Math.max(0,b.it))-.1)/.7);b.e.style.width=`calc(${b.w} * ${p})`;}
  for(const n of A.nums){const p=ease((t-(n.it>=0?st(n.it):.5))/.8);let v=(n.v*p).toFixed(n.dec);if(n.comma)v=Number(v).toLocaleString('en-US',{minimumFractionDigits:n.dec,maximumFractionDigits:n.dec});n.e.textContent=n.sign+v+n.pct;}
  document.getElementById('f').style.opacity=t>dur-.25?cl((dur-t)/.25):cl(t/.2);}
(async()=>{const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});await pg.setContent(SHELL);await pg.addScriptTag({content:prep.toString()+'\n'+pose.toString()});let fr=0,total=0;
  const shot=async()=>{await pg.screenshot({path:path.join(FR,String(fr++).padStart(5,'0')+'.jpg'),type:'jpeg',quality:90});};
  for(const [i,h] of slides.entries()){await pg.evaluate(([h,i])=>new Promise(r=>{const f=document.getElementById('f');f.onload=()=>r();f.srcdoc=h;
      document.querySelectorAll('#dots i').forEach((d,j)=>d.className=j===i?'on':'');}),[h,i]);
    await pg.evaluate(()=>document.getElementById('f').contentDocument.fonts.ready);await pg.waitForTimeout(150);
    const n=await pg.evaluate(()=>prep());const dur=i===0?3.4:Math.min(6,Math.max(3.6,1.6+n*.09+2.2));total+=dur;
    for(let k=0;k<Math.round(dur*FPS);k++){await pg.evaluate(([t,d])=>pose(t,d),[k/FPS,dur]);await shot();}}
  // end card
  await pg.evaluate(()=>{document.getElementById('f').style.opacity=0;document.getElementById('dots').style.opacity=0;});
  for(let k=0;k<Math.round(1.8*FPS);k++){await pg.evaluate(p=>{const e=document.getElementById('end');e.style.opacity=p;e.style.transform=`scale(${.96+.04*p})`;},Math.min(1,k/(.4*FPS)));await shot();}
  total+=1.8;await b.close();
  execFileSync('ffmpeg',['-y','-loglevel','error','-framerate',String(FPS),'-i',path.join(FR,'%05d.jpg'),'-f','lavfi','-i','anullsrc=channel_layout=stereo:sample_rate=48000',
    '-shortest','-c:v','libx264','-preset','veryfast','-crf','20','-pix_fmt','yuv420p','-r',String(FPS),'-c:a','aac','-b:a','128k','-movflags','+faststart',path.join(DIR,'reel.mp4')]);
  const mb=fs.statSync(path.join(DIR,'reel.mp4')).size/1e6;console.log(`reel ${path.join(DIR,'reel.mp4')} ${total.toFixed(1)} s, ${fr} frames, ${mb.toFixed(1)} MB`);
  if(process.env.IG_TEST==='1')for(const k of [Math.round(FPS*.5),Math.round(FPS*2.5),Math.round(fr*.5),fr-30])console.log(`REELB64 ${k} `+fs.readFileSync(path.join(FR,String(Math.max(0,Math.min(fr-1,k))).padStart(5,'0')+'.jpg')).toString('base64'));
})().catch(e=>{console.error(e);process.exit(1);});
