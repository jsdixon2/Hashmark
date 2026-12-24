// Prints context lines around patterns on given routes (NAMES = "route=regex;route=regex").
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const ctx=await b.newContext({bypassCSP:true,viewport:{width:390,height:844},isMobile:true,hasTouch:true});const p=await ctx.newPage();
 await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(20000);
 for(const pair of (process.env.NAMES||'').split(';').filter(Boolean)){const [r,re]=pair.split('=');await p.evaluate(r=>{location.hash='#'+r;},r);await p.waitForTimeout(2500);
  const o=await p.evaluate(re=>{document.querySelectorAll('#view details').forEach(d=>d.open=true);const L=document.querySelector('#view').innerText.split('\n').map(s=>s.trim()).filter(Boolean);const R=new RegExp(re,'i');const out=[];
   L.forEach((l,i)=>{if(R.test(l))out.push('>> '+L.slice(Math.max(0,i-3),i+3).join(' ¦ '));});
   const H=[...document.querySelectorAll('#view *')].filter(e=>e.children.length<40&&R.test(e.textContent||'')).slice(-2).map(e=>e.outerHTML.slice(0,700));return out.slice(0,6).concat(H);},re);
  console.log('### '+r+' /'+re+'/');o.forEach(x=>console.log(x));}
 await b.close();})();
