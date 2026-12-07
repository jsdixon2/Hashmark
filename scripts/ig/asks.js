// "You ask, we test" (owner 2026-12-06): followers comment a take, we test it on real games, one post per take (kind `ask`,
// Monday 3:47 pm ET, posts the next unposted entry, key ask-<id>; nothing when the list is used up).
// Every number here comes from a test run in a Claude session (test id in `src`); add new takes at the END.
// The first entry is the call for takes itself. Takes come in through comments: kind `takes` lists recent comments in the
// "Takes to test" issue every Monday morning; the owner picks one and asks Claude to test it and add it here.
const T=[
 {id:'call',src:'call for takes',html:({page,C,esc,TAGS},n)=>{
   const CSS=`.big{font-size:132px;font-weight:850;letter-spacing:-.05em;line-height:1;color:#FF7A2E}.q{font-size:34px;line-height:1.45;font-weight:600;color:#D1D1D6}
    .ex{display:flex;gap:20px;padding:22px 0;border-bottom:1px solid #232429;font-size:31px;line-height:1.35;font-weight:650}.ex:last-child{border:0}.ex i{font-style:normal;color:#FF7A2E;font-weight:800;flex:0 0 40px}
    .st{display:flex;gap:22px;padding:24px 0;border-bottom:1px solid #232429;font-size:30px;line-height:1.4;font-weight:600}.st:last-child{border:0}.st b{flex:0 0 56px;height:56px;border-radius:28px;background:#2A1608;color:#FF7A2E;display:flex;align-items:center;justify-content:center;font-weight:800}`;
   const s1=page(`<div class="ey">You ask, we test</div><h1>Got a fantasy take?<br><span>We’ll test it.</span></h1>
     <div class="box" style="top:500px;padding:50px 56px"><div class="q">Comment the take you hear every Sunday. We run the best ones through 9 seasons of real games and post the answer, even when it says we were wrong.</div></div>
     <div class="foot">Swipe for what we’ve already tested →</div>`,CSS);
   const s2=page(`<div class="ey">You ask, we test</div><h1 style="font-size:62px">Takes we already<br><span>put to the test.</span></h1>
     <div class="box" style="top:420px;padding:10px 44px">${[['Revenge games','No effect (438 games). QBs did worse.'],['Wind','Real: QBs −1.7 pts in 15+ mph.'],['Off a bye','No boost (−0.6).'],['“He owns that team”','No link with this week (0.01).'],['Thursday night','Players beat projections (+0.6).']].map(([a,b])=>`<div class="ex"><i>✓</i><div>${esc(a)}<br><span style="color:#8E8E93;font-weight:600;font-size:26px">${esc(b)}</span></div></div>`).join('')}</div>
     <div class="foot">Real PPR points vs Sleeper’s pregame projection, 2018–26.</div>`,CSS);
   const s3=page(`<div class="ey">You ask, we test</div><h1>How it<br><span>works.</span></h1>
     <div class="box" style="top:420px;padding:16px 44px">${['Comment a take on any of our posts.','We pick the ones real data can answer.','We test it on real games, with a held-out check so luck can’t fake a result.','You get the verdict in a post: true, false or too close to call.'].map((x,i)=>`<div class="st"><b>${i+1}</b><div>${esc(x)}</div></div>`).join('')}</div>
     <div class="foot">First up next Monday: “Rookies hit a wall in December.”</div>`,CSS);
   return {key:'ask-call',checks:[C(true,'call for takes (no numbers beyond earlier research posts)')],title:'You ask, we test: call for takes',html:[s1,s2,s3],
     caption:`Got a fantasy take? We’ll test it.\n\nComment the take you hear every Sunday (“never start a rookie in the playoffs”, “TEs score more in the red zone in December”...). We’ll run the best ones through real games since 2018 and post the verdict, even when it’s not what anyone wanted to hear.\n\nAlready tested: revenge games (no effect), wind (real), off a bye (no boost), “he owns that team” (no link), Thursday night (players beat their projections).\n\nFirst up next Monday: “Rookies hit a wall in December.”\n\n${TAGS} #fantasyfootballresearch`};}},
 {id:'rookiewall',src:'2026-12-06 session test (bt/sleeper_proj + sleeper_stats 2018-25, rookie = DynastyProcess draft_year == season)',
  h1:'“Rookies hit a wall<br><span>in December.”</span>',big:['No.','in weeks 13–17 rookies scored right at their projections (+0.3 pts, within normal noise)'],
  bars:{h:'Real points minus projection, 2018–25',rows:[['Rookies, weeks 13–17',0.27,'1,069 games · no wall'],['Rookies, weeks 1–12',0.11,'2,034 games'],['Rookie WRs, weeks 13–17',0.73,'444 · beat projections'],['Veterans, weeks 13–17',0.00,'6,466 games']],diff:true,dec:1},
  take:['Don’t bench a rookie in December because of the “rookie wall.”','Rookies who scored 8+ a game early averaged 0.3 more per game in weeks 13–17. Veterans dipped 0.7.','Rookie WRs were the one group that clearly beat their December projections.'],
  how:'Every QB, RB, WR and TE game 2018–25 with a Sleeper projection of 5+ PPR. Rookie = drafted that year. Real points minus Sleeper’s pregame projection, adjusted for position and season; ranges from resampling games.',
  cap:'“Rookies hit a wall in December.” We tested it: they don’t.\n\nIn weeks 13–17 (2018–25), rookies scored 0.3 points above their projection on average, the same as earlier in the season (within normal noise). Rookie WRs beat their December projections by 0.7.\n\nRookies who scored 8+ a game early averaged 0.3 MORE per game in December; veterans dipped 0.7.\n\nReal PPR points vs Sleeper’s pregame projection, 3,103 rookie games.'},
];
module.exports={T};
