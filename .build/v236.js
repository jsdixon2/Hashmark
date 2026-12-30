/* ===== v236 (owner 2026-12-30: sheet jitter in a screen recording; "all graphs need to be clear and obvious with labels ...
   better, more exciting, more informative"). Preview branch charts236.
   A  Pull-up sheets: the drag was moved by three things at once (JS transform, the CSS .32s transform transition restarting
      on every touchmove, iOS rubber-band scrolling of #psb) -> 116 direction flips in the recording. Now one mover: the
      non-passive touchmove claims a downward pull at scrollTop 0, transition off while dragging, `translate` set once a frame.
   B  Small details (stat tables, game logs) open in a centered popup sized to the content (pop236, <dialog>), not a
      near-empty full sheet stacked on the player.
   C  Charts: one figure (cx236) with a title that says what the number is, units, readable scale, direct labels and a
      tap / slide readout. chLine, chBars, chHist, chScatter, lineChart, the calibration chart, ESPN win probability use it.
   D  College page: season explorer (cfb236) replaces the unlabelled line; Profile rows name the season behind each number.
   Colours checked with the dataviz validator (dark #EA5F0F/#4C8FE6, light #E85A0C/#2F6FC4: all pass). ===== */
document.head.insertAdjacentHTML("beforeend",`<style id="v236">
:root{--cx1:#EA5F0F;--cx2:#4C8FE6}
:root[data-theme="light"]{--cx1:#E85A0C;--cx2:#2F6FC4}
@media (prefers-color-scheme: light){:root:not([data-theme="dark"]):not([data-theme="light"]){--cx1:#E85A0C;--cx2:#2F6FC4}}
#psheet.drag236 .psp{transition:none!important}
#psheet .psb{overscroll-behavior:none}
.cx{margin:14px 0 0;padding:0}.cx:first-child{margin-top:6px}
.cx figcaption b{display:block;font:650 15px/1.25 var(--fd);color:var(--ink)}
.cx figcaption span{display:block;font:400 12.5px/1.35 var(--fb);color:var(--muted);margin-top:2px}
.cxr{display:flex;align-items:baseline;gap:8px;min-height:30px;margin-top:8px;font:500 13px/1.3 var(--fb);color:var(--muted)}
.cxr b{font:700 22px/1.2 var(--fd);color:var(--ink);font-variant-numeric:tabular-nums;white-space:nowrap}
.cx svg.cxs{display:block;width:100%;max-width:480px;height:auto;margin-top:4px;overflow:visible;touch-action:pan-y;cursor:crosshair;-webkit-user-select:none;user-select:none}
.cxs .g{stroke:var(--line);stroke-width:1}.cxs .g0{stroke:color-mix(in srgb,var(--muted) 60%,transparent);stroke-width:1}
.cxs text{font:500 11px var(--fb);fill:var(--muted)}.cxs .v{font:650 11.5px var(--fd);fill:var(--ink);paint-order:stroke;stroke:var(--panel);stroke-width:4px;stroke-linejoin:round}
.cxs .l0{stroke:var(--cx1);stroke-width:2.5;fill:none;stroke-linejoin:round;stroke-linecap:round}
.cxs .l1{stroke:var(--cx2);stroke-width:2;fill:none;stroke-linejoin:round;stroke-linecap:round;stroke-dasharray:5 4}
.cxs .a0{fill:var(--cx1);opacity:.13}
.cxs .d0{fill:var(--cx1);stroke:var(--panel);stroke-width:2}.cxs .d1{fill:var(--cx2);stroke:var(--panel);stroke-width:2}
.cxs .b{fill:var(--cx1);opacity:.62}.cxs .b.now{opacity:1}.cxs .b.dim{opacity:.28}
.cxs .b.good{fill:var(--tl-g)}.cxs .b.ok{fill:var(--tl-y)}.cxs .b.bad{fill:var(--tl-r)}.cxs .b.n{fill:var(--cx2)}
.cxs .b.good,.cxs .b.ok,.cxs .b.bad,.cxs .b.n{opacity:.8}
.cxs .p{stroke:var(--cx2);stroke-width:3;stroke-linecap:round}
.cxs .ref{stroke:var(--ink);stroke-width:1.5;stroke-dasharray:3 4;opacity:.7}
.cxs .x{stroke:var(--ink);stroke-width:1;opacity:0}.cxs.act .x{opacity:.55}
.cxs [data-i].on{opacity:1;stroke:var(--ink);stroke-width:1.5}
.cxs .pt{fill:var(--cx1);opacity:.55;stroke:var(--panel);stroke-width:1}.cxs .pt.big{opacity:.95}
.cxs .hx{fill:transparent}
.cxl{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:6px;font:500 12px var(--fb);color:var(--muted)}
.cxl i{display:inline-block;width:14px;height:4px;border-radius:2px;margin-right:6px;vertical-align:middle;background:var(--cx1)}
.cxl i.s1{background:var(--cx2)}.cxl i.lg-good{background:var(--tl-g)}.cxl i.lg-ok{background:var(--tl-y)}.cxl i.lg-bad{background:var(--tl-r)}
.cxl i.dim{opacity:.35}.cxl i.rf{height:0;border-top:2px dashed var(--ink);background:none;opacity:.7;border-radius:0}
.cx236c{display:flex;gap:8px;overflow-x:auto;scrollbar-width:none;margin:10px -4px 0;padding:0 4px 2px}
.cx236c::-webkit-scrollbar{display:none}
.cx236c button,.cx236t button{flex:none;min-height:36px;padding:0 13px;border-radius:99px;border:1px solid var(--line);background:none;color:var(--ink);font:550 13px var(--fb)}
.cx236c button[aria-pressed=true],.cx236t button[aria-pressed=true]{background:var(--ink);color:var(--bg);border-color:transparent}
.cx236t{display:flex;gap:6px;margin-top:10px}
.cx236p{margin:10px 0 0;font:400 13.5px/1.45 var(--fb);color:var(--muted)}.cx236p b{color:var(--ink);font-weight:650}
.rkr em{font-style:normal}.rkr>span:first-child em{display:block;font:400 11.5px/1.3 var(--fb);color:var(--muted)}
.rkr>b em{display:block;font:500 11.5px/1.3 var(--fb);color:var(--muted)}
.tblw.expandable{cursor:auto}.tblw.expandable::after{display:none!important}
.tx236{display:block;min-height:40px;margin:6px 0 0;padding:0;border:0;background:none;color:var(--acc);font:600 13.5px var(--fb)}
:root[data-theme="light"] .tx236{color:#BF4706}
#pop236{position:fixed;inset:0;margin:auto;width:min(560px,calc(100vw - 24px));max-width:none;max-height:min(78dvh,720px);padding:0;border:1px solid var(--line);border-radius:20px;background:var(--panel);color:var(--ink);overflow:hidden}
#pop236[open]{display:flex;flex-direction:column}
#pop236::backdrop{background:rgba(0,0,0,.6)}
#pop236 header{display:flex;align-items:center;gap:10px;padding:12px 8px 8px 16px}
#pop236 header b{flex:1;min-width:0;font:700 17px/1.25 var(--fd)}
#pop236 header button{flex:none;width:44px;height:44px;border:0;border-radius:12px;background:var(--panel2);color:var(--ink);display:grid;place-items:center}
#pop236 header svg{width:20px;height:20px}
#pop236 .pb{overflow:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch;padding:0 14px 16px}
#pop236 .pb .tblw{overflow-x:auto;margin:0}
#pop236 table{width:100%;font-size:12.5px;min-width:0!important}#pop236 th,#pop236 td{padding:10px 3px!important;white-space:nowrap;font-size:12.5px!important}#pop236 td:nth-child(2){white-space:normal}#pop236 td:first-child,#pop236 th:first-child{padding-left:0!important}#pop236 td:last-child,#pop236 th:last-child{padding-right:0!important}
#pop236 th{letter-spacing:0!important;text-transform:none!important;font-size:12px!important}
#pop236 .tx236{display:none}
@media (prefers-reduced-motion:no-preference){#pop236[open]{animation:pop236 .16s ease-out}@keyframes pop236{from{opacity:0;transform:scale(.97)}to{opacity:1;transform:none}}}
.spk236{display:inline-flex;flex-direction:column;gap:2px}.spk236 em{font:400 11px/1.2 var(--fb);color:var(--muted);font-style:normal}
</style>`);

/* ---------- B: popup ---------- */
function pop236(title,html){let d=document.getElementById("pop236");if(!d){d=document.createElement("dialog");d.id="pop236";document.body.appendChild(d);
    d.addEventListener("click",e=>{if(e.target===d||e.target.closest("[data-popx]")){e.stopPropagation();d.close();}});
    d.addEventListener("close",()=>{d.innerHTML="";});addEventListener("popstate",()=>{if(d.open)d.close();});
    d.addEventListener("touchmove",e=>{if(e.target===d&&e.cancelable)e.preventDefault();},{passive:false});}
  d.innerHTML=`<header><b id="pop236t">${esc(title)}</b><button type="button" data-popx aria-label="Close"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg></button></header><div class="pb" data-nolink>${html}</div>`;
  d.setAttribute("aria-labelledby","pop236t");if(!d.open)d.showModal();}
document.addEventListener("keydown",e=>{const d=document.getElementById("pop236");if(e.key==="Escape"&&d&&d.open){e.preventDefault();e.stopImmediatePropagation();d.close();}},true);
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-tx236]");if(!b)return;e.preventDefault();e.stopPropagation();
  const t=b.previousElementSibling,sec=b.closest("section,.pan"),h=sec&&sec.querySelector("h2");if(t)pop236(h?h.textContent.trim():"Full table",t.outerHTML);},true);
decorate=(function(prev){return function(root){prev(root);try{if(!root)return;root.querySelectorAll(".tblw").forEach(w=>{if(w.closest("#pop236")||(w.nextElementSibling&&w.nextElementSibling.matches("[data-tx236]")))return;
  if(w.querySelectorAll("thead th").length>=7)w.insertAdjacentHTML("afterend",'<button type="button" class="tx236" data-tx236>See full table</button>');});}catch(e){}};})(decorate);

/* ---------- C: charts ---------- */
const CXF=v=>v==null?"–":Math.abs(v)>=1000?Math.round(v).toLocaleString("en-US"):Number.isInteger(+(+v).toFixed(1))?String(Math.round(v)):(+v).toFixed(1);
function cxTicks(lo,hi,n=3){const r=(hi-lo)||1,raw=r/n,p=Math.pow(10,Math.floor(Math.log10(raw))),st=[1,2,2.5,5,10].map(k=>k*p).find(x=>x>=raw)||raw;const a=[];for(let v=Math.floor(lo/st+1e-9)*st;v<hi+st*.999;v+=st)a.push(+v.toFixed(6));return a;}
/* o: title, sub, read:[[big,rest]...], xs, svg, W, H, legend, xy (2D points), dflt */
function cxFig(o){const D=o.dflt??o.read.length-1,R=x=>`<b>${esc(x[0])}</b><span>${esc(x[1]||"")}</span>`;
  return `<figure class="cx" data-nolink><figcaption><b>${esc(o.title)}</b>${o.sub?`<span>${esc(o.sub)}</span>`:""}</figcaption><div class="cxr">${R(o.read[D]||["",""])}</div>
  <svg class="cxs" viewBox="0 0 ${o.W} ${o.H}" role="img" tabindex="0" aria-label="${esc(o.title)}. ${esc(o.read.slice(0,24).map(r=>r.join(" ")).join("; "))}" data-cx="${esc(JSON.stringify({r:o.read,x:o.xs.map(v=>+v.toFixed(1)),y:o.ys?o.ys.map(v=>+v.toFixed(1)):null,W:o.W,H:o.H,i:D}))}"><rect class="hx" width="${o.W}" height="${o.H}"/>${o.svg}</svg>${o.legend?`<div class="cxl">${o.legend}</div>`:""}</figure>`;}
const cxLeg=a=>a.map(([c,n])=>`<span><i class="${/^(good|ok|bad)$/.test(c)?"lg-"+c:c}"></i>${esc(n)}</span>`).join("");
const cxLab=l=>String(l).replace(/^W(\d+)$/,"Week $1").replace(/^’(\d\d)$/,"20$1");
/* bars: v[], labels[], o{title,sub,fmt,unit,min,max,cls(v,i),proj[],ref{v,l},read(i),sub2[],legend} */
function cxBars(v,labels,o){const W=340,n=v.length,H=o.h||186,P=[18,8,o.sub2?36:22,38];const F=o.fmt||CXF,all=[...v.filter(x=>x!=null),...(o.proj||[]).filter(x=>x!=null),...(o.ref?[o.ref.v]:[])];if(!n||!all.length)return "";
  const T=cxTicks(o.min??Math.min(0,...all),o.max??Math.max(...all,1)),lo=T[0],hi=o.max??Math.min(T[T.length-1],Math.max(...all,1)*1.06),Y=x=>P[0]+(1-(x-lo)/((hi-lo)||1))*(H-P[0]-P[2]),bw=(W-P[1]-P[3])/n,X=i=>P[3]+bw*(i+.5),w=Math.min(46,Math.max(3,bw*.68));
  const mx=v.indexOf(Math.max(...v.map(x=>x??-1e9))),every=Math.ceil(n/(n>12?7:12));const b0=Y(Math.max(lo,0));
  let tx="";const svg=T.filter(t=>t<=hi+1e-9).map(t=>`<line x1="${P[3]}" x2="${W-P[1]}" y1="${Y(t)}" y2="${Y(t)}" class="${t===0?"g0":"g"}"/><text x="${P[3]-6}" y="${Y(t)+4}" text-anchor="end">${esc((o.tick||F)(t))}</text>`).join("")
    +v.map((x,i)=>{if(x==null){if(n<=8)tx+=`<text x="${X(i)}" y="${b0-6}" text-anchor="middle">none</text>`;return "";}const y=Y(x),t=Math.min(y,b0),h=Math.max(1.5,Math.abs(y-b0)),r=Math.min(4,w/2,h);const d=x>=0?`M${X(i)-w/2} ${b0}V${t+r}q0 ${-r} ${r} ${-r}h${w-2*r}q${r} 0 ${r} ${r}V${b0}Z`:`M${X(i)-w/2} ${b0}V${t+h-r}q0 ${r} ${r} ${r}h${w-2*r}q${r} 0 ${r} ${-r}V${b0}Z`;
      tx+=n<=8||i===mx||i===n-1&&Math.abs(X(mx)-X(i))>30?`<text x="${X(i)}" y="${(x>=0?t-5:t+h+12)-(o.proj&&o.proj[i]!=null&&Math.abs(Y(o.proj[i])-t)<9&&Y(o.proj[i])<=t+2?8:0)}" class="v" text-anchor="middle">${esc(o.top?o.top(x,i):F(x))}</text>`:"";return `<path d="${d}" class="b ${o.cls?o.cls(x,i):i===n-1?"now":""}" data-i="${i}"/>`;}).join("")
    +(o.proj?o.proj.map((x,i)=>x==null?"":`<line x1="${X(i)-w/2-1}" x2="${X(i)+w/2+1}" y1="${Y(x)}" y2="${Y(x)}" class="p"/>`).join(""):"")
    +(o.ref?`<line x1="${P[3]}" x2="${W-P[1]}" y1="${Y(o.ref.v)}" y2="${Y(o.ref.v)}" class="ref"/>`:"")+tx
    +labels.map((l,i)=>(n<=12||(n-1-i)%every===0)&&l!==""?`<text x="${X(i)-(o.edge?bw/2:0)}" y="${H-(o.sub2?20:6)}" text-anchor="middle">${esc(l)}</text>${o.sub2?`<text x="${X(i)}" y="${H-6}" text-anchor="middle">${esc(o.sub2[i]||"")}</text>`:""}`:"").join("");
  const leg=[...(o.legend||[]),...(o.ref&&o.ref.l?[["rf",o.ref.l]]:[])];
  return cxFig({title:o.title,sub:o.sub,W,H,svg,xs:v.map((_,i)=>X(i)),read:v.map((x,i)=>o.read?o.read(i):x==null?["No games",o.rlab?o.rlab[i]:cxLab(labels[i])]:[F(x)+(o.unit?" "+o.unit:""),o.rlab?o.rlab[i]:cxLab(labels[i])]),legend:leg.length?cxLeg(leg):"",dflt:o.dflt});}
/* lines: series [{n,v}], labels, o{title,sub,fmt,unit,zero,read,rlab[]} */
function cxLine(S0,labels,o){const W=340,H=o.h||190,P=[20,14,24,38],n=labels.length,F=o.fmt||CXF,all=S0.flatMap(s=>s.v).filter(x=>x!=null);if(all.length<2)return "";
  const mn=o.min??Math.min(...all),mxv=o.max??Math.max(...all),pad=(mxv-mn)*.08,T=cxTicks(mn>=0&&(o.zero||mn-pad<mxv*.25)?0:mn-pad,mxv),lo=T[0],hi=Math.min(T[T.length-1],mxv+(mxv-T[0])*.06),X=i=>P[3]+i*(W-P[1]-P[3])/Math.max(1,n-1),Y=x=>P[0]+(1-(x-lo)/((hi-lo)||1))*(H-P[0]-P[2]);
  const every=Math.ceil(n/(n>10?7:10));const a=S0[0].v,mx=a.indexOf(Math.max(...a.map(x=>x??-1e9)));let li=n-1;while(li>0&&a[li]==null)li--;
  const segs=v=>{const g=[];let c=[];v.forEach((x,i)=>{if(x==null){if(c.length)g.push(c);c=[];}else c.push([X(i),Y(x)]);});if(c.length)g.push(c);return g;};
  const svg=T.filter(t=>t<=hi+1e-9).map(t=>`<line x1="${P[3]}" x2="${W-P[1]}" y1="${Y(t)}" y2="${Y(t)}" class="${t===0?"g0":"g"}"/><text x="${P[3]-6}" y="${Y(t)+4}" text-anchor="end">${esc(F(t))}</text>`).join("")
    +(S0.length===1?segs(a).filter(g=>g.length>1).map(g=>`<path class="a0" d="M${g.map(p=>p.join(" ")).join("L")}L${g[g.length-1][0]} ${Y(lo)}L${g[0][0]} ${Y(lo)}Z"/>`).join(""):"")+`<line class="x" y1="${P[0]}" y2="${H-P[2]}" x1="0" x2="0"/>`
    +S0.map((s,k)=>[k,s]).reverse().map(([k,s])=>segs(s.v).map(g=>`<path class="l${k}" d="M${g.map(p=>p.join(" ")).join("L")}"/>`).join("")+s.v.map((x,i)=>x==null?"":`<circle cx="${X(i)}" cy="${Y(x)}" r="${n>12?3:4}" class="d${k}" data-i="${i}"/>`).join("")).join("")
    +[...new Set([mx,li])].map((i,k)=>k&&Math.abs(X(mx)-X(li))<34?"":`<text x="${Math.min(W-6,X(i))}" y="${Y(a[i])-9}" class="v" text-anchor="${i===n-1?"end":i===0?"start":"middle"}">${esc(F(a[i]))}</text>`).join("")
    +labels.map((l,i)=>n<=10||(n-1-i)%every===0?`<text x="${X(i)}" y="${H-5}" text-anchor="${i===n-1&&n>1?"end":i===0?"start":"middle"}">${esc(l)}</text>`:"").join("");
  const u=o.unit?" "+o.unit:"",rl=o.rlab||labels.map(cxLab);
  return cxFig({title:o.title,sub:o.sub,W,H,svg,xs:labels.map((_,i)=>X(i)),read:labels.map((l,i)=>o.read?o.read(i):[F(a[i])+u,rl[i]+(S0[1]&&S0[1].v[i]!=null?` · ${S0[1].n.toLowerCase()} ${F(S0[1].v[i])}`:"")]),legend:S0.length>1?cxLeg(S0.map((s,i)=>["s"+i,s.n])):"",dflt:li});}
/* touch, mouse and keyboard readout: nothing in the page moves, only the line above the chart changes */
(function(){let cur=null,x0=0,y0=0;const set=(svg,i)=>{let D=svg._cx;if(!D){try{D=svg._cx=JSON.parse(svg.dataset.cx);}catch(e){return;}}i=Math.max(0,Math.min(D.r.length-1,i));if(svg._i===i)return;svg._i=i;const f=svg.closest(".cx"),r=f&&f.querySelector(".cxr"),t=D.r[i];if(!r||!t)return;
    r.firstElementChild.textContent=t[0];r.lastElementChild.textContent=t[1]||"";svg.classList.add("act");svg.querySelectorAll("[data-i].on").forEach(e=>e.classList.remove("on"));svg.querySelectorAll(`[data-i="${i}"]`).forEach(e=>e.classList.add("on"));const l=svg.querySelector(".x");if(l){l.setAttribute("x1",D.x[i]);l.setAttribute("x2",D.x[i]);}};
  const at=(svg,e)=>{const D=svg._cx||(svg._cx=JSON.parse(svg.dataset.cx)),b=svg.getBoundingClientRect(),x=(e.clientX-b.left)/b.width*D.W,y=(e.clientY-b.top)/b.height*D.H;let k=0,m=1e9;D.x.forEach((v,i)=>{const d=D.y?Math.hypot(v-x,D.y[i]-y):Math.abs(v-x);if(d<m){m=d;k=i;}});set(svg,k);};
  document.addEventListener("pointerdown",e=>{const s=e.target.closest&&e.target.closest("svg.cxs");cur=s||null;if(s)at(s,e);},{passive:true});
  document.addEventListener("pointermove",e=>{const s=e.pointerType==="mouse"?e.target.closest&&e.target.closest("svg.cxs"):cur;if(s)at(s,e);},{passive:true});
  ["pointerup","pointercancel"].forEach(k=>document.addEventListener(k,()=>{cur=null;},{passive:true}));
  document.addEventListener("keydown",e=>{const s=e.target.closest&&e.target.closest("svg.cxs");if(!s||(e.key!=="ArrowLeft"&&e.key!=="ArrowRight"))return;e.preventDefault();e.stopPropagation();const D=s._cx||(s._cx=JSON.parse(s.dataset.cx));set(s,(s._i??D.i)+(e.key==="ArrowRight"?1:-1));},true);})();
/* the old chart functions, same arguments, now drawn by the figure above (titles come from the call sites) */
chLine=function(series,labels,opt={}){return cxLine(series,labels,Object.assign({title:series.map(s=>s.n).join(" vs ")},opt,{h:190}));};
chBars=function(vals,labels,opt={}){const mp=c=>/\bhi\b/.test(c)?"good":/\bmid\b/.test(c)?"ok":/\bn\b/.test(c)?"n":"bad";
  return cxBars(vals,labels,{title:opt.title||"",sub:opt.sub,unit:opt.unit,min:opt.min,max:opt.max,fmt:opt.fmt||(opt.pct?v=>Math.round(v)+"%":null),top:opt.top,cls:opt.cls?(v,i)=>mp(opt.cls(v,i)):null,ref:opt.ref,legend:opt.legend,read:opt.read,rlab:opt.rlab,h:176});};
chHist=function(vals){if(vals.length<3)return "";const a=vals.slice().sort((x,y)=>x-y),av=a.reduce((s,x)=>s+x,0)/a.length,st=(a[a.length-1]-a[0])>120?20:10,lo=Math.floor(a[0]/st)*st,n=Math.floor((a[a.length-1]-lo)/st)+1,c=Array(n).fill(0);a.forEach(v=>c[Math.floor((v-lo)/st)]++);const ai=Math.floor((av-lo)/st);
  return cxBars(c,c.map((_,i)=>String(lo+i*st)),{title:"Weeks at each score",sub:`Each bar covers ${st} points. Your average week is ${f1(av)}.`,cls:(v,i)=>i===ai?"now":"",edge:1,tick:v=>Number.isInteger(v)?String(v):"",read:i=>[`${c[i]} week${c[i]===1?"":"s"}`,`scored ${lo+i*st}–${lo+(i+1)*st-1} points${i===ai?" · your average":""}`],dflt:ai,legend:[["","Bright bar: where your average falls"]]});};
chScatter=function(pts,o={}){if(!pts.length)return "";const W=340,H=300,P=[14,12,40,38],T=cxTicks(0,Math.max(10,...pts.flatMap(p=>[p.x,p.y])),4),mx=T[T.length-1],X=v=>P[3]+v/mx*(W-P[1]-P[3]),Y=v=>P[0]+(1-v/mx)*(H-P[0]-P[2]);const best=pts.map((p,i)=>[p.y-p.x,i]).sort((a,b)=>b[0]-a[0])[0][1],B=pts[best],nm=String(B.t||"").split(":")[0];
  const svg=T.map(t=>`<line x1="${P[3]}" x2="${W-P[1]}" y1="${Y(t)}" y2="${Y(t)}" class="g"/><text x="${P[3]-6}" y="${Y(t)+4}" text-anchor="end">${CXF(t)}</text><text x="${X(t)}" y="${H-P[2]+15}" text-anchor="middle">${CXF(t)}</text>`).join("")+`<line x1="${X(0)}" y1="${Y(0)}" x2="${X(mx)}" y2="${Y(mx)}" class="ref"/><text x="${X(0)+8}" y="${Y(mx)+14}" class="v">Better after</text><text x="${X(mx)-4}" y="${Y(0)-8}" class="v" text-anchor="end">Worse after</text><text x="${(W+P[3])/2}" y="${H-4}" text-anchor="middle">${esc(o.xl||"")}</text>`
    +pts.map((p,i)=>`<circle cx="${X(p.x)}" cy="${Y(p.y)}" r="${(p.r||4)+1}" class="pt${/hi/.test(p.c||"")||p.r>=5?" big":""}" data-i="${i}"/>`).join("");
  return cxFig({title:o.title||`${o.yl} vs ${o.xl}`,sub:o.sub||`Up: ${o.yl}. Right: ${o.xl}.`,W,H,svg,xs:pts.map(p=>X(p.x)),ys:pts.map(p=>Y(p.y)),read:pts.map(p=>[String(p.t||"").split(":")[0],String(p.t||"").split(":").slice(1).join(":").trim()]),dflt:best,legend:`<span>Tap a dot for the player. Shown: ${esc(nm)}, your best gain.</span>`});};
lineChart=function(rows,o={}){if(!rows.length)return "";const hp=rows.some(r=>r.proj!=null),avg=rows.reduce((s,r)=>s+r.pts,0)/rows.length,wk=rows.map(r=>r.wk!=null?"W"+r.wk:r.lab);
  return cxBars(rows.map(r=>r.pts),wk,{title:o.title||"Fantasy points by week",sub:hp?"Bar: points scored. Blue line: what was projected.":"This league’s scoring. The latest week is the bright bar.",proj:hp?rows.map(r=>r.proj):null,ref:{v:avg,l:`Average ${f1(avg)}`},legend:hp?[["","Scored"],["s1","Projected"]]:null,fmt:f1,tick:CXF,top:v=>rows.length>8?String(Math.round(v)):f1(v),
    read:i=>{const r=rows[i],d=r.proj!=null?r.pts-r.proj:r.pts-avg;return [f1(r.pts)+" pts",`${r.wk!=null?"Week "+r.wk:r.lab}${r.wk!=null&&r.lab&&!/^W\d/.test(r.lab)?" vs "+String(r.lab).replace(/^(vs|@)\s*/,""):""} · ${f1(Math.abs(d))} ${d>=0?"above":"below"} ${r.proj!=null?"projection":"average"}`];}});};
spark=(function(prev){return function(vals,w,h,cap){let s=prev(vals,w,h);if(!s)return s;const v=vals,W=w||96,H=h||28;if(!/<circle/.test(s)){const mn=Math.min(...v),r=(Math.max(...v)-mn)||1;s=s.replace("</svg>",`<circle cx="${W-3}" cy="${H-3-(v[v.length-1]-mn)/r*(H-6)}" r="2.6" fill="var(--cx1)"/></svg>`);}return cap?`<span class="spk236">${s}<em>${esc(cap)}</em></span>`:s;};})(spark);
/* win-odds calibration (Report card) */
e8Calib=function(){const C=(RPT.win_odds||{}).calib||[];if(!C.length)return "";const W=340,H=300,P=[14,12,40,42],X=v=>P[3]+v*(W-P[1]-P[3]),Y=v=>P[0]+(1-v)*(H-P[0]-P[2]),p=v=>Math.round(v*100)+"%",mx=Math.max(...C.map(c=>c.n));
  const svg=[0,.25,.5,.75,1].map(t=>`<line x1="${P[3]}" x2="${W-P[1]}" y1="${Y(t)}" y2="${Y(t)}" class="g"/><text x="${P[3]-6}" y="${Y(t)+4}" text-anchor="end">${p(t)}</text><text x="${X(t)}" y="${H-P[2]+15}" text-anchor="${t===1?"end":"middle"}">${p(t)}</text>`).join("")+`<line x1="${X(0)}" y1="${Y(0)}" x2="${X(1)}" y2="${Y(1)}" class="ref"/><text x="${(W+P[3])/2}" y="${H-4}" text-anchor="middle">Win chance Hashmark gave</text>`+C.map((c,i)=>`<circle cx="${X(c.said).toFixed(1)}" cy="${Y(c.won).toFixed(1)}" r="${(4+4*Math.sqrt(c.n/mx)).toFixed(1)}" class="pt big" data-i="${i}"/>`).join("");
  return cxFig({title:"Do the win chances come true?",sub:"Up: how often those teams really won. Dots on the dashed line are exactly right.",W,H,svg,xs:C.map(c=>X(c.said)),ys:C.map(c=>Y(c.won)),read:C.map(c=>[`Said ${p(c.said)}`,`won ${p(c.won)} · ${f0(c.n)} matchups`]),legend:cxLeg([["rf","Perfect"]])+`<span>Bigger dot: more matchups</span>`});};
/* ESPN win probability on the live game page */
lg175WP=function(G,sum){const wp=((sum&&sum.winprobability)||[]).map(x=>+x.homeWinPercentage||0),n=wp.length;if(n<2)return "";const st=Math.max(1,Math.floor(n/120)),v=wp.filter((_,i)=>i%st===0||i===n-1),W=340,H=190,P=[14,8,22,44],X=i=>P[3]+i*(W-P[1]-P[3])/(v.length-1),Y=x=>P[0]+(1-x)*(H-P[0]-P[2]),nm=x=>x>=.5?[G.h,x]:[G.a,1-x],d="M"+v.map((x,i)=>X(i).toFixed(1)+" "+Y(x).toFixed(1)).join("L"),L=v[v.length-1];
  const svg=[[1,G.h+" 100%"],[.5,"50%"],[0,G.a+" 100%"]].map(([t,l])=>`<line x1="${P[3]}" x2="${W-P[1]}" y1="${Y(t)}" y2="${Y(t)}" class="${t===.5?"g0":"g"}"/><text x="${P[3]-5}" y="${Y(t)+4}" text-anchor="end">${esc(l.replace(" 100%",""))}</text>`).join("")+`<line class="x" y1="${P[0]}" y2="${H-P[2]}" x1="0" x2="0"/><path class="l0" d="${d}"/><circle class="d0" cx="${X(v.length-1)}" cy="${Y(L)}" r="5"/><text x="${P[3]}" y="${H-5}">Kickoff</text><text x="${W-P[1]}" y="${H-5}" text-anchor="end">Latest play</text>`;
  return `<section class="pan mt"><div class="row sp"><h2>Win probability</h2><span class="tag">ESPN</span></div>${cxFig({title:"Who’s likely to win, play by play",sub:`Closer to the top: ${G.h}. Closer to the bottom: ${G.a}.`,W,H,svg,xs:v.map((_,i)=>X(i)),read:v.map((x,i)=>{const [t,q]=nm(x);return [`${t} ${Math.round(q*100)}%`,i===v.length-1?"latest play":`${Math.round(i/(v.length-1)*100)}% of plays in`];})})}</section>`;};

/* ---------- D: college season explorer ---------- */
const CFB236={QB:[["pyd","Passing yards",1],["ptd","Passing TDs",1],["ypa","Yards per attempt",0,l=>l.att?l.pyd/l.att:null],["cmpp","Completion %",0,l=>l.att?l.cmp/l.att*100:null,v=>Math.round(v)+"%"],["ruyd","Rushing yards",1],["int","Interceptions",1,null,null,-1]],
  RB:[["ruyd","Rushing yards",1],["ypc","Yards per carry",0,l=>l.car?l.ruyd/l.car:null],["rutd","Rushing TDs",1],["rec","Catches",1],["ryd","Receiving yards",1],["scr","Share of team yards",0,l=>l.scrim!=null?l.scrim*100:null,v=>Math.round(v)+"%"]],
  WR:[["ryd","Receiving yards",1],["rec","Catches",1],["tgt","Targets",1],["rtd","Receiving TDs",1],["ypr","Yards per catch",0,l=>l.rec?l.ryd/l.rec:null],["domp","Dominator rating",0,l=>l.dom!=null?l.dom*100:null,v=>Math.round(v)+"%"]]};CFB236.TE=CFB236.WR;
const CQ236={QB:["att",150,"pass attempts","pass attempts"],RB:["car",75,"carries","carries"],WR:["rec",20,"catches","catches"],TE:["rec",15,"catches","catches"]};
function cfb236Val(l,d,pg){let v=d[3]?d[3](l):l[d[0]];if(v==null&&/^(int|ptd|ruyd|rutd|rtd)$/.test(d[0]))v=0;if(v==null)return null;return pg&&d[2]?(l.g?v/l.g:null):v;}
function cfb236(p){const defs=(CFB236[p.pos]||[]).filter(d=>p.seasons.some(l=>cfb236Val(l,d)));if(!defs.length)return "";const st=S.cx236||(S.cx236={});const d=defs.find(x=>x[0]===st[p.pos])||defs[0],pg=!!(st.pg&&d[2]),L=p.seasons,F=d[4]||(v=>pg||!d[2]?f1(v):CXF(v)),V=L.map(l=>cfb236Val(l,d,pg)),q=CQ236[p.pos],enough=l=>(l[q[0]]||0)>=q[1],A=L[L.length-1],now=+CFB.season;
  const pool=Object.values(CFB.p).filter(x=>x.pos===p.pos).map(x=>x.seasons&&x.seasons[x.seasons.length-1]).filter(l=>l&&+l.y===now&&enough(l)).map(l=>cfb236Val(l,d,pg)).filter(v=>v!=null).sort((a,b)=>a-b),med=pool.length>=15?pool[Math.floor(pool.length/2)]:null,v=V[V.length-1];
  let line="";if(v!=null){const who=`${p.pos}s with ${q[1]}+ ${q[2]}`;if(+A.y===now&&enough(A)&&pool.length>=15){const b=pool.filter(x=>d[5]===-1?x>v:x<v).length/pool.length;line=`In ${A.y} that beat <b>${Math.round(b*100)}%</b> of ${pool.length} college ${who}${d[5]===-1?" (fewer is better)":""}.`;}else if(!enough(A))line=`Small sample: ${A[q[0]]||0} ${q[3]} in ${A.y}.`;
    const pi=L.length-2,pv=pi>=0?V[pi]:null;if(pv&&enough(L[pi])&&enough(A)){const c=(v-pv)/pv;line+=` ${Math.abs(c)<.02?`About the same as ${L[pi].y}.`:`${c>0?"Up":"Down"} <b>${Math.round(Math.abs(c)*100)}%</b> from ${L[pi].y}.`}`;}}
  const small=L.some(l=>!enough(l)),bars=cxBars(V,L.map(l=>String(l.y)),{title:d[1]+(pg?" per game":"")+" by season",sub:`${[...new Set(L.map(l=>l.team))].join(" → ")}`,fmt:F,sub2:L.map(l=>`${l.g||0} games`),cls:(x,i)=>!enough(L[i])?"dim":i===L.length-1?"now":"",ref:med!=null?{v:med,l:`Typical ${p.pos} starter in ${now}: ${F(med)}`}:null,legend:small?[["dim",`Faded: under ${q[1]} ${q[2]}`]]:null,
    read:i=>[F(V[i]),`${d[1].replace(/^[A-Z](?=[a-z])/,m=>m.toLowerCase())}${pg?" per game":""} · ${L[i].y}${d[2]&&!pg&&L[i].g?`, ${f1(cfb236Val(L[i],d,true))} a game`:`, ${L[i][q[0]]||0} ${q[3]}`}`],h:214});
  return `<div class="cx236" data-cxp="${esc(p.id)}"><div class="cx236c" role="group" aria-label="Stat">${defs.map(x=>`<button type="button" data-cxs="${x[0]}" aria-pressed="${x===d}">${x[1]}</button>`).join("")}</div>${bars}<p class="cx236p">${line}</p>${d[2]?`<div class="cx236t" role="group" aria-label="Total or per game"><button type="button" data-cxg="0" aria-pressed="${!pg}">Season total</button><button type="button" data-cxg="1" aria-pressed="${pg}">Per game</button></div>`:""}</div>`;}
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-cxs],[data-cxg]");if(!b)return;const w=b.closest(".cx236"),p=w&&CFB&&CFB.p[w.dataset.cxp];if(!p)return;e.preventDefault();e.stopPropagation();const st=S.cx236||(S.cx236={});if(b.dataset.cxs)st[p.pos]=b.dataset.cxs;else st.pg=b.dataset.cxg==="1";
  const c=w.querySelector(".cx236c"),x=c?c.scrollLeft:0,t=document.createElement("div");t.innerHTML=cfb236(p);const n=t.firstElementChild;w.replaceWith(n);const nc=n.querySelector(".cx236c");if(nc)nc.scrollLeft=x;const f=n.querySelector(b.dataset.cxs?`[data-cxs="${b.dataset.cxs}"]`:`[data-cxg="${b.dataset.cxg}"]`);if(f)f.focus({preventScroll:true});},true);
/* which season a Profile number comes from */
function cfb236From(p,k,v,raw){const E={ypa:l=>l.att>=100?l.pyd/l.att:null,cmp:l=>l.att>=100?l.cmp/l.att:null,tdint:l=>l.att>=100?((l.ptd||0)+1)/((l.int||0)+1):null,rush:l=>l.g?(l.ruyd||0)/l.g:null,dom:l=>l.dom,yptpa:l=>l.yptpa,ts:l=>l.ts,ypr:l=>l.rec?(l.ryd||0)/l.rec:null,x20:l=>l.g?(l.x20||0)/l.g:null,x15:l=>l.g?(l.x15||0)/l.g:null,scrim:l=>l.scrim,rs:l=>l.rs,ypc:l=>l.car?l.ruyd/l.car:null,rtd:l=>l.rutd}[k];if(!E)return "";
  const l=p.seasons.find(l=>{const x=E(l);return x!=null&&Math.abs(x-v)<=Math.max(.002,Math.abs(v)*.004);});if(!l)return "";if(k==="tdint"&&raw)return `${l.ptd||0}–${l.int||0}`;
  return p.pos==="QB"?(k==="rush"?`${l.y}: ${l.car||0} rushes`:`${l.y}: ${l.att} passes`):p.pos==="RB"?(k==="ts"?`${l.y}: ${l.rec||0} catches`:`${l.y}: ${l.car||0} carries`):`${l.y}: ${l.rec||0} catches`;}
/* /v236 */
