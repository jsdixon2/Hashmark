// Season race reel (owner 2026-12-06, kind `race` via extra.js): cumulative PPR leaders racing week by week.
// build(D,season,outDir) -> outDir/reel.mp4 + cover.jpg. D = {P:{id:[name,pos,team]}, W:[{id:cumulative pts} per week]}.
const {chromium}=require('playwright');const fs=require('fs');const path=require('path');const {execSync}=require('child_process');
const F=f=>'data:font/woff2;base64,'+fs.readFileSync(path.join(__dirname,'..','..','fonts',f)).toString('base64');
const MARK=s=>`<svg viewBox="10 10 80 80" width="${s}" height="${s}"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="#F5F5F7"/><rect x="20" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="20" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/></svg>`;
const HTML=season=>`<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Inter;font-weight:100 900;src:url(${F('inter-latin-wght-normal.woff2')})}@font-face{font-family:SG;font-weight:300 700;src:url(${F('space-grotesk-latin-wght-normal.woff2')})}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1920px;background:#06070A;color:#F5F5F7;font-family:Inter;overflow:hidden;position:relative;font-feature-settings:"tnum"}
.glow{position:absolute;inset:0;background:radial-gradient(60% 25% at 100% 0%,rgba(232,90,12,.25),transparent 70%),radial-gradient(70% 25% at 0% 100%,rgba(232,90,12,.14),transparent 70%)}
.top{position:absolute;left:90px;right:90px;top:250px;display:flex;justify-content:space-between;align-items:center}.wm{display:flex;gap:12px;align-items:center;font:700 40px SG;letter-spacing:-.02em}.url{font:600 26px Inter;color:#8E8E93}
.ey{position:absolute;left:90px;top:360px;font:700 28px Inter;letter-spacing:.08em;text-transform:uppercase;color:#FF7A2E}
h1{position:absolute;left:90px;right:90px;top:400px;font:700 64px/1.05 SG;letter-spacing:-.03em}
.wk{position:absolute;right:90px;top:356px;text-align:right}.wk small{display:block;font:700 26px Inter;letter-spacing:.1em;color:#8E8E93}.wk b{font:700 130px/1 SG;color:#F5F5F7}
#bars{position:absolute;left:90px;right:90px;top:640px;height:840px}
.bar{position:absolute;left:0;right:0;height:70px;display:flex;align-items:center;will-change:transform}
.fill{height:70px;border-radius:14px;background:#2A2D33;position:relative;min-width:8px}.bar.lead .fill{background:linear-gradient(90deg,#E85A0C,#FF7A2E)}
.lab{width:330px;flex:none;padding-right:18px;display:flex;flex-direction:column;align-items:flex-end;justify-content:center;white-space:nowrap;font:700 29px/1.1 Inter;overflow:hidden}.lab i{font:700 20px Inter;font-style:normal;color:#8E8E93;letter-spacing:.06em}.bar.lead .lab span{color:#FF7A2E}
.val{margin-left:16px;font:700 32px SG;white-space:nowrap}
.foot{position:absolute;left:90px;right:90px;top:1560px;font:500 24px/1.4 Inter;color:#8E8E93}
.prog{position:absolute;left:90px;right:90px;top:590px;height:4px;background:#1A1B1F;border-radius:2px}.prog i{position:absolute;left:0;top:0;bottom:0;background:#FF7A2E;border-radius:2px}
.end{position:absolute;inset:0;background:#06070A;display:flex;flex-direction:column;justify-content:center;padding:0 90px;opacity:0}.end .k{font:700 30px Inter;letter-spacing:.08em;text-transform:uppercase;color:#FF7A2E}.end h2{font:700 110px/1 SG;letter-spacing:-.03em;margin:20px 0}.end p{font:500 40px/1.35 Inter;color:#8E8E93}.end .u{margin-top:70px;display:flex;align-items:center;gap:16px;font:700 44px SG;color:#F5F5F7}
</style></head><body><div class="glow"></div><div class="top"><div class="wm">${MARK(44)}hashmark</div><div class="url">hashmarkff.com</div></div>
<div class="ey">${season} season so far</div><h1>Fantasy points leaders,<br>week by week</h1><div class="prog"><i id="pg"></i></div><div id="bars"></div><div class="wk"><small>WEEK</small><b id="wk">1</b></div>
<div class="foot">Full PPR, QB/RB/WR/TE, total points through each week. Source: Sleeper stat lines.</div><div class="end" id="end"></div></body></html>`;
const SCRIPT=D=>`(()=>{const D=${JSON.stringify(D)};const ids=Object.keys(D.P),N=10,H=84,bars={};const host=document.getElementById('bars');
for(const p of ids){const e=document.createElement('div');e.className='bar';e.innerHTML='<div class="lab"><span></span><i></i></div><div class="fill"></div><div class="val"></div>';e.querySelector('.lab span').textContent=D.P[p][0];e.querySelector('.lab i').textContent=D.P[p][1]+' · '+D.P[p][2];host.appendChild(e);bars[p]=e;}
const rankAt=w=>{const c=D.W[w];const o=ids.slice().sort((a,b)=>c[b]-c[a]);const r={};o.forEach((p,i)=>r[p]=i);return r;};const R=D.W.map((_,w)=>rankAt(w));
const Y={};const ez=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
window.draw=(t,endA)=>{const w0=Math.min(D.W.length-1,Math.floor(t)),w1=Math.min(D.W.length-1,w0+1),f=ez(Math.max(0,(t-w0-.25)/.75));
 const val=p=>D.W[w0][p]+(D.W[w1][p]-D.W[w0][p])*f;const ord=ids.slice().sort((a,b)=>(val(b)-val(a))||(R[w0][a]-R[w0][b])),RR={};ord.forEach((p,i)=>RR[p]=i);const rk=p=>RR[p];
 const mx=Math.max(...ids.map(val));const W=900-330-150;
 for(const p of ids){const e=bars[p],r=rk(p),v=val(p);const tg=Math.min(r,N+1);Y[p]=Y[p]==null?tg:Y[p]+(tg-Y[p])*.3;const y=Y[p];e.style.opacity=Math.max(0,Math.min(1,(N-.3-y)/.7));e.style.transform='translateY('+(y*H)+'px)';
  e.querySelector('.fill').style.width=Math.max(8,v/mx*W)+'px';e.querySelector('.val').textContent=v.toFixed(1);e.classList.toggle('lead',r<.5);}
 document.getElementById('wk').textContent=Math.round(t+1)>D.W.length?D.W.length:(f>.5?w1+1:w0+1);document.getElementById('pg').style.width=((t+1)/D.W.length*100)+'%';
 const E=document.getElementById('end');E.style.opacity=endA||0;};
window.endCard=(h)=>{document.getElementById('end').innerHTML=h;};})()`;
async function build(D,season,dir){const out=path.join(dir,'reel.mp4'),fr=path.join(dir,'frames');fs.rmSync(fr,{recursive:true,force:true});fs.mkdirSync(fr);
 const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});await pg.setContent(HTML(season));await pg.evaluate(SCRIPT(D));await pg.evaluate(()=>document.fonts.ready);
 const nW=D.W.length,last=D.W[nW-1],ld=Object.keys(last).sort((a,b)=>last[b]-last[a])[0];
 await pg.evaluate(h=>endCard(h),`<div class="k">After ${nW} weeks</div><h2>${D.P[ld][0]}</h2><p>${last[ld].toFixed(1)} PPR points, the most of any QB, RB, WR or TE.</p><div class="u">${MARK(56)}hashmarkff.com</div>`);
 const FPS=30,per=1.15,hold0=1.2,hold1=2.2,endS=2.6;let i=0;const shot=async(t,a)=>{await pg.evaluate(([t,a])=>draw(t,a),[t,a]);await pg.screenshot({path:path.join(fr,String(i++).padStart(5,'0')+'.jpg'),type:'jpeg',quality:88});};
 for(let k=0;k<hold0*FPS;k++)await shot(0,0);
 for(let k=0;k<(nW-1)*per*FPS;k++)await shot(k/(per*FPS),0);
 for(let k=0;k<hold1*FPS;k++)await shot(nW-1,0);
 for(let k=0;k<endS*FPS;k++)await shot(nW-1,Math.min(1,k/(.4*FPS)));
 await pg.evaluate(n=>draw(n,0),nW-1);await pg.screenshot({path:path.join(dir,'cover.jpg'),type:'jpeg',quality:92});await b.close();
 execSync(`ffmpeg -y -loglevel error -framerate ${FPS} -i ${fr}/%05d.jpg -f lavfi -i anullsrc=r=44100:cl=stereo -shortest -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 64k ${out}`);
 if(process.env.IG_TEST==='1')for(const f of [Math.round(i*.3),Math.round(i*.7),i-10]){const p=path.join(fr,String(f).padStart(5,'0')+'.jpg');if(fs.existsSync(p))console.log('REELB64 '+fs.readFileSync(p).toString('base64'));}
 return {frames:i,file:out};}
module.exports={build};
