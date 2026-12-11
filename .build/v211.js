/* v211 (owner 2026-12-11 "yes"): (1) update check. Phones keep an open app in memory for days, so fixes only arrived after
   a full close (6 crash reports of a bug fixed two days earlier). The app fingerprints its own page 20 s after launch,
   checks again on return to the app (away 60 s+, at most every 5 min) and every 30 min while open. New version found:
   reload by itself when coming back after 30+ min on a page with nothing to lose (Huddle, matchups, team pages, Gameday,
   no sheet open); otherwise a "New version ready · Refresh" pill above the dock. (2) Player card line for the v208 next
   man up boost: who is out and the projection before the boost. */
const UP211={base:null,last:0,ready:false,hidAt:0,busy:false};
async function up211Hash(){try{const r=await fetch("/",{cache:"no-cache",credentials:"same-origin"});if(!r.ok)return null;const tx=await r.text();
  if(tx.length<50000||tx.indexOf("/* ===== boot ===== */")<0)return null;let h=2166136261;for(let i=0;i<tx.length;i+=5){h^=tx.charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36)+"."+tx.length;}catch(e){return null;}}
function up211Safe(){try{const r=route();return !PS.length&&$("#sheet").hidden&&/^(home|matchup|league|team|myteam|roster|week|gameday|edges|tx|wire)/.test(r||"home")&&!document.querySelector("input:focus,textarea:focus,select:focus");}catch(e){return false;}}
function up211Pill(){if(document.getElementById("up211"))return;const b=document.createElement("button");b.id="up211";b.type="button";b.setAttribute("aria-label","Refresh to the new version");
  b.innerHTML=`<i></i>New version ready<b>Refresh</b>`;b.addEventListener("click",()=>location.reload());document.body.appendChild(b);}
async function up211Check(why){if(UP211.busy||!/^https?:/.test(location.protocol))return;UP211.busy=true;try{const h=await up211Hash();UP211.last=Date.now();if(!h)return;
  if(!UP211.base){UP211.base=h;return;}if(h===UP211.base)return;UP211.ready=true;
  if(why==="resume"&&up211Safe())location.reload();else up211Pill();}finally{UP211.busy=false;}}
setTimeout(()=>{const go=()=>up211Check("base");typeof requestIdleCallback==="function"?requestIdleCallback(go,{timeout:5000}):go();},20000);
setInterval(()=>{if(!document.hidden&&Date.now()-UP211.last>30*6e4)up211Check("timer");},6e4);
document.addEventListener("visibilitychange",()=>{if(document.hidden){UP211.hidAt=Date.now();return;}const away=UP211.hidAt?Date.now()-UP211.hidAt:0;
  if(UP211.ready){if(away>=30*6e4&&up211Safe())location.reload();else up211Pill();return;}
  if(away>=6e4&&Date.now()-UP211.last>5*6e4)up211Check(away>=30*6e4?"resume":"timer");});
document.head.insertAdjacentHTML("beforeend",`<style>#up211{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(84px + env(safe-area-inset-bottom,0px));z-index:40;display:flex;align-items:center;gap:10px;
padding:10px 12px 10px 14px;border-radius:999px;border:1px solid var(--line);background:color-mix(in srgb,var(--panel) 94%,transparent);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);
box-shadow:0 10px 30px rgba(0,0,0,.35);color:var(--ink,inherit);font:600 14px inherit;white-space:nowrap;cursor:pointer}
#up211 i{width:8px;height:8px;border-radius:50%;background:var(--acc)}#up211 b{background:var(--acc);color:#fff;border-radius:999px;padding:6px 12px;font-weight:700}
@media(min-width:1180px){#up211{bottom:24px}}</style>`);
/* (2) next man up line on the player card */
e8PlayerSec=(function(prev){return function(p){let html=prev.apply(this,arguments);try{if(!html||!p||p.pos!=="RB")return html;const h=hmProj(p);const n=h&&h.nm208;if(!n||!(n.f>1))return html;
  const T=nm208Team((LIVE.players[p.id]||{}).team||p.team),outs=(T.outs||[]).map(id=>{const x=LIVE.players[id]||{};return x.last_name||x.full_name||"";}).filter(Boolean);
  const who=outs.length?outs.join(" and ")+(outs.length>1?" are":" is")+" out":"The lead back is out",me=(p.name||"").split(" ").slice(1).join(" ")||p.name||"He";
  const line=`<p class="sub nm211">Up from ${f1(h.m/n.f)}: ${esc(who)}, so ${esc(me)} takes over most of the carries. In past seasons the back who stepped in beat his projection by about 2 points.</p>`;
  const i=html.lastIndexOf("</section>");return i>0?html.slice(0,i)+line+html.slice(i):html;}catch(e){return html;}};})(e8PlayerSec);
document.head.insertAdjacentHTML("beforeend",`<style>.nm211{margin-top:8px;padding:8px 10px;border-radius:12px;background:color-mix(in srgb,var(--acc) 10%,transparent)}</style>`);
/* /v211 */
