// Does the host answer 304 for an unchanged app file? Prints status/size/validators for /, /index.html, data/teams.json.
const SITE=(process.env.SITE||'https://hashmarkff.com/').replace(/\/$/,'');
const https=require('https');
function req(path,h){return new Promise(r=>{const q=https.request(SITE+path,{method:'GET',headers:{'accept-encoding':'br, gzip','user-agent':'Mozilla/5.0 (iPhone) etag-check',...h}},res=>{let n=0;res.on('data',d=>n+=d.length);res.on('end',()=>r({s:res.statusCode,n,et:res.headers.etag,lm:res.headers['last-modified'],cc:res.headers['cache-control'],ce:res.headers['content-encoding'],cf:res.headers['cf-cache-status'],ct:res.headers['content-type'],h:Object.keys(res.headers).join(' ')}));});q.end();});}
(async()=>{for(const enc of ['identity','gzip']){const r1=await req('/',{'accept-encoding':enc});console.log('ENC',enc,JSON.stringify(r1));}
 for(const p of ['/','/index.html','/data/teams.json','/sw.js']){const a=await req(p,{});console.log('FIRST',p,JSON.stringify(a));
 const h={};if(a.et)h['if-none-match']=a.et;if(a.lm)h['if-modified-since']=a.lm;const b=await req(p,h);console.log('AGAIN',p,JSON.stringify(b));
 if(a.et){const w=a.et.startsWith('W/')?a.et.slice(2):'W/'+a.et;const c=await req(p,{'if-none-match':w});console.log('ALT-ETAG',p,c.s,c.n);}}})();
