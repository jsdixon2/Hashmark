// Reel-native series (owner 2026-12-07: "any content that can be a reel should be a reel", no duplicate posts):
//   call      the one big call (Hashmark vs Sleeper vs the real score on a number line), Mondays from Sunday's recaps
//   history   this week in fantasy history (count-up + tally), Wednesdays
//   research  myth vs data for research.js / asks.js topics (claim, "We tested it", verdict number, honest bars)
// render(kind, data, outDir) -> outDir/reel.mp4 + cover.jpg; IG_TEST=1 prints REELB64 preview frames.
const {chromium}=require('playwright');const fs=require('fs'),path=require('path');const {execSync}=require('child_process');
const F=f=>'data:font/woff2;base64,'+fs.readFileSync(path.join(__dirname,'..','..','fonts',f)).toString('base64');
const MARK=s=>`<svg viewBox="10 10 80 80" width="${s}" height="${s}"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="#F5F5F7"/><rect x="20" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="20" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/></svg>`;
const BASE=`@font-face{font-family:Inter;font-weight:100 900;src:url(${F('inter-latin-wght-normal.woff2')})}@font-face{font-family:SG;font-weight:300 700;src:url(${F('space-grotesk-latin-wght-normal.woff2')})}
*{box-sizing:border-box;margin:0}body{width:1080px;height:1920px;background:#06070A;color:#F5F5F7;font-family:Inter;overflow:hidden;position:relative;font-feature-settings:"tnum"}
.glow{position:absolute;inset:0;background:radial-gradient(60% 25% at 100% 0%,rgba(232,90,12,.22),transparent 70%),radial-gradient(70% 25% at 0% 100%,rgba(232,90,12,.12),transparent 70%)}
.top{position:absolute;left:96px;right:96px;top:250px;display:flex;justify-content:space-between;align-items:center}.wm{display:flex;gap:12px;align-items:center;font:700 40px SG;letter-spacing:-.02em}.url{font:600 26px Inter;color:#8E8E93}
.ey{position:absolute;left:96px;right:150px;top:350px;font:800 30px/1.3 Inter;letter-spacing:.1em;text-transform:uppercase;color:#FF7A2E}
.a{opacity:0;will-change:transform,opacity}
.end{position:absolute;inset:0;background:#06070A;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:26px;opacity:0}.end b{font:700 120px SG;letter-spacing:-.04em;display:flex;gap:20px;align-items:center}.end p{font:700 42px Inter;color:#FF7A2E}.end small{font:600 32px Inter;color:#8E8E93}`;
const END=cta=>`<div class="end" id="end"><b>${MARK(110)}hashmark</b><p>${cta||'Win the week. Build the dynasty.'}</p><small>Free for your Sleeper leagues · link in bio</small></div>`;
const shell=(css,body,cta)=>`<!doctype html><html><head><meta charset="utf-8"><style>${BASE}${css}</style></head><body><div class="glow"></div><div class="top"><div class="wm">${MARK(44)}hashmark</div><div class="url">hashmarkff.com</div></div>${body}${END(cta)}</body></html>`;
// shared timeline helpers (run in page)
const HELP=`const cl=(x)=>Math.max(0,Math.min(1,x));const ez=t=>1-Math.pow(1-t,3);
window.inn=(id,t,t0,d=.45,dy=40)=>{const e=document.getElementById(id);if(!e)return 0;const p=ez(cl((t-t0)/d));e.style.opacity=p;e.style.transform='translateY('+((1-p)*dy)+'px)';return p;};
window.cnt=(id,t,t0,d,to,dec=1,pre='')=>{const e=document.getElementById(id);const p=ez(cl((t-t0)/d));e.textContent=pre+(to*p).toFixed(dec);return p;};
window.endc=(t,t0)=>{document.getElementById('end').style.opacity=cl((t-t0)/.4);};`;

const esc=s=>String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const f1=v=>(+v).toFixed(1);
const SC={};
/* the one big call: d = {wk, name, pos, team, slate, hm, sl, a, right, foot} */
SC.call=d=>{const vals=[d.hm,d.sl,d.a];let lo=Math.floor(Math.min(...vals)/4)*4-2,hi=Math.ceil(Math.max(...vals)/4)*4+2;if(hi-lo<12)hi=lo+12;
  const x=v=>235+(v-lo)/(hi-lo)*550,step=(hi-lo)>24?8:4,ticks=[];for(let v=Math.ceil((lo-20)/step)*step;v<=hi+20;v+=step)if(x(v)>=110&&x(v)<=860&&Math.abs(x(v)-x(d.a))>60)ticks.push(v);   // labels (300px wide) stay inside x 96..934
  const gap=Math.abs(Math.abs(d.a-d.sl)-Math.abs(d.a-d.hm)),near=Math.abs(x(d.hm)-x(d.sl))<230;
  return {dur:10.5,css:`
 h1{position:absolute;left:96px;right:150px;top:400px;font:800 96px/1 Inter;letter-spacing:-.04em}h1 small{display:block;font:600 34px Inter;color:#8E8E93;letter-spacing:0;margin-top:16px}
 .line{position:absolute;left:96px;width:780px;top:1000px;height:6px;border-radius:3px;background:#2A2D33}
 .tick{position:absolute;top:1030px;font:600 24px Inter;color:#6E6E73;transform:translateX(-50%)}
 .mk{position:absolute;transform:translateX(-50%);text-align:center;width:300px}.mk .pin{width:6px;height:70px;margin:0 auto;border-radius:3px}
 .mk b{display:block;font:800 64px SG;letter-spacing:-.03em}.mk span{display:block;font:700 26px Inter;letter-spacing:.06em;text-transform:uppercase}
 #sl{top:${near?660:780}px}#sl b{color:#C7C7CC}#sl span{color:#8E8E93}#sl .pin{background:#8E8E93;height:${near?190:70}px}
 #hm{top:780px}#hm b{color:#FF7A2E}#hm span{color:#FF7A2E}#hm .pin{background:#FF7A2E}
 #ac{top:1006px}#ac .pin{background:#F5F5F7;height:70px}#ac b{font-size:110px;color:#F5F5F7}#ac span{color:#F5F5F7}
 #q{position:absolute;left:96px;right:150px;top:1280px;font:700 56px Inter;color:#C7C7CC}
 #v{position:absolute;left:96px;right:150px;top:1380px;padding:34px 40px;border-radius:32px;background:#1A120C;border:2px solid rgba(255,122,46,.45)}
 #v.s{background:#15161A;border-color:#3A3D45}#v.s b{color:#F5F5F7}
 #v b{display:block;font:800 54px Inter;color:#FF7A2E}#v small{display:block;font:600 30px/1.4 Inter;color:#C7C7CC;margin-top:10px}`,
  body:`<div class="ey a" id="ey">Week ${d.wk} · the one big call</div><h1 class="a" id="h">${esc(d.name)}<small>${esc(d.pos)} · ${esc(d.team)} · ${esc(d.slate)}</small></h1>
  <div class="line a" id="ln"></div>${ticks.map(v=>`<div class="tick a tk" style="left:${x(v)}px">${v}</div>`).join('')}
  <div class="mk a" id="sl" style="left:${x(d.sl)}px"><span>Sleeper said</span><b>${f1(d.sl)}</b><div class="pin"></div></div>
  <div class="mk a" id="hm" style="left:${x(d.hm)}px"><span>We said</span><b>${f1(d.hm)}</b><div class="pin"></div></div>
  <div class="mk a" id="ac" style="left:${x(Math.max(lo,d.a))}px"><div class="pin"></div><b id="acn">0.0</b><span>he scored</span></div>
  <div class="a" id="q">He scored…</div>
  <div class="a${d.right?'':' s'}" id="v"><b>${d.right?`Hashmark closer by ${f1(gap)}`:`Sleeper closer by ${f1(gap)}`}</b><small>Our miss ${f1(Math.abs(d.a-d.hm))} points, Sleeper’s ${f1(Math.abs(d.a-d.sl))}. ${esc(d.foot||'Every call is graded in Tuesday’s receipts post, wins and losses.')}</small></div>`,
  js:`window.pose=t=>{inn('ey',t,.1);inn('h',t,.3);inn('ln',t,.8,.4,0);document.querySelectorAll('.tk').forEach(e=>{e.style.opacity=cl((t-.9)/.4)});
  inn('sl',t,1.4,.5,-40);inn('hm',t,2.8,.5,-40);const q=inn('q',t,4.2,.4,20);document.getElementById('q').style.opacity=q*(1-cl((t-5.6)/.3));
  inn('ac',t,5.6,.35,60);cnt('acn',t,5.6,1.1,${+d.a},1);inn('v',t,7.0,.5);endc(t,9.6);};`,start:.9,coverAt:8.8};};
/* weekly record (owner 2026-12-10 "We keep score"): d = {weeks:[{w,hm,sl}] (last 6), first, mh, ms, n, won, total}.
   Bars start at 0; each row's gap appears after the bars land; Sleeper's projection is the grey benchmark. */
SC.record=d=>{const W=d.weeks,rh=Math.min(160,Math.floor(640/W.length)),M=Math.max(...W.map(w=>Math.max(w.hm,w.sl)))*1.08,X=v=>Math.round(v/M*560),T0=1.7,st=Math.min(1.1,4.6/W.length),tEnd=T0+W.length*st+3.6;
  const word=n=>['zero','one','two','three','four','five','six','seven','eight','nine','ten'][n]||String(n),cap=x=>x[0].toUpperCase()+x.slice(1);
  const head=d.won===d.total?`${cap(word(d.total))} weeks.<br><span style="color:#FF7A2E">${cap(word(d.won))} wins.</span>`:`${d.won} of ${d.total}<br>weeks.`;
  return {dur:tEnd+2.6,checks:[tEnd-.3],css:`h1{position:absolute;left:96px;right:150px;top:420px;font:700 104px/1.02 SG;letter-spacing:-.035em}
 .sub{position:absolute;left:96px;right:150px;top:650px;font:500 38px/1.4 Inter;color:#A1A1A6}.lg{position:absolute;left:96px;top:800px;font:600 32px Inter;display:flex;gap:36px}.lg i{display:inline-block;width:22px;height:22px;border-radius:6px;margin-right:12px;vertical-align:-2px}
 .row{position:absolute;left:96px;right:150px}.row .w{font:700 34px Inter}.bar{height:${rh>140?40:28}px;border-radius:12px;margin-top:${rh>140?10:6}px;width:0}.v{font:700 30px Inter;margin-left:16px}
 .gap{position:absolute;right:0;top:${rh>140?34:22}px;text-align:right;font:700 44px SG}.gap small{display:block;font:600 24px Inter;color:#8E8E93}
 .tot{position:absolute;left:96px;right:150px;top:${890+W.length*rh+16}px;font:600 36px/1.35 Inter}.tot b{color:#FF7A2E}`,
  body:`<div class="ey a" id="ey">We keep score · Weeks ${d.first}–${W[W.length-1].w}</div><h1 class="a" id="h">${head}</h1>
  <div class="sub a" id="sb">How far our projections landed from players’ real scores. Shorter bar = closer.</div>
  <div class="lg a" id="lg"><span><i style="background:#FF7A2E"></i>Hashmark</span><span style="color:#A1A1A6"><i style="background:#3A3D45"></i>Sleeper’s projection</span></div>
  ${W.map((w,i)=>`<div class="row a" id="r${i}" style="top:${890+i*rh}px"><div class="w">Week ${w.w}</div>
   <div style="display:flex;align-items:center"><div class="bar" id="b${i}h" style="background:linear-gradient(90deg,#E85A0C,#FF7A2E)"></div><span class="v" id="v${i}h">0.00</span></div>
   <div style="display:flex;align-items:center"><div class="bar" id="b${i}s" style="background:#3A3D45"></div><span class="v" id="v${i}s" style="color:#A1A1A6">0.00</span></div>
   <div class="gap" id="g${i}" style="opacity:0;color:${w.hm<w.sl?'#FF7A2E':'#8E8E93'}">${Math.abs(w.sl.toFixed(2)-w.hm.toFixed(2)).toFixed(2)}<small>${w.hm<w.sl?'points closer':'points behind'}</small></div></div>`).join('')}
  <div class="tot a" id="tot">Average miss per player: <b>${d.mh.toFixed(2)}</b> vs ${d.ms.toFixed(2)}.<br><span style="color:#A1A1A6;font-weight:500">Locked at kickoff · ${d.n.toLocaleString('en-US')} players · PPR</span></div>`,
  js:`const W=${JSON.stringify(W)};window.pose=t=>{inn('ey',t,.1);inn('h',t,.3);inn('sb',t,.8);inn('lg',t,1.3);
   W.forEach((w,i)=>{const a=${T0}+i*${st};inn('r'+i,t,a);const q=ez(cl((t-a-.2)/.8));document.getElementById('b'+i+'h').style.width=(${560/M}*w.hm*q)+'px';document.getElementById('b'+i+'s').style.width=(${560/M}*w.sl*q)+'px';
    document.getElementById('v'+i+'h').textContent=(w.hm*q).toFixed(2);document.getElementById('v'+i+'s').textContent=(w.sl*q).toFixed(2);document.getElementById('g'+i).style.opacity=cl((t-a-1)/.3);});
   inn('tot',t,${(T0+W.length*st+.6).toFixed(2)});endc(t,${tEnd.toFixed(2)});};`,start:1.0,coverAt:tEnd-.4};};
/* this week in history: d = {wk, year, name, pos, team, opp, big, bigLabel, fact, panels:[{h, items:[[bold, sub]]}]}
   (owner 2026-12-09: elaborate on the performance) intro with the big number, then one panel per part of the story */
SC.history=d=>{const n=Math.round(d.big),tally=n<=40,PN=(d.panels||[]).slice(0,4),T0=5.6,PD=5.2,end=T0+PN.length*PD+.2;
  return {dur:end+2.6,checks:[3.2,...PN.map((_,i)=>T0+i*PD+3.6)],css:`
 h1{position:absolute;left:96px;right:150px;top:400px;font:800 92px/1 Inter;letter-spacing:-.04em}h1 small{display:block;font:600 34px Inter;color:#8E8E93;letter-spacing:0;margin-top:16px}
 #big{position:absolute;left:96px;top:620px;font:800 300px/1 SG;letter-spacing:-.05em;color:#FF7A2E}#bigl{position:absolute;left:100px;top:930px;font:700 44px Inter;color:#C7C7CC}
 #tal{position:absolute;left:96px;right:150px;top:1020px;display:grid;grid-template-columns:repeat(${n>22?14:11},1fr);gap:12px}#tal i{height:${n>22?56:70}px;border-radius:12px;background:#1C1D21}#tal i.on{background:linear-gradient(180deg,#FF7A2E,#E85A0C)}
 #pp{position:absolute;left:96px;right:150px;top:${tally?1260:1080}px;font:700 44px Inter;color:#F5F5F7}#pp b{font:800 64px SG;color:#FF7A2E;margin-right:14px}
 #fact{position:absolute;left:96px;right:150px;top:1440px;padding:30px 38px;border-radius:30px;background:#1A120C;border:2px solid rgba(255,122,46,.45);font:700 36px/1.35 Inter;color:#F5F5F7}
 .pn{position:absolute;left:96px;right:150px;top:640px;opacity:0}.pn h2{font:800 30px Inter;letter-spacing:.1em;text-transform:uppercase;color:#FF7A2E;margin-bottom:34px}
 .it{padding:40px 0;border-bottom:1px solid #232429}.it:last-child{border:0}.it b{display:block;font:800 66px/1.1 Inter;letter-spacing:-.03em;color:#F5F5F7}.it span{display:block;margin-top:14px;font:600 38px/1.35 Inter;color:#A1A1A6}
 .dots{position:absolute;left:96px;top:1640px;display:flex;gap:12px}.dots i{width:14px;height:14px;border-radius:7px;background:#2A2D33}.dots i.on{background:#FF7A2E}`,
  body:`<div class="ey a" id="ey">This week in fantasy history · Week ${d.wk}</div><h1 class="a" id="h">${esc(d.name)}<small>${d.year} · ${esc(d.pos)} · ${esc(d.team)} vs ${esc(d.opp)}</small></h1>
  <div class="a" id="big">0</div><div class="a" id="bigl">${esc(d.bigLabel)}</div>${tally?`<div id="tal">${Array.from({length:n},()=>'<i class="c"></i>').join('')}</div>`:''}
  <div class="a" id="pp"><b id="ppn">0.0</b>PPR points</div><div class="a" id="fact">${esc(d.fact)}</div>
  ${PN.map((p,i)=>`<div class="pn" id="p${i}"><h2>${esc(p.h)}</h2>${p.items.map((x,j)=>`<div class="it a" id="p${i}i${j}"><b>${esc(x[0])}</b><span>${esc(x[1])}</span></div>`).join('')}</div>`).join('')}
  <div class="dots a" id="dots">${['',...PN].map((_,i)=>`<i id="dt${i}"></i>`).join('')}</div>`,
  js:`window.pose=t=>{inn('ey',t,.1);inn('h',t,.3);const o=1-cl((t-${T0-.4})/.4);inn('big',t,.9,.3);inn('bigl',t,.9,.3);const n=Math.round(${n}*cl((t-1.1)/2.6));const bg=document.getElementById('big');bg.textContent=n;
  document.querySelectorAll('#tal i.c').forEach((e,i)=>e.classList.toggle('on',i<n));inn('pp',t,3.0);cnt('ppn',t,3.0,.9,${+d.ppr||0},1);inn('fact',t,3.6);
  for(const id of ['big','bigl','pp','fact','tal']){const e=document.getElementById(id);if(e&&t>${T0-.4})e.style.opacity=Math.min(+e.style.opacity||1,o);}
  inn('dots',t,.6);const k=t<${T0}?0:Math.min(${PN.length},1+Math.floor((t-${T0})/${PD}));document.querySelectorAll('.dots i').forEach((e,i)=>e.classList.toggle('on',i===k));
  ${PN.map((p,i)=>{const a=T0+i*PD,z=a+PD-.35;return `{const e=document.getElementById('p${i}');const q=cl((t-${a})/.35)*(1-cl((t-${z})/.35));e.style.opacity=q;e.style.transform='translateX('+((1-ez(cl((t-${a})/.35)))*60)+'px)';
    ${p.items.map((_,j)=>`inn('p${i}i${j}',t,${(a+.25+j*.45).toFixed(2)});`).join('')}}`;}).join('')}endc(t,${end.toFixed(2)});};`,start:1.0,coverAt:4.4};};
/* myth vs data: d = {ey, claim (html allowed: <br>), verdict, sub, bars:{h, rows:[[label,v,note]], diff, dec, scale}, cap} */
SC.research=d=>{const B=d.bars||{rows:[]},rows=B.rows.slice(0,3),dec=B.dec==null?1:B.dec,diff=!!B.diff;const mx=Math.max(...rows.map(r=>Math.abs(+r[1])),1e-9);
  const sc=diff?Math.max(2,Math.ceil(mx*1.25)):(B.max||mx*1.15);const fmt=v=>(diff&&v>0?'+':'')+(+v).toFixed(dec).replace('-','−');
  const vlen=String(d.verdict).length,vs=vlen<=4?260:vlen<=7?190:130;
  return {dur:11.5,css:`
 #quote{position:absolute;left:96px;right:150px;top:450px;font:800 ${String(d.claim).length>40?84:100}px/1.04 Inter;letter-spacing:-.04em}#quote span{color:#FF7A2E}
 #stamp{position:absolute;left:96px;top:850px;font:800 38px Inter;letter-spacing:.12em;text-transform:uppercase;color:#FF7A2E;border:4px solid #FF7A2E;border-radius:18px;padding:14px 26px;transform-origin:left center}
 #flow{position:absolute;left:96px;right:150px;top:950px;display:flex;flex-direction:column}#no{font:800 ${vs}px/1 SG;letter-spacing:-.05em;color:#FF7A2E}#sub{margin-top:16px;font:700 36px/1.3 Inter;color:#C7C7CC}
 #ch{margin-top:44px}.br{display:grid;grid-template-columns:380px 1fr 130px;align-items:center;gap:20px;margin-bottom:22px}.br span{font:700 30px/1.2 Inter;color:#C7C7CC}.br small{display:block;font:600 22px Inter;color:#8E8E93}
 .bt{height:40px;border-radius:12px;background:#1C1D21;position:relative;overflow:hidden}${diff?'.bt:after{content:"";position:absolute;left:50%;top:-4px;bottom:-4px;width:3px;background:#6E6E73}':''}.bt i{position:absolute;top:0;bottom:0;background:#3A3D45}.br.o .bt i{background:linear-gradient(90deg,#E85A0C,#FF7A2E)}.br em{font:800 40px SG;font-style:normal;text-align:right}
 #cap{margin-top:22px;font:600 28px/1.4 Inter;color:#8E8E93}`,
  body:`<div class="ey a" id="ey">${esc(d.ey)}</div><div class="a" id="quote">${d.claim}</div>
  <div class="a" id="stamp">We tested it</div><div id="flow"><div class="a" id="no">${esc(d.verdict)}</div><div class="a" id="sub">${esc(d.sub||'')}</div>
  <div class="a" id="ch"><div style="font:700 26px Inter;color:#8E8E93;margin-bottom:12px;letter-spacing:.06em;text-transform:uppercase">${esc(B.h||'')}</div>
   ${diff?`<div style="display:grid;grid-template-columns:380px 1fr 130px;gap:20px;font:600 22px Inter;color:#6E6E73;margin-bottom:8px"><span></span><span style="display:flex;justify-content:space-between"><span>−${sc}</span><span>0</span><span>+${sc}</span></span><span></span></div>`:''}
   ${rows.map((r,i)=>`<div class="br${i===0?' o':''}"><span>${esc(r[0])}${r[2]?`<small>${esc(r[2])}</small>`:''}</span><div class="bt"><i id="b${i}"></i></div><em>${esc(r[3]!=null?r[3]:fmt(+r[1]))}</em></div>`).join('')}</div>
  <div class="a" id="cap">${esc(d.cap||'')}</div></div>`,
  js:`{const f=document.getElementById('flow'),q=document.getElementById('quote');f.style.top=(q.getBoundingClientRect().bottom+150)+'px';document.getElementById('stamp').style.top=(q.getBoundingClientRect().bottom+50)+'px';f.style.transformOrigin='0 0';let z=1;while(f.getBoundingClientRect().bottom>1660&&z>.62){z-=.04;f.style.transform='scale('+z+')';}}
  window.pose=t=>{inn('ey',t,.1);inn('quote',t,.4,.6);const s=document.getElementById('stamp');const p=cl((t-2.6)/.25);s.style.opacity=p;s.style.transform='scale('+(1.6-.6*ez(p))+') rotate(-3deg)';
  inn('no',t,3.4,.35,30);inn('sub',t,3.9);inn('ch',t,5.0);
  ${rows.map((r,i)=>{const v=+r[1],w=Math.abs(v)/sc*(diff?50:100);return `{const e=document.getElementById('b${i}'),q=ez(cl((t-${5.4+i*.35})/.8));e.style.width=(q*${w})+'%';${diff?(v>=0?"e.style.left='50%';e.style.borderRadius='0 12px 12px 0';":"e.style.right='50%';e.style.borderRadius='12px 0 0 12px';"):"e.style.left='0';e.style.borderRadius='12px';"}}`;}).join('')}
  inn('cap',t,7.4);endc(t,10.6);};`,start:1.1,coverAt:8.6};};
/* hook-first list (owner 2026-12-11: reach + shares; 56-85% of reel viewers left within 3 s): the answer is on screen
   from frame 1, then up to 3 pages of rows, then a save/share card, then the end card.
   d = {ey, hook (html: <span> = orange), sub, pages:[{h, rows:[{l, n, m, v, u, hi}]}], save (html), share, endcta} */
SC.list=d=>{const PG=(d.pages||[]).filter(p=>p.rows&&p.rows.length).slice(0,3),T0=1.3,hold=p=>2.2+p.rows.length*.55,starts=[];let t=T0;for(const p of PG){starts.push(t);t+=hold(p);}
  const tC=t,tE=tC+2.6,hl=String(d.hook).replace(/<[^>]+>/g,'').length;
  return {dur:tE+2.4,start:0,checks:PG.map((p,i)=>starts[i]+hold(p)-.5).concat([tC+1.2]),css:`
 #hk{position:absolute;left:96px;right:150px;top:410px;font:800 ${hl>40?76:hl>26?88:104}px/1.03 Inter;letter-spacing:-.04em;transform-origin:0 0}#hk span{color:#FF7A2E}
 #ul{position:absolute;left:96px;height:8px;border-radius:4px;background:linear-gradient(90deg,#E85A0C,#FF7A2E);width:0}
 #sb{position:absolute;left:96px;right:150px;font:600 34px/1.35 Inter;color:#A1A1A6}
 .pg{position:absolute;left:96px;right:150px;opacity:0}.pg h2{font:800 28px Inter;letter-spacing:.1em;text-transform:uppercase;color:#FF7A2E;margin-bottom:14px}
 .r{display:grid;grid-template-columns:118px minmax(0,1fr) auto;align-items:center;gap:22px;border-bottom:1px solid #1F2025;opacity:0}.r:last-child{border:0}
 .r .l{height:58px;border-radius:29px;background:#16171B;border:1px solid #2C2D33;display:flex;align-items:center;justify-content:center;font:800 24px Inter;color:#C7C7CC;letter-spacing:.04em}
 .r.hi .l{background:#2A1608;border-color:rgba(255,122,46,.6);color:#FF7A2E}
 .r b{display:block;font:800 46px/1.1 Inter;letter-spacing:-.02em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.r .m{display:block;margin-top:6px;font:600 26px Inter;color:#8E8E93;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
 .r em{font:700 60px SG;font-style:normal;color:#FF7A2E;text-align:right;letter-spacing:-.02em}.r em small{display:block;font:600 22px Inter;color:#8E8E93;letter-spacing:0;margin-top:2px}
 #cta{position:absolute;left:96px;right:150px;top:760px;opacity:0;padding:48px 46px;border-radius:40px;background:#1A120C;border:2px solid rgba(255,122,46,.5)}
 #cta b{display:block;font:800 76px/1.05 Inter;letter-spacing:-.03em}#cta b span{color:#FF7A2E}#cta p{margin-top:22px;font:600 36px/1.4 Inter;color:#C7C7CC}`,
  body:`<div class="ey" id="ey" style="opacity:1">${esc(d.ey)}</div><div id="hk">${d.hook}</div><div id="ul"></div><div id="sb">${esc(d.sub||'')}</div>
  ${PG.map((p,i)=>`<div class="pg" id="pg${i}">${p.h?`<h2>${esc(p.h)}</h2>`:''}${p.rows.map((r,j)=>`<div class="r${r.hi?' hi':''}" id="r${i}_${j}"><div class="l">${esc(r.l||'')}</div><div style="min-width:0"><b>${esc(r.n)}</b>${r.m?`<span class="m">${esc(r.m)}</span>`:''}</div><em>${esc(r.v)}${r.u?`<small>${esc(r.u)}</small>`:''}</em></div>`).join('')}</div>`).join('')}
  <div id="cta"><b>${d.save||'📌 <span>Save this</span> for lineup day.'}</b><p>${esc(d.share||'Send it to your league chat. Your own team, scored the same way, is free at hashmarkff.com.')}</p></div>`,
  js:`{const h=document.getElementById('hk'),hb=h.getBoundingClientRect().bottom,u=document.getElementById('ul'),sb=document.getElementById('sb');u.style.top=(hb+18)+'px';sb.style.top=(hb+50)+'px';
   const top=sb.getBoundingClientRect().bottom+(sb.textContent?44:10),room=1640-top;document.querySelectorAll('.pg').forEach(p=>{p.style.top=top+'px';const rs=p.querySelectorAll('.r'),hh=p.querySelector('h2')?56:0,rh=Math.max(92,Math.min(138,Math.floor((room-hh)/Math.max(1,rs.length))));rs.forEach(r=>{r.style.height=rh+'px';if(rh<110){r.querySelector('b').style.fontSize='40px';r.querySelector('em').style.fontSize='52px';}});});}
  const ST=${JSON.stringify(starts)},HD=${JSON.stringify(PG.map(hold))},NR=${JSON.stringify(PG.map(p=>p.rows.length))};
  window.pose=t=>{const h=document.getElementById('hk');const z=1.05-.05*ez(cl(t/1.1));h.style.transform='scale('+z+')';document.getElementById('ul').style.width=(ez(cl((t-.2)/.8))*260)+'px';
   const sb=document.getElementById('sb');sb.style.opacity=cl((t-.5)/.4);
   ST.forEach((a,i)=>{const e=document.getElementById('pg'+i),z2=a+HD[i]-.3,last=i===ST.length-1;e.style.opacity=cl((t-a)/.3)*(1-cl((t-(last?${tC.toFixed(2)}-.3:z2))/.3));for(let j=0;j<NR[i];j++){const r=document.getElementById('r'+i+'_'+j),p=ez(cl((t-a-.15-j*.28)/.4));r.style.opacity=p;r.style.transform='translateX('+((1-p)*70)+'px)';}});
   const c=document.getElementById('cta'),p=ez(cl((t-${tC.toFixed(2)})/.4));c.style.opacity=p;c.style.transform='scale('+(.94+.06*p)+')';
   for(const id of ['hk','ul','sb'])document.getElementById(id).style.opacity=t>${tC.toFixed(2)}-.05?Math.max(0,1-cl((t-${tC.toFixed(2)}+.05)/.3)):(id==='sb'?cl((t-.5)/.4):1);endc(t,${tE.toFixed(2)});};`,coverAt:Math.min(tC-.4,(starts[0]||T0)+Math.max(2.4,1.2+((PG[0]&&PG[0].rows.length)||0)*.28))};};
async function render(kind,d,dir){const S=SC[kind](d);const fr=path.join(dir,'rframes');fs.rmSync(fr,{recursive:true,force:true});fs.mkdirSync(fr,{recursive:true});
  const b=await chromium.launch();const pg=await b.newPage({viewport:{width:1080,height:1920}});await pg.setContent(shell(S.css,S.body,d&&d.endcta));await pg.evaluate(HELP+S.js);await pg.evaluate(()=>document.fonts.ready);
  const FPS=30,T0=S.start||0,N=Math.round((S.dur-T0)*FPS);for(let i=0;i<N;i++){await pg.evaluate(t=>pose(t),T0+i/FPS);await pg.screenshot({path:path.join(fr,String(i).padStart(5,'0')+'.jpg'),type:'jpeg',quality:88});}
  await pg.evaluate(t=>pose(t),S.coverAt);await pg.screenshot({path:path.join(dir,'cover.jpg'),type:'jpeg',quality:92});
  // overflow check: nothing may run past the safe area (x 96..930, y 240..1680) at the cover moment (and at each check time)
  const OV=()=>pg.evaluate(()=>[...document.querySelectorAll('.a,#tal,#flow,.pn,.r,#hk,#cta')].filter(e=>{if(+getComputedStyle(e).opacity<.05&&!(e.parentElement&&e.parentElement.classList.contains('pn')&&+getComputedStyle(e.parentElement).opacity>.05))return false;const r=e.getBoundingClientRect();return r.width&&(r.right>934||r.bottom>1690||r.left<90);}).map(e=>e.id||e.className));
  const over=await OV();for(const t of S.checks||[]){await pg.evaluate(t=>pose(t),t);for(const x of await OV())if(!over.includes(x))over.push(x+'@'+t.toFixed(1));}
  await b.close();
  execSync(`ffmpeg -y -loglevel error -framerate ${FPS} -i ${fr}/%05d.jpg -f lavfi -i anullsrc=r=44100:cl=stereo -shortest -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 64k ${path.join(dir,'reel.mp4')}`);
  if(process.env.IG_TEST==='1')for(const f of [0,Math.round(N*.35),Math.round((S.coverAt-T0)*FPS),...(S.checks||[]).map(t=>Math.round((t-T0)*FPS))]){const p=path.join(fr,String(f).padStart(5,'0')+'.jpg');if(fs.existsSync(p))console.log('REELB64 '+fs.readFileSync(p).toString('base64'));}
  return {frames:N,over};}
module.exports={render};
