const fs=require('fs');const src=fs.readFileSync(require('path').join(__dirname,'../../.build/v234.js'),'utf8');
// stubs
global.API='A';global.S={leagues:[],week:17};global.document={createElement:()=>({}),head:{appendChild(){}}};
global.ordn=n=>n+(n===1?'st':n===2?'nd':n===3?'rd':'th');global.f1=x=>(+x).toFixed(1);global.esc=x=>String(x);global.WP={k:.16,c:5,b:.918};
global.nc216=W=>W.proj;global.vMatchup=()=>'';global.vLeague=()=>'';global.loadLeague=async()=>({});
let DATA={};global.sj=async u=>{const k=u.replace('A/league/X/','');if(!(k in DATA))throw new Error('no '+k);return JSON.parse(JSON.stringify(DATA[k]));};
global.myMatchup=L=>L._M;global.LV123={p:1.2,s:.909};global.lg175Wp=()=>'prev';
eval(src.replace(/^const BR234/m,'global.BR234').replace(/(async )?function (br234\w+)/g,(m,a,n)=>'global.'+n+'='+(a||'')+'function '+n)+';global.sjW=sj;global.mmW=myMatchup;global.wpW=lg175Wp;');
const fail=[];const ok=(c,m)=>{if(!c)fail.push(m);};
async function run(name,set,week,bw,lb,pts){DATA={winners_bracket:bw,losers_bracket:lb};for(const w in pts)DATA['matchups/'+w]=Object.entries(pts[w]).map(([r,p])=>({roster_id:+r,points:p,matchup_id:null}));
  for(const k in BR234)delete BR234[k];await br234Load({league_id:'X',settings:set},week);return BR234.X;}
(async()=>{
 // League 4 shape: rtype 2 (two-week rounds), pws 14, toilet bowl. Sleeper had w for round 1 -> erase w to make us settle it.
 let B=await run('L4',{playoff_week_start:14,playoff_round_type:2,playoff_type:0,playoff_teams:4},17,
  [{r:1,m:1,t1:10,t2:5},{r:2,m:3,p:1,t1_from:{w:1},t2:1},{r:2,m:4,p:3,t1_from:{l:1},t2:8}],
  [{r:1,m:1,t1:4,t2:2},{r:2,m:3,p:1,t1_from:{w:1},t2:6}],
  {14:{10:136.58,5:126.74,4:136.06,2:114.88,1:131.08,8:100,6:85.94},15:{10:109.94,5:129.78,4:171.18,2:107.98,1:124.2,8:90,6:94.98},16:{5:140.24,1:79.9,2:85.38,6:75.44,10:97.5,8:99},17:{}});
 ok(JSON.stringify(B.W[0].weeks)==='[14,15]','L4 r1 weeks '+B.W[0].weeks);ok(B.W[0].w===5,'L4 W r1 winner should be 5 (combined) got '+B.W[0].w);
 ok(B.L[0].w===2,'L4 toilet r1 advancer should be 2 (lower) got '+B.L[0].w);ok(B.W[1].t1===5&&JSON.stringify(B.W[1].weeks)==='[16,17]','L4 final '+B.W[1].t1+' '+B.W[1].weeks);
 ok(B.W[2].t1===10,'L4 3rd place gets loser 10 got '+B.W[2].t1);ok(B.L[1].t1===2,'toilet final gets 2');ok(!B.W[1].done,'final not done');
 ok(B.wk[17][5]===901+2&&B.wk[17][1]===903,'wk map final ids '+JSON.stringify(B.wk[17]));
 // carry: me=2 vs 6 in toilet final weeks 16-17: lead 85.38-75.44=9.94
 const L={br234:B,teams:[{id:2,mine:1},{id:6}],_M:{A:{t:{id:2},proj:100},B:{t:{id:6},proj:100},wpA:.5}};
 let M=mmW(L);ok(M.carry234&&Math.abs(M.carry234.lead-9.94)<.01,'carry lead '+(M.carry234&&M.carry234.lead));ok(M.wpA>.6&&M.wpA<.9,'carry wp '+M.wpA);
 L._M={A:{t:{id:2},proj:110},B:{t:{id:6},proj:100},wpA:.6};M=mmW(L);ok(Math.abs(M.wpA-1/(1+Math.exp(-Math.log(1.5)/10*19.94)))<1e-9,'carry from inverted k '+M.wpA);
 L._M={A:{t:{id:2},proj:80},B:{t:{id:6},proj:85},wpA:0,left:[0,0]};M=mmW(L);ok(M.wpA===1,'final combined decides (85.38+80 > 75.44+85) '+M.wpA);
 // League 1 shape: rtype 0, toilet bowl, 6-team, week 17; erase w on r1
 B=await run('L1',{playoff_week_start:15,playoff_round_type:0,playoff_type:0,playoff_teams:6},17,
  [{r:1,m:1,t1:4,t2:8},{r:1,m:2,t1:9,t2:1},{r:2,m:3,t1:2,t2_from:{w:1}},{r:2,m:4,t1:3,t2_from:{w:2}},{r:2,m:5,p:5,t1_from:{l:1},t2_from:{l:2}},{r:3,m:6,p:1,t1_from:{w:3},t2_from:{w:4}},{r:3,m:7,p:3,t1_from:{l:3},t2_from:{l:4}}],
  [{r:1,m:1,t1:7,t2:5},{r:1,m:2,t1:10,t2:6},{r:2,m:3,p:1,t1_from:{w:1},t2_from:{w:2}},{r:2,m:4,p:3,t1_from:{l:1},t2_from:{l:2}}],
  {15:{4:120,8:110,9:124.98,1:120.88,7:109.54,5:108.3,10:90,6:95},16:{2:130,4:100,3:89.24,9:95.64,8:1,1:2,5:98.96,10:59.4,7:113.2,6:99},17:{}});
 ok(B.W[0].w===4&&B.W[1].w===9,'L1 r1');ok(B.W[2].w===2&&B.W[3].w===9,'L1 semis settled from wk16 points: '+B.W[2].w+','+B.W[3].w);
 ok(B.W[5].t1===2&&B.W[5].t2===9,'final 2 v 9');ok(B.W[6].t1===4&&B.W[6].t2===3,'3rd place 4 v 3');
 ok(B.L[0].w===5,'toilet r1 7(109.54) v 5(108.3) -> 5 moves on, got '+B.L[0].w);ok(B.L[1].w===10,'toilet r1 10(90) v 6(95) -> 10 moves on');ok(B.L[2].t1===5&&B.L[2].t2===10,'toilet final 5 v 10');
 ok(B.wk[17][2]===906&&B.wk[17][9]===906&&B.wk[17][4]===907&&B.wk[17][5]==null&&B.wk[16][5]===953&&B.L[2].done&&B.L[2].w===10,'wk ids '+JSON.stringify(B.wk));
 // consolation (ptype 1): higher advances
 B=await run('L2',{playoff_week_start:15,playoff_round_type:0,playoff_type:1,playoff_teams:6},16,[{r:1,m:1,t1:3,t2:5}],[{r:1,m:1,t1:1,t2:5},{r:2,m:3,p:1,t1_from:{w:1},t2:8}],{15:{1:107.28,5:88.9,3:1,8:3},16:{}});
 ok(B.L[0].w===1,'consolation higher advances');ok(br234Lab(B,B.L[1])==='7th place game','label '+br234Lab(B,B.L[1]));
 // rtype 1: two-week championship only
 B=await run('R1',{playoff_week_start:14,playoff_round_type:1,playoff_type:1,playoff_teams:6},17,[{r:1,m:1,t1:1,t2:2},{r:2,m:2,t1:3,t2:4},{r:3,m:3,p:1,t1:5,t2:6}],[],{14:{},15:{},16:{},17:{}});
 ok(JSON.stringify(B.W.map(x=>x.weeks))==='[[14],[15],[16,17]]','rtype1 weeks '+JSON.stringify(B.W.map(x=>x.weeks)));
 // sj patch: only when all null, only that week; never overrides Sleeper ids
 DATA['matchups/17']=[{roster_id:5,matchup_id:null},{roster_id:6,matchup_id:null}];
 let r=await sjW('A/league/X/matchups/17');ok(r[0].matchup_id===903||r[0].matchup_id!=null,'patched '+JSON.stringify(r));
 DATA['matchups/17']=[{roster_id:5,matchup_id:2},{roster_id:6,matchup_id:null}];r=await sjW('A/league/X/matchups/17');ok(r[0].matchup_id===2&&r[1].matchup_id==null,'no override when Sleeper has ids');
 // finish places
 {const mk=(B,me,N)=>({br234:B,size:N,teams:[{id:me,mine:1}]});
  let B=await run('F1',{playoff_week_start:15,playoff_round_type:0,playoff_type:1,playoff_teams:6},17,[{r:1,m:1,t1:3,t2:4},{r:2,m:5,p:5,t1:9,t2:6}],[{r:1,m:1,t1:4,t2:8},{r:2,m:4,p:3,t1:8,t2:3}],{15:{3:1,4:2,8:80},16:{9:90,6:100,3:110,8:70}});
  ok(br234Finish(mk(B,9,12))===6,'lost 5th place game -> 6th, got '+br234Finish(mk(B,9,12)));ok(br234Finish(mk(B,6,12))===5,'won 5th place game -> 5th');
  ok(br234Finish(mk(B,8,12))===10,'consolation p3 lost -> 6+3+1=10th, got '+br234Finish(mk(B,8,12)));ok(br234Finish(mk(B,3,12))===9,'consolation p3 won -> 9th');
  B=await run('F2',{playoff_week_start:15,playoff_round_type:0,playoff_type:0,playoff_teams:6},17,[{r:1,m:1,t1:3,t2:4}],[{r:2,m:3,p:1,t1:5,t2:10},{r:2,m:4,p:3,t1:7,t2:6}],{15:{3:1,4:2},16:{5:98.96,10:59.4,7:113.2,6:99}});
  ok(br234Finish(mk(B,10,10))===10,'toilet final lower scorer -> last (10th), got '+br234Finish(mk(B,10,10)));ok(br234Finish(mk(B,5,10))===9,'toilet final higher scorer -> 9th');
  ok(br234Finish(mk(B,6,10))===8,'toilet p3 lower -> 8th, got '+br234Finish(mk(B,6,10)));ok(br234Finish(mk(B,7,10))===7,'toilet p3 higher -> 7th');}
 // live feed win chance: carries the lead; untouched without one
 ok(wpW({A:{proj:100},B:{proj:100}},0,0)==='prev','no carry -> old formula');
 {const M={A:{proj:100},B:{proj:100},carry234:{lead:9.94}};ok(wpW(M,0,0)>.55&&wpW(M,6,0)>wpW(M,0,0)&&wpW(M,0,30)<.5,'feed carry '+wpW(M,0,0));
  S.mode='live';M.left=[0,0];ok(wpW(M,0,5)===1&&wpW(M,0,20)===0,'feed final combined');S.mode='';}
 // code taken from index.html: live-feed week filter and guillotine memory
 {const html=fs.readFileSync(require('path').join(__dirname,'../../index.html'),'utf8');const grab=n=>{const i=html.indexOf('function '+n+'(');let d=0,j=html.indexOf('{',i);const st=j;for(;j<html.length;j++){if(html[j]==='{')d++;if(html[j]==='}'&&--d===0)break;}return html.slice(i,j+1);};
  const ls={};const localStorage={getItem:k=>ls[k]??null,setItem:(k,v)=>{ls[k]=v;}};
  const gl=eval('('+grab('gl233')+')');ok(gl('a',false,false)===false,'gl none');ok(gl('a',true,false)===true&&gl('a',false,false)===true,'gl remembered');ok(gl('a',false,true)===false&&gl('a',false,false)===false,'gl forgotten once opponents exist');
  const lg175Ab=x=>x;const parse=eval('('+grab('lg175Parse')+')');const ev=(w,a,h)=>({id:w,week:{number:w},competitions:[{status:{type:{state:w===16?'post':'pre'}},competitors:[{homeAway:'home',team:{abbreviation:h,id:1}},{homeAway:'away',team:{abbreviation:a,id:2}}]}]});
  S.week=17;const o=parse({events:[ev(16,'SF','KC'),ev(17,'KC','LAC')]});ok(!o['SF-KC']&&o['KC-LAC'],'feed keeps week 17 only '+Object.keys(o));}
 console.log(fail.length?'FAIL\n'+fail.join('\n'):'ALL PASS');
})();
