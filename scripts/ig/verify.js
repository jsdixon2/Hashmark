// Availability check for every forward-looking post or story (owner 2026-12-08: the Monday-night edges story named Drew
// Lock, who was on IR while Sam Darnold started: "it hurts trust and reliability").
// Reads the finished post (caption + every slide's text), finds each NFL player it names, and checks him against
// Sleeper fetched NOW (not the 6-hour shared copy):
//   week kinds   (about this week's games): no Out / IR / PUP / suspended / doubtful / not-active tag, and Sleeper
//                projects him for real points this week (half-PPR 3+, kickers 3+).
//   season kinds (rest of season / dynasty): no IR / PUP / suspended / not-active tag.
// A failure adds a failed check, so the post is held for approval instead of going out.
// Usage: node scripts/ig/verify.js <kind> <dir with post.json and N.html>
const fs=require('fs'),path=require('path');
const KIND=process.argv[2],DIR=process.argv[3];const PJ=path.join(DIR,'post.json');
const post=JSON.parse(fs.readFileSync(PJ,'utf8'));if(post.none||post.dry)process.exit(0);
const type=post.story?('story:'+(post.type||'')):KIND;
const WEEK=new Set(['proj','edges','matchups','streamers','lineup','startem','story:edges','story:matchups','story:streamers','story:lineup','story:night','story:tot','story:kdst','story:lucheck']);
const SEASON=new Set(['playoffs','breakout','spotlight','story:playoffs','story:spotlight','story:waivers']);
// a past-tense post can name a few forward-looking players (history reel: this week's best boom odds): post.verify lists
// exactly those names and post.verifyMode says which rule applies; nobody else in the post is checked
const mode=post.verifyMode||(WEEK.has(type)?'week':SEASON.has(type)?'season':null);
if(!mode){console.log(`verify: ${type} is not a forward-looking post, no availability check`);process.exit(0);}
const norm=s=>' '+String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/<[^>]+>/g,' ').replace(/&[a-z#0-9]+;/g,' ')
  .replace(/[’'`.]/g,'').replace(/[^a-z0-9]+/g,' ').replace(/\b(jr|sr|ii|iii|iv|v)\b/g,' ').replace(/\s+/g,' ').trim()+' ';
const htmls=fs.readdirSync(DIR).filter(f=>/^\d+\.html$/.test(f)).map(f=>fs.readFileSync(path.join(DIR,f),'utf8'));
const text=post.verify?norm(post.verify.join(' , ')):norm([post.caption||'',post.title||'',...htmls].join(' '));
const J=async u=>{for(let i=0;i<3;i++){try{const r=await fetch(u,{headers:{'user-agent':'hashmark-verify'}});if(r.ok)return await r.json();}catch(e){}await new Promise(r=>setTimeout(r,2000*(i+1)));}throw new Error('fetch failed: '+u);};
const WK_BAD=/^(out|ir|pup|sus|na|doubtful|dnr|cov)/i,SE_BAD=/^(ir|pup|sus|na)/i;
(async()=>{let msg,ok=true;
 try{
  const [P,st]=await Promise.all([J('https://api.sleeper.app/v1/players/nfl'),J('https://api.sleeper.app/v1/state/nfl')]);
  const season=st.season,week=st.week||st.display_week;
  const byName={};for(const [id,p] of Object.entries(P)){if(!['QB','RB','WR','TE','K'].includes(p.position))continue;
    const n=norm(`${p.first_name} ${p.last_name}`).trim();if(n.split(' ').length<2)continue;(byName[n]=byName[n]||[]).push({id,...p});}
  const named=Object.keys(byName).filter(n=>text.includes(' '+n+' '));
  let proj={};if(mode==='week'){const A=await J(`https://api.sleeper.app/projections/nfl/${season}/${week}?season_type=regular&position[]=QB&position[]=RB&position[]=WR&position[]=TE&position[]=K`);
    for(const x of A||[])if(x&&x.player_id)proj[x.player_id]=(x.stats||{}).pts_half_ppr??(x.stats||{}).pts_ppr??0;}
  // games already under way or over (week kinds): nothing about this week's projections should name those players
  let kicked=new Set();if(mode==='week'){try{const SC=await J('https://hashmarkff.com/data/sched.json');const al=t=>t==='LA'?'LAR':t==='JAC'?'JAX':t;
    const off=d=>{const f=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',timeZoneName:'shortOffset'}).formatToParts(new Date(d+'T17:00:00Z')).find(x=>x.type==='timeZoneName').value;const m=f.match(/GMT([+-]\d+)/);return m?`${m[1].startsWith('-')?'-':'+'}${String(Math.abs(+m[1])).padStart(2,'0')}:00`:'-05:00';};
    for(const g of SC.games||[])if(+g.wk===+week&&g.day&&g.time){const t=Date.parse(`${g.day}T${g.time}:00${off(g.day)}`);if(isFinite(t)&&Date.now()>=t){kicked.add(al(g.a));kicked.add(al(g.h));}}}catch(e){}}
  const bad=[];
  for(const n of named){const C=byName[n].filter(p=>p.team||p.active);const cand=C.length?C:byName[n];
    // a name shared by several players passes if any of them is fine
    const why=cand.map(p=>{const s=p.injury_status||'',stt=p.status||'';
      if(mode==='week'){if(WK_BAD.test(s))return `${s}`;if(/inactive|injured reserve|physically unable|suspended/i.test(stt))return stt;
        if(p.team&&kicked.has(p.team==='LA'?'LAR':p.team))return `his week ${week} game has already kicked off`;const pr=proj[p.id];if(p.team&&!(pr>=3))return pr==null?`no Sleeper projection for week ${week}`:`projected ${(+pr).toFixed(1)} in week ${week}`;}
      else{if(SE_BAD.test(s))return s;if(/injured reserve|physically unable|suspended/i.test(stt))return stt;}
      if(!p.team)return 'not on an NFL team';return null;});
    if(why.every(Boolean))bad.push(`${byName[n][0].first_name} ${byName[n][0].last_name} (${why[0]})`);}
  ok=!bad.length;
  msg=ok?`availability: ${named.length} players named, all ${mode==='week'?`active and projected for week ${week}`:'off IR/PUP/suspension'} on Sleeper right now`
        :`availability: ${bad.join('; ')} — not expected to play`;
 }catch(e){ok=false;msg='availability: could not check Sleeper ('+e.message+')';}
 post.checks=(post.checks||[]).concat([{ok,msg}]);post.ok=!!post.ok&&ok;fs.writeFileSync(PJ,JSON.stringify(post,null,1));console.log((ok?'OK ':'NO ')+msg);
})();
