// H-01: numbers that change after a screen first shows. Opens the live demo and records every line of #view
// (numbers swapped for #, so a line keeps its identity) at every redraw for 8 s after a page appears, then reports
// lines whose numbers changed and any impossible value ever shown (a week projection below 0 or above 60, a
// 4-week total below 0). Two passes per route: COLD (route opened the moment the demo starts, like the audit saw it)
// and WARM (after everything has loaded). Live-scoring lines are listed separately.
// Usage: SITE=https://hashmarkff.com/ W=1440 node scripts/qa/h01_flicker.js   (Actions: needs Sleeper/cdn)
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';const W=+(process.env.W||1440);
const DUMP=process.env.NAMES==='dump';const ROUTES=(DUMP?'home':(process.env.ROUTES||'roster,waivers,players,matchup,home')).split(',');
const REC=()=>{window.__snaps=[];let t=0,pend=false;const grab=()=>{pend=false;const v=document.querySelector('#view');if(!v)return;
  const g=document.querySelector('#gate');if(g&&g.offsetParent!==null&&!document.querySelector('#view').innerText.trim())return;
  window.__snaps.push({t:performance.now(),h:location.hash,x:v.innerText});};
  const go=()=>new MutationObserver(()=>{if(!pend){pend=true;setTimeout(grab,60);}}).observe(document.documentElement,{subtree:true,childList:true,characterData:true});
  if(document.documentElement)go();else document.addEventListener('readystatechange',go,{once:true});};
function analyse(snaps,route){const S=snaps;if(!S.length)return {n:0,ch:[],bad:[],hs:[]};
  const t0=S[0].t;const first={},last={},seen={};const bad=new Set();
  for(const s of S){if(s.t-t0>8000)break;const L=s.x.split('\n').map(l=>l.trim()).filter(Boolean);
    const cnt={};for(const l of L){const shape=l.replace(/[−-]?\d[\d,]*\.?\d*/g,'#');if(!/#/.test(shape))continue;cnt[shape]=(cnt[shape]||0)+1;const k=shape+'§'+cnt[shape];
      if(!(k in first))first[k]={l,t:Math.round(s.t-t0)};last[k]={l,t:Math.round(s.t-t0)};
      // impossible values: weekly projections / points next to proj|pts|this wk, or a 4-week total
      for(const m of l.matchAll(/([−-]\d[\d,]*\.\d)\s*(?:pts|proj|points|this wk)?/g)){const v=+m[1].replace('−','-').replace(/,/g,'');if(v<-5)bad.add(`${Math.round(s.t-t0)}ms: ${l.slice(0,140)}`);}
      for(const m of l.matchAll(/(\d{2,3}\.\d)\s*(?:proj|this wk)/g)){if(+m[1]>60&&!/team|lineup|total|vs|Proj \d/i.test(l))bad.add(`${Math.round(s.t-t0)}ms: ${l.slice(0,140)}`);}}}
  const ch=[];for(const k in first)if(first[k].l!==last[k].l)ch.push(`${first[k].t}ms "${first[k].l.slice(0,110)}" -> ${last[k].t}ms "${last[k].l.slice(0,110)}"`);
  return {n:S.length,ch,bad:[...bad].slice(0,12),hs:[...new Set(S.map(s=>s.h))]};}
(async()=>{const b=await chromium.launch();let total=0;
  let wctx=null,wp=null;const werrs=[];
  for(const pass of ['cold','warm'])for(const r of ROUTES){
    let ctx,p,errs=[];
    if(pass==='cold'||!wp){ctx=await b.newContext({bypassCSP:true,viewport:{width:W,height:900},isMobile:W<700,hasTouch:W<700});await ctx.addInitScript(REC);p=await ctx.newPage();
      p.on('pageerror',e=>errs.push(e.message.slice(0,160)));await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');}
    if(pass==='warm'){if(!wp){wctx=ctx;wp=p;await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(30000);}
      p=wp;ctx=null;}
    if(pass==='cold'){await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000}).catch(()=>{});
      await p.evaluate(r=>{window.__snaps=[];location.hash='#'+r;},r);await p.waitForTimeout(12000);}
    else{await p.evaluate(()=>{location.hash='#trends';});await p.waitForTimeout(1500);await p.evaluate(r=>{window.__snaps=[];location.hash='#'+r;},r);await p.waitForTimeout(9000);}
    const snaps=await p.evaluate(()=>window.__snaps);
    if(DUMP&&snaps.length){const nl=x=>x.split('\n').filter(l=>/\d/.test(l)).slice(0,40).join(' ¦ ');console.log(`DUMP ${pass} first: `+nl(snaps[0].x));console.log(`DUMP ${pass} last: `+nl(snaps[snaps.length-1].x));}const a=analyse(snaps,r);const live=await p.evaluate(()=>{try{return !!(typeof liveSet==='function'?liveSet().size:0);}catch(e){return false;}});
    const ch=a.ch.filter(x=>!/LIVE|Q[1-4] |\bOT\b|Halftime/.test(x));total+=ch.length+a.bad.length;
    console.log(`\n== ${pass} #${r} (${(a.hs||[]).join(' ')}): ${a.n} redraws, ${ch.length} lines changed, ${a.bad.length} impossible values${live?' (games live)':''}${errs.length?', errors: '+errs.join(' | '):''}`);
    for(const x of a.bad)console.log('   IMPOSSIBLE '+x);for(const x of ch.slice(0,25))console.log('   CHANGED '+x);if(ch.length>25)console.log(`   ... ${ch.length-25} more`);
    if(ctx)await ctx.close();}
  if(wp){const d=await wp.evaluate(()=>{const o={};for(const x of Object.values(PL)){if(!['QB','RB','WR','TE'].includes(x.pos))continue;const r=hmProj(x);if(!r||typeof r.m!=='number')continue;const k=x.pos;o[k]=o[k]||{n:0,min:1e9,max:-1e9,neg:0,over:0};o[k].n++;o[k].min=Math.min(o[k].min,r.m);o[k].max=Math.max(o[k].max,r.m);if(r.m<0)o[k].neg++;if(r.m>60)o[k].over++;}return o;});
    console.log('\nhmProj by position (n, min, max, negative, over 60): '+Object.entries(d).map(([k,o])=>`${k} ${o.n} ${o.min.toFixed(1)} ${o.max.toFixed(1)} ${o.neg} ${o.over}`).join(' | '));}
  console.log(`\nTOTAL problems: ${total}`);await b.close();})();
