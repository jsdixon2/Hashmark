// v222: QB boom/bust with lines + usage. Prints each projected QB's inputs and old (x31) vs new odds; checks ranges.
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const p=await b.newPage({bypassCSP:true,viewport:{width:390,height:844}});const errs=[];p.on('pageerror',e=>errs.push(e.message));
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(15000);
 const r=await p.evaluate(()=>{const out=[];let bad=0,nf=0;for(const q of Object.values(PL)){if(q.pos!=="QB")continue;const x=LIVE.proj&&LIVE.proj[q.id];const pj=x&&x.pts_half_ppr;if(!(pj>=10))continue;
   const b=bb199Of(q);const o=bb199("QB",pj);const f=bb222Feat(q,pj);if(!f)nf++;if(!b||!(b.boom>0&&b.boom<1&&b.bust>0&&b.bust<1))bad++;
   out.push([q.name,q.team,pj.toFixed(1),f?f.map(v=>+v.toFixed(2)).join(','):'-',Math.round(o.boom*100)+'/'+Math.round(o.bust*100),b?Math.round(b.boom*100)+'/'+Math.round(b.bust*100):'-']);}
   out.sort((a,b)=>b[2]-a[2]);return {week:S.week,n:out.length,nf,bad,rows:out.slice(0,24)};});
 console.log('WEEK',r.week,'QBs',r.n,'no-line',r.nf,'bad',r.bad);for(const x of r.rows)console.log('QB',x.join(' | '));
 const card=await p.evaluate(async()=>{const q=Object.values(PL).filter(q=>q.pos==="QB"&&LIVE.proj[q.id]&&LIVE.proj[q.id].pts_half_ppr>15&&!locked(q))[0];location.hash='home';await new Promise(r=>setTimeout(r,600));location.hash='player-'+q.id;await new Promise(r=>setTimeout(r,3000));const bb=bb199Of(q);const e=document.querySelector('.bb199');return q.name+' model '+Math.round(bb.boom*100)+'/'+Math.round(bb.bust*100)+': '+(e?e.innerText.replace(/\n/g,' '):'(none) locked='+locked(q));});
 console.log('CARD',card);console.log('ERR',errs.length,errs.slice(0,3));await b.close();})();
