/* v226 (H-01, UX audit 2026-12-16): a number never shows an in-between value. v99's count-up animated every .num,
   .tb, .hxlab and .hdh it found: rows painted 0.0 and climbed (the audit saw 13.5 -> 20.7 caught mid-count), and the
   "tick on change" started from the last number stored under a key without the league, so after a league switch or a
   reused label a row could pass through values like -988.0 on its way to 23.1. Now: no count-up from 0 anywhere; only
   the headline numbers (.stbig, .hdsc, .hdwp) tick, between two real values of the same number in the same league, and
   never across a sign change. Plausibility guard on Hashmark's weekly projection: a player projection that comes out
   negative is shown as 0, above 60 (or not a number) as no projection, and either case files a crash report (er183). */
const NUM226=new Map();
m99Nums=function(v){if(RM())return;const r=route(),lg=(S.L&&S.L.id)||S.lid||"";
  v.querySelectorAll(".stbig,.hdsc,.hdwp").forEach(el=>{if(el.children.length>1||el.closest(".sheet"))return;const tx=el.textContent.trim();const m=tx.match(NUMRX);
    if(!m||/\d/.test(m[1])||/\d/.test(m[4])||/^(Top|Bottom)\b|#|rank/i.test(tx))return;
    const lab=((el.parentElement&&el.parentElement.textContent)||"").replace(/[\d.,%+−–-]/g,"").replace(/\s+/g," ").trim().slice(0,90);
    const key=lg+"|"+r+"|"+el.className+"|"+lab,to=(m[2]&&m[2]!=="+"?-1:1)*parseFloat(m[3].replace(",",".")),dec=(m[3].split(/[.,]/)[1]||"").length,prev=NUM226.get(key);NUM226.set(key,to);
    if(prev==null||prev===to||!isFinite(to)||!isFinite(prev)||el.querySelector("*"))return;
    if(Math.sign(prev)!==Math.sign(to)&&prev!==0&&to!==0)return;   // no pass through zero (a + / - sign would flip mid-count)
    const from=prev,t0=performance.now(),dur=450;
    const fmt=x=>m[1]+(x<0?(m[2]&&m[2]!=="+"?m[2]:"−"):(m[2]==="+"?"+":""))+Math.abs(x).toFixed(dec)+m[4];
    const step=t=>{if(!el.isConnected)return;const k=Math.min(1,(t-t0)/dur),e=1-Math.pow(1-k,3);el.textContent=k<1?fmt(from+(to-from)*e):tx;if(k<1)requestAnimationFrame(step);};
    el.dataset.m99=tx;el.textContent=fmt(from);requestAnimationFrame(step);});};
const PG226={QB:1,RB:1,WR:1,TE:1};
hmProj=(function(prev){return function(p){const r=prev.apply(this,arguments);try{if(!r||!p||!PG226[p.pos]||r.bye)return r;const x=r.m;
  if(typeof x!=="number"||!isFinite(x)||x>60){er183("proj226","implausible projection "+p.pos+" "+x,"");return null;}
  if(x<0){er183("proj226","negative projection "+p.pos+" "+x.toFixed(2),"");return Object.assign({},r,{m:0},r.lo!=null?{lo:Math.max(0,r.lo)}:{},r.hi!=null?{hi:Math.max(0,r.hi)}:{});}}catch(e){}return r;};})(hmProj);
