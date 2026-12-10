// Builds this week's history reel with live data (no state, so the week's top game; nothing is posted) and prints the
// checks, caption and REELB64 frames (intro, cover, one per panel). Usage: node scripts/qa/hist_reel.js [week]
const {execSync}=require('child_process');const fs=require('fs');
try{execSync('command -v ffmpeg');}catch(e){execSync('sudo apt-get -qq install -y ffmpeg >/dev/null 2>&1');}
fs.mkdirSync('/tmp/hr',{recursive:true});
const out=execSync('node scripts/ig/make.js histreel /tmp/hr',{env:{...process.env,IG_TEST:'1',IG_STATE:'/nonexistent'},maxBuffer:1<<28}).toString();
console.log(out.split('\n').filter(l=>!/^REELB64/.test(l)).join('\n').slice(0,4000));
const p=JSON.parse(fs.readFileSync('/tmp/hr/post.json','utf8'));console.log('CAPTION\n'+p.caption);(p.checks||[]).forEach(c=>console.log(c.ok?'OK':'NO',c.msg));
out.split('\n').filter(l=>/^REELB64/.test(l)).forEach(l=>console.log(l));
