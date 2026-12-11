// Builds Instagram posts with live data WITHOUT posting or reading the posting state, and prints checks, caption and
// preview frames (POSTB64 / REELB64). Usage: KINDS="receipts picks trust streamers recordreel" node scripts/qa/ig_build.js
const {execSync}=require('child_process');const fs=require('fs');
try{execSync('command -v ffmpeg');}catch(e){execSync('sudo apt-get -qq install -y ffmpeg >/dev/null 2>&1');}
const K=(process.env.KINDS||'receipts recap-test streamers picks trust recordreel').split(/\s+/).filter(Boolean);
const APP=new Set(['proj','edges','breakout','matchups','streamers','playoffs','injuries','lineup','spotlight','devy']);let app=false;
// recap-test: grades week 13's 1 pm slate from a stand-in snapshot (bt/proj_log frozen projections, PPR) so the recap slide
// can be rendered without the private Sunday snapshots. Numbers are a render test only.
async function mkSnap(){const zlib=require('zlib');const d=JSON.parse(zlib.gunzipSync(fs.readFileSync('bt/proj_log/2026-13.json.gz')));
  const P=await (await fetch('https://cdn.hashmarkff.com/sleeper/players/nfl')).json();const proj={};
  for(const [id,v] of Object.entries(d.p)){const p=P[id];if(!p||!['QB','RB','WR','TE'].includes(p.position))continue;proj[id]=[v[0],v[1],null,null,0,p.team,p.position,p.first_name+' '+p.last_name];}
  fs.writeFileSync('/tmp/igq-snaps.json',JSON.stringify({'2026-13':{s1:{t:'2026-12-06T16:55:00Z',proj}}}));}
(async()=>{
for(const k0 of K){const k=k0==='recap-test'?'recap':k0;if(k0==='recap-test')await mkSnap();if(APP.has(k)&&!app){try{execSync('node scripts/ig/appdata.js /tmp/appdata.json',{env:{...process.env,IG_APPDATA:'/tmp/appdata.json',IG_FRESH:'1'},stdio:'inherit',timeout:600000});app=true;}catch(e){console.log('appdata failed',e.message);}}
  const out='/tmp/igq/'+k;fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});let txt='';
  try{txt=execSync(`node scripts/ig/make.js ${k} ${out}`,{env:{...process.env,IG_TEST:'1',IG_STATE:'/nonexistent',IG_APPDATA:'/tmp/appdata.json',...(k0==='recap-test'?{IG_SNAPS:'/tmp/igq-snaps.json',IG_NOW:'2026-12-06T21:30:00-05:00'}:{})},maxBuffer:1<<28}).toString();}catch(e){console.log('== '+k+' FAILED\n'+String(e.stdout||'')+String(e.stderr||'').slice(0,3000));continue;}
  console.log('== '+k);let p={};try{p=JSON.parse(fs.readFileSync(out+'/post.json','utf8'));}catch(e){}
  if(p.none){console.log('nothing to post');continue;}
  (p.checks||[]).forEach(c=>console.log(c.ok?'OK':'NO',c.msg));console.log('CAPTION\n'+p.caption+'\nEND CAPTION');
  txt.split('\n').filter(l=>/^(POSTB64|REELB64)/.test(l)).forEach(l=>console.log(k+' '+l));}
})();
