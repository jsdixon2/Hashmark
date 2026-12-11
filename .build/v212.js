/* v212 (owner 2026-12-11 "use PostHog"): anonymous usage statistics. A random id made on this device (LS hm_aid), never
   linked to the Sleeper username, league or team. Events: page opened (route name only), app opened, leagues loaded (count
   and types of leagues, load time), demo opened, player/team card opened (kind only), share images, update prompt.
   Sent in small batches to data.hashmarkff.com/_p (our Worker forwards allowed events and properties to PostHog and keeps
   the visitor's IP away from it). Off when: Global Privacy Control or Do Not Track is on, the user turns it off on the
   Privacy page (LS hm_noan), automated browsers (navigator.webdriver: our own Instagram/QA jobs), and any host other than
   hashmarkff.com unless LS hm_an_test (QA, tagged qa:true). */
const AN212={q:[],url:"https://data.hashmarkff.com/_p",lastRoute:null,t0:Date.now(),timer:0,sid:null,sidAt:0};
function an212On(){try{if(localStorage.getItem("hm_noan")==="1")return false;const test=localStorage.getItem("hm_an_test")==="1";if(test)return true;
  if(!/^(www\.)?hashmarkff\.com$/.test(location.hostname))return false;if(navigator.webdriver)return false;
  if(navigator.globalPrivacyControl===true||navigator.doNotTrack==="1"||window.doNotTrack==="1")return false;
  return localStorage.getItem("hm_noan")!=="1";}catch(e){return false;}}
function an212Id(){try{let id=localStorage.getItem("hm_aid");if(!id||!/^[a-z0-9-]{16,40}$/.test(id)){id=(crypto.randomUUID?crypto.randomUUID():Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("")).toLowerCase();localStorage.setItem("hm_aid",id);AN212.newId=true;}return id;}catch(e){return null;}}
function an212Uuid7(){const t=Date.now(),r=crypto.getRandomValues(new Uint8Array(10)),h=t.toString(16).padStart(12,"0"),x=Array.from(r,b=>b.toString(16).padStart(2,"0")).join("");
  return `${h.slice(0,8)}-${h.slice(8,12)}-7${x.slice(0,3)}-${((parseInt(x.slice(3,4),16)&3)|8).toString(16)}${x.slice(4,7)}-${x.slice(7,19)}`;}
function an212Sid(){const now=Date.now();try{if(!AN212.sid){const s=JSON.parse(sessionStorage.getItem("hm_asid")||"null");if(s&&now-s.at<30*6e4){AN212.sid=s.id;AN212.sidAt=s.at;}}}catch(e){}
  if(!AN212.sid||now-AN212.sidAt>30*6e4)AN212.sid=an212Uuid7();AN212.sidAt=now;try{sessionStorage.setItem("hm_asid",JSON.stringify({id:AN212.sid,at:now}));}catch(e){}return AN212.sid;}
function an212Bucket(r){r=String(r||"home").split("?")[0];if(/^matchup-vs-/.test(r))return "matchup-vs";const b=r.split("-")[0].replace(/[^a-z0-9_]/gi,"").slice(0,30);return b||"home";}
function an212Base(){const w=innerWidth||0;let mode="out";try{mode=S.mode==="live"?(S.demo184?"demo":"live"):(document.querySelector("#gate.on")?"signin":"preview");}catch(e){}
  return {distinct_id:an212Id(),$session_id:an212Sid(),$lib:"hashmark-web",$host:"hashmarkff.com",$screen_width:w,device:w<600?"phone":w<1180?"tablet":"desktop",
    standalone:!!(matchMedia&&matchMedia("(display-mode: standalone)").matches||navigator.standalone),theme:document.documentElement.dataset.theme||"",mode,
    build:(typeof UP211!=="undefined"&&UP211.base)||"",qa:localStorage.getItem("hm_an_test")==="1"||undefined};}
function an212(e,p){try{if(!an212On())return;const base=an212Base();if(!base.distinct_id)return;AN212.q.push({e,t:new Date().toISOString(),p:{...base,...(p||{})}});
  if(AN212.q.length>=20)an212Flush();else if(!AN212.timer)AN212.timer=setTimeout(an212Flush,8000);}catch(e){}}
function an212Flush(beacon){clearTimeout(AN212.timer);AN212.timer=0;if(!AN212.q.length)return;const body=JSON.stringify({b:AN212.q.splice(0,60)});
  try{if(navigator.sendBeacon&&navigator.sendBeacon(AN212.url,new Blob([body],{type:"text/plain"})))return;}catch(e){}
  try{fetch(AN212.url,{method:"POST",body,keepalive:true,mode:"no-cors",headers:{"content-type":"text/plain"}}).catch(()=>{});}catch(e){}}
document.addEventListener("visibilitychange",()=>{if(document.hidden)an212Flush(true);});addEventListener("pagehide",()=>an212Flush(true));
function an212Page(){const r=route(),b=an212Bucket(r);if(b===AN212.lastRoute)return;AN212.lastRoute=b;an212("$pageview",{route:b,$current_url:"https://hashmarkff.com/#"+b,$pathname:"/"+b});}
/* page views: after each render (bucket changes only) */
render=(function(prev){return function(){const out=prev.apply(this,arguments);try{if(S.mode==="live"&&!document.querySelector("#gate.on"))an212Page();}catch(e){}return out;};})(render);
/* app open + first sign-in screen view */
setTimeout(()=>{an212Id();const returning=!AN212.newId;let ref="";try{ref=document.referrer?new URL(document.referrer).hostname:"";if(/hashmarkff\.com$/.test(ref))ref="";}catch(e){}
  an212("app_open",{returning,$referring_domain:ref||undefined,launch_ms:Math.round(performance.now())});
  if(document.querySelector("#gate.on"))an212("signin_view",{returning});},1500);
/* leagues loaded: counts by type only */
function an212Leagues(){try{const Ls=(S.leagues||[]).filter(L=>L&&L.id!=="demo");const c={dynasty:0,keeper:0,redraft:0,other:0,superflex:0,idp:0};const sz=new Set();
  Ls.forEach(L=>{const t=L.type===2?"dynasty":L.type===1?"keeper":L.type===0?"redraft":"other";c[t]++;if(L.qb==="sf")c.superflex++;if((L.slots||[]).some(s=>/^(DL|LB|DB|IDP)/.test(s)))c.idp++;if(L.teams)sz.add(L.teams.length);});
  return {leagues:Ls.length,...c,sizes:[...sz].sort((a,b)=>a-b).join(",")};}catch(e){return {};}}
connectSleeper=(function(prev){return async function(u){const t=performance.now(),demo=u==="demo";let ok=false,err="";
  try{const r=await prev.apply(this,arguments);ok=S.mode==="live";return r;}catch(e){err=String(e&&e.message||e).slice(0,60);throw e;}
  finally{try{const ms=Math.round(performance.now()-t);if(demo){if(ok)an212("demo_open",{ms});}
    else if(ok){let first=false;try{first=localStorage.getItem("hm_an_ok")!=="1";localStorage.setItem("hm_an_ok","1");}catch(e){}an212("leagues_loaded",{ms,first,...an212Leagues()});}
    else an212("leagues_failed",{ms,error:err?err.replace(/[^\w .:-]/g,"").slice(0,60):"no leagues"});}catch(e){}}};})(connectSleeper);
/* player / team cards: kind only */
openPS=(function(prev){return function(x){try{const k=typeof x==="string"?x.split("-")[0].replace(/[^a-z]/gi,"").slice(0,20):(x&&x.k?String(x.k).slice(0,20):"sheet");an212("sheet_open",{kind:k||"sheet"});}catch(e){}return prev.apply(this,arguments);};})(openPS);
/* shares */
c141Image=(function(prev){return function(){an212("share",{kind:"trade"});return prev.apply(this,arguments);};})(c141Image);
awImage=(function(prev){return function(){an212("share",{kind:"award"});return prev.apply(this,arguments);};})(awImage);
wr194Img=(function(prev){return function(){an212("share",{kind:"wrapped"});return prev.apply(this,arguments);};})(wr194Img);
tm177Share=(function(prev){return function(){an212("share",{kind:"time_machine"});return prev.apply(this,arguments);};})(tm177Share);
/* update prompt (v211) */
up211Pill=(function(prev){return function(){const had=!!document.getElementById("up211");const r=prev.apply(this,arguments);if(!had)an212("update_prompt",{action:"shown"});return r;};})(up211Pill);
document.addEventListener("click",e=>{if(e.target&&e.target.closest&&e.target.closest("#up211")){an212("update_prompt",{action:"refresh"});an212Flush(true);}},true);
/* Privacy page switch (rendered by the vLegal wrapper below) */
vLegal=(function(prev){return function(){let h=prev.apply(this,arguments);try{let off=false;try{off=localStorage.getItem("hm_noan")==="1";}catch(e){}
  const gpc=navigator.globalPrivacyControl===true||navigator.doNotTrack==="1";
  const box=`<h3>Your choice</h3><p>${gpc?"Your browser asks sites not to track you, so Hashmark sends no usage statistics from this device.":off?"Usage statistics are off on this device.":"Usage statistics are on. Turning them off takes effect right away."}</p>${gpc?"":`<button class="btn ghost" data-an212="${off?"on":"off"}">${off?"Turn usage statistics back on":"Turn off usage statistics"}</button>`}`;
  const i=h.indexOf("<h3>What Hashmark doesn't do</h3>");if(i>0)h=h.slice(0,i)+box+h.slice(i);}catch(e){}return h;};})(vLegal);
document.addEventListener("click",e=>{const b=e.target&&e.target.closest&&e.target.closest("[data-an212]");if(!b)return;e.preventDefault();
  try{if(b.dataset.an212==="off"){an212("analytics_off",{});an212Flush(true);localStorage.setItem("hm_noan","1");AN212.q.length=0;}else localStorage.removeItem("hm_noan");}catch(e){}render();});
/* /v212 */
