// Runs scripts/ig/appdata.js (every export the Instagram jobs use) against SITE and prints counts only, so a build of the
// app can be checked before it goes live. Usage: SITE=https://<branch>.hashmark-em1.pages.dev/ node scripts/qa/appdata_smoke.js
const {execFileSync}=require('child_process');const fs=require('fs');
const env={...process.env,IG_SITE:process.env.SITE||'https://hashmarkff.com/',IG_FRESH:'1',IG_KD:'1',IG_DEVY:'1'};
execFileSync('node',[require('path').join(__dirname,'..','ig','appdata.js'),'/tmp/appdata_smoke.json'],{env,stdio:'inherit',timeout:600000});
const D=JSON.parse(fs.readFileSync('/tmp/appdata_smoke.json','utf8'));
const n=v=>Array.isArray(v)?v.length:v&&typeof v==='object'?Object.keys(v).length:v==null?'missing':typeof v;
console.log('APPDATA '+Object.keys(D).sort().map(k=>k+'='+n(D[k])).join(' '));
