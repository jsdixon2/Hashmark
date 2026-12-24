// v209 check: how many players have props in the app, by position (RB props pulled 48h+ before kickoff are dropped).
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const p=await (await b.newContext({bypassCSP:true})).newPage();await p.goto(SITE);await p.waitForSelector('#gDemo',{timeout:60000});await p.click('#gDemo');
 await p.waitForFunction(()=>typeof S!=='undefined'&&S.mode==='live'&&S.leagues&&S.leagues.length,null,{timeout:120000});await p.waitForTimeout(20000);
 const o=await p.evaluate(()=>{const c={};for(const id in ODDS.props){const q=PL[id];if(!q)continue;c[q.pos]=c[q.pos]||[0,0];c[q.pos][0]++;if(propsOf(q))c[q.pos][1]++;}
  const ex=Object.keys(ODDS.props).map(id=>PL[id]).filter(q=>q&&q.pos==='RB').slice(0,3).map(q=>({n:q.name,props:!!propsOf(q),m:(hmProj(q)||{}).m}));return {asof:ODDS.props_asof,c,ex};});
 console.log(JSON.stringify(o,null,1));await b.close();})();
