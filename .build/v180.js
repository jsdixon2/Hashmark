/* ===== v180 (owner: "a way to look at specific future/past weekly lineups on the roster page, like Sleeper"): Roster tab
   gets a "Lineup" card with a week switcher (‹ Week N ›, weeks 1-18) above the depth chart.
   Past weeks: Sleeper's matchups for that week (the lineup you actually started, bench, points, result vs that week's
   opponent). This week: the live/projected lineup the Matchup page uses. Future weeks: Sleeper's projection for that
   week in this league's scoring, the best lineup from your current roster (byes from the NFL schedule score 0), the
   scheduled opponent's best lineup the same way and a win chance (winProb). Fetched on demand, kept in memory. ===== */
const RW180={mu:{},proj:{},st:{}};
function rw180Load(L,w){const k=L.id+"|"+w;if(RW180.st[k])return RW180.st[k];RW180.st[k]="loading";
  const jobs=[sj(`${API}/league/${L.id}/matchups/${w}`).then(m=>{RW180.mu[k]=Array.isArray(m)?m:[];}).catch(()=>{RW180.mu[k]=[];})];
  if(w>S.week&&!RW180.proj[w])jobs.push(sj(`${API}/projections/nfl/regular/${S.season}/${w}`).then(p=>{RW180.proj[w]=norm(p);}).catch(()=>{RW180.proj[w]={};}));
  Promise.all(jobs).then(()=>{RW180.st[k]="ready";if(document.querySelector(".rw180"))render();});return "loading";}
function rw180Info(id){const p=PL[id];if(p)return {id,name:p.name,pos:p.pos,team:p.team,link:1};let m=null;try{m=kdMeta(id);}catch(e){}if(m)return {id,name:m.name,pos:m.pos,team:m.team};
  const q=(LIVE&&LIVE.players&&LIVE.players[id])||{};return {id,name:q.full_name||`${q.first_name||""} ${q.last_name||""}`.trim()||String(id),pos:q.position||"",team:q.team||""};}
function rw180Game(team,w){const G=(typeof NFLS!=="undefined"&&NFLS&&NFLS.length?NFLS:(typeof SCHALL!=="undefined"?SCHALL:null))||[];if(!G.length||!team||team==="FA")return undefined;
  const fx=t=>t==="LA"?"LAR":t;const g=G.find(x=>+x.wk===w&&(fx(x.a)===team||fx(x.h)===team));if(!g)return null;const home=fx(g.h)===team;
  return {opp:home?fx(g.a):fx(g.h),home,when:g.when||"",final:!!g.final,me:home?g.hs:g.as,them:home?g.as:g.hs};}
function rw180GameTxt(team,w){const g=rw180Game(team,w);if(g===undefined)return esc(team||"");if(g===null)return `<span class="rw180bye">BYE</span>`;
  const vs=`${g.home?"vs":"@"} ${esc(g.opp)}`;if(g.final&&g.me!=null)return `${vs} · ${g.me>g.them?"W":g.me<g.them?"L":"T"} ${g.me}–${g.them}`;return `${vs}${w>=S.week&&g.when?" · "+esc(g.when):""}`;}
function rw180Best(L,ids,val){const slots=(L.allSlots||L.slots||[]).map((s,k)=>({s,k}));const el=s=>KDEF[s]?[s]:(ELIG[s]||[]);
  const order=slots.slice().sort((a,b)=>el(a.s).length-el(b.s).length);const used=new Set(),pick={};
  const pool=ids.map(id=>({id,i:rw180Info(id),v:val(id)})).filter(x=>x.i.pos).sort((a,b)=>b.v-a.v);
  for(const {s,k} of order){const x=pool.find(c=>!used.has(c.id)&&el(s).includes(c.i.pos));if(x){used.add(x.id);pick[k]=x;}}
  const rows=slots.map(({s,k})=>({slot:s,x:pick[k]||null}));return {rows,bench:pool.filter(c=>!used.has(c.id)),tot:rows.reduce((a,r)=>a+(r.x?r.x.v:0),0)};}
function rw180Row(slot,x,val,w,cls){if(!x)return `<div class="rw180r"><span class="chip">${esc(slotLabel(slot))}</span><div class="rw180n"><span class="bad">Empty</span></div><span class="rw180v num">–</span></div>`;
  const nm=x.i.link?`<button class="lnk" data-go="player-${esc(x.id)}"><b>${esc(x.i.name)}</b></button>`:`<b>${esc(x.i.name)}</b>`;
  return `<div class="rw180r"><span class="chip">${esc(slot==="BN"?"BN":slotLabel(slot))}</span><div class="rw180n">${x.i.pos?pos(x.i.pos):""} ${nm}<div class="sub">${x.i.link?"":esc(x.i.team||"")+" · "}${rw180GameTxt(x.i.team,w)}</div></div><span class="rw180v num${cls?" "+cls:""}">${val}</span></div>`;}
function rw180Card(L){const li=S.leagues.indexOf(L),me=L.teams[mineIdx(L)];if(!me)return "";const last=18;let w=S.rw180&&S.rw180.L===L.id?S.rw180.w:S.week;w=Math.max(1,Math.min(last,w||1));
  const nav=`<div class="rw180nav"><button class="rw180b" data-rw180="-1" aria-label="Previous week"${w<=1?" disabled":""}>‹</button><b>Week ${w}</b><button class="rw180b" data-rw180="1" aria-label="Next week"${w>=last?" disabled":""}>›</button></div>`;
  const head=`<div class="row sp rw180h"><h2>Lineup</h2>${nav}</div>`;let body="",foot="";
  if(S.mode!=="live"||L.demo){body=w===S.week?"":`<p class="sub">Past and future weeks load from Sleeper once your account is linked.</p>`;}
  if(!body&&w===S.week){let M=null;try{M=myMatchup(L);}catch(e){}
    if(!M)body=`<p class="sub">No Week ${w} matchup.</p>`;else{const A=M.A,ls=A.ls,live=A.live!=null&&A.live>0;
      const rows=(ls&&ls.starters&&L.allSlots?L.allSlots.map((s,k)=>({slot:s,id:ls.starters[k]})):A.rows.map(r=>({slot:r.slot,id:r.p&&r.p.id}))).map(r=>{if(!r.id||r.id==="0")return rw180Row(r.slot,null,"",w);
        const x={id:r.id,i:rw180Info(r.id)};let v;if(KDEF[r.slot])v=kdPts(L,r.id,ls);else{const pp=ls&&ls.pp&&ls.pp[r.id];v=pp!=null&&(PL[r.id]&&locked(PL[r.id]))?+pp:wkProj(PL[r.id]);}
        const started=ls&&ls.pp&&ls.pp[r.id]!=null&&(KDEF[r.slot]||(PL[r.id]&&locked(PL[r.id])));return rw180Row(r.slot,x,f1(v||0)+(started?"":`<small> proj</small>`),w);}).join("");
      body=`<div class="rw180s"><span>${live?"Live":"Projected"} <b class="num">${f1(live?A.live:A.proj)}</b> vs ${esc(M.B.t.name)} <b class="num">${f1(M.B.live!=null&&M.B.live>0?M.B.live:M.B.proj)}</b></span><span class="num">${pc(M.wpA)} win</span></div>${rows}`;
      foot=`<div class="row mt"><button class="btn ghost sm" data-go="matchup-${li}">Open matchup</button></div>`;}}
  if(!body){const k=L.id+"|"+w,st=rw180Load(L,w);
    if(st!=="ready")body=`<p class="sub">Loading Week ${w}…</p>`;
    else{const mu=RW180.mu[k]||[],my=mu.find(m=>m.roster_id===me.id),op=my&&my.matchup_id!=null?mu.find(m=>m!==my&&m.matchup_id===my.matchup_id):null,ot=op?L.teams.find(t=>t.id===op.roster_id):null;
      if(w<S.week){if(!my||!(my.starters||[]).length)body=`<p class="sub">No lineup recorded for Week ${w}.</p>`;else{const pp=my.players_points||{},st=my.starters||[];
          const rows=(L.allSlots||[]).map((s,k)=>{const id=st[k];return !id||id==="0"?rw180Row(s,null,"",w):rw180Row(s,{id,i:rw180Info(id)},f1(+pp[id]||0),w);}).join("");
          const bench=(my.players||[]).filter(id=>!st.includes(id)).map(id=>({id,i:rw180Info(id),v:+pp[id]||0})).sort((a,b)=>b.v-a.v);
          const bestB=bench.length?bench[0]:null,res=op?(my.points>op.points?"W":my.points<op.points?"L":"T"):"";
          body=`<div class="rw180s"><span>Final <b class="num">${f1(my.points||0)}</b>${op?` vs ${esc(ot?ot.name:"Opponent")} <b class="num">${f1(op.points||0)}</b>`:""}</span>${res?`<span class="rw180res ${res==="W"?"good":res==="L"?"bad":""}">${res}</span>`:""}</div>${rows}
            ${bench.length?`<details class="mt"><summary class="sub">Bench (${bench.length})${bestB&&bestB.v>0?` · best ${esc(bestB.i.name)} ${f1(bestB.v)}`:""}</summary>${bench.map(x=>rw180Row("BN",x,f1(x.v),w,"mut")).join("")}</details>`:""}`;}}
      else{const P=RW180.proj[w]||{},hasP=Object.keys(P).length>=50,val=id=>{const i=rw180Info(id),g=rw180Game(i.team,w);if(g===null)return 0;const p=PL[id];if(p&&/^(ir|pup|nfi|sus)/i.test(String(p.inj||"")))return 0;
          if(hasP)return P[id]?score(P[id],L.scoring||{}):0;if(p)return Math.max(0,rosPPG(p)||0);const kp=LIVE&&LIVE.proj&&LIVE.proj[id];return kp?score(kp,L.scoring||{}):0;};
        const B=rw180Best(L,startIds(L,me),val),O=ot?rw180Best(L,startIds(L,ot),val):null,wp=O?winProb(B.tot,O.tot):null;
        const rows=B.rows.map(r=>rw180Row(r.slot,r.x,r.x?f1(r.x.v):"",w)).join("");
        const byes=B.bench.filter(x=>rw180Game(x.i.team,w)===null).length+B.rows.filter(r=>r.x&&rw180Game(r.x.i.team,w)===null).length;
        body=`<div class="rw180s"><span>Projected <b class="num">${f1(B.tot)}</b>${O?` vs ${esc(ot.name)} <b class="num">${f1(O.tot)}</b>`:""}</span>${wp!=null?`<span class="num">${pc(wp)} win</span>`:""}</div>${rows}
          ${B.bench.length?`<details class="mt"><summary class="sub">Bench (${B.bench.length})</summary>${B.bench.map(x=>rw180Row("BN",x,f1(x.v),w,"mut")).join("")}</details>`:""}
          <p class="sub mt">Best lineup from your current roster on ${hasP?`Sleeper's Week ${w} projection`:`Hashmark's rest-of-season average (Sleeper hasn't posted Week ${w} projections yet)`}${byes?`; ${byes} player${byes>1?"s":""} on bye`:""}. Injured-reserve players count as 0.</p>`;}}}
  return `<section class="pan mt rw180" data-nolink>${head}${body}${foot}</section>`;}
vRoster=(function(prev){return function(){const h=prev();try{if(typeof h!=="string"||!S.L||S.L.rip)return h;const card=rw180Card(S.L);if(!card)return h;
  const i=h.indexOf("<h2>Depth chart</h2>");if(i<0)return h+card;const a=h.lastIndexOf("<section",i);return a<0?h+card:h.slice(0,a)+card+h.slice(a);}catch(e){console.error(e);return h;}};})(vRoster);
document.addEventListener("click",e=>{const b=e.target.closest&&e.target.closest("[data-rw180]");if(!b||!S.L)return;e.preventDefault();e.stopPropagation();
  const cur=S.rw180&&S.rw180.L===S.L.id?S.rw180.w:S.week;S.rw180={L:S.L.id,w:Math.max(1,Math.min(18,(cur||1)+(+b.dataset.rw180)))};render();},true);
document.head.insertAdjacentHTML("beforeend",`<style>
.rw180h{align-items:center}.rw180nav{display:flex;align-items:center;gap:8px}.rw180nav b{min-width:72px;text-align:center;font-size:15px}
.rw180b{width:36px;height:36px;border-radius:12px;border:1px solid var(--line);background:var(--panel2);color:var(--ink);font-size:20px;line-height:1;cursor:pointer}
.rw180b:disabled{opacity:.35;cursor:default}
.rw180s{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:10px 12px;margin:10px 0 6px;border-radius:14px;background:var(--panel2);font-size:13px;color:var(--muted)}
.rw180s b{color:var(--ink);font-size:15px;margin:0 2px}.rw180s>span:last-child{white-space:nowrap}
.rw180res{font-weight:800;font-size:15px}
.rw180r{display:grid;grid-template-columns:52px 1fr auto;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)}
.rw180r:last-child{border-bottom:0}.rw180r .chip{justify-self:start;min-width:44px;text-align:center}
.rw180n{min-width:0}.rw180n b{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rw180n .sub{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rw180v{font-weight:700;font-size:15px;text-align:right}.rw180v small{font-weight:500;color:var(--muted);font-size:11px}.rw180v.mut{color:var(--muted)}
.rw180bye{color:#E0A100;font-weight:700}
</style>`);
