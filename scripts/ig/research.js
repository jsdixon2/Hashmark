// "What the data says" research series (owner 2026-12-06): one finding a week from Hashmark's own tests, Fridays.
// Every number here comes from a backtest noted in CLAUDE.md (test id in `src`) or, for `doubtful`, from a direct count
// of the official injury reports (2021-26) checked on 2026-12-06. Topics post in this order, each once
// (key research-<id>); add new ones at the end. Do not change a number without re-running its test.
const T=[
 {id:'doubtful',src:'nflverse injury reports x snap counts 2021-26 (QB/RB/WR/TE, regular season), counted 2026-12-06',
  ey:'Injury tags',h1:'Doubtful means out.<br><span>1 of 286 played.</span>',big:['0.3%','of players listed doubtful played'],
  bars:{h:'Who actually played',rows:[['Questionable, full practice',.697,'478 players'],['Questionable, limited practice',.640,'1,493'],['Questionable, no practice',.433,'381 players'],['Doubtful',.003,'286'],['Out',.001,'1,865']],pct:true},
  take:['Doubtful on the final report: plan as if he’s out.','Questionable and sat out the last practice of the week: fewer than half play. Have a backup from a later game.','Questionable but practiced in full by the end of the week: 7 in 10 play.'],
  how:'Every QB, RB, WR and TE on the final official NFL injury report of the week, 2021–26 regular seasons, matched to snap counts. “Played” = at least one offensive snap. Practice = the last practice listed that week.',
  cap:'Doubtful means out. Of 286 QBs, RBs, WRs and TEs listed doubtful on the final injury report since 2021, one played.\n\nQuestionable is different: 70% of questionable players who practiced in full played, 64% after limited practice, 43% after missing practice.\n\nSource: official NFL injury reports and snap counts 2021–26 (nflverse).'},
 {id:'wind',src:'x27 (28,174 player-weeks 2018-26 vs Sleeper projection, halves 2018-22 / 2023-26)',
  ey:'Weather',h1:'Wind is real.<br><span>Cold, a little.</span>',big:['−1.7','points vs projection for QBs in 15+ mph wind'],
  bars:{h:'Real points minus projection',rows:[['QB, wind 15+ mph',-1.73,'294 games'],['WR/TE, wind 15+ mph',-0.90,'1,063'],['RB, wind 15+ mph',-0.18,'474 · no real effect'],['WR/TE, 25°F or colder',-0.87,'219'],['RB, 25°F or colder',0.18,'100 · no real effect']],diff:true},
  take:['15+ mph wind: drop QBs and pass catchers a notch. It showed up in 2018–22 and again in 2023–26.','Running backs hold up in wind and cold.','Hashmark’s projections already trim for wind, so the app’s numbers include this.'],
  how:'28,174 player-weeks (2018–26) where Sleeper projected 5+ PPR points and the player played. We compare real points with Sleeper’s pregame projection, adjusted for position and season. Weather from nflverse game data, outdoor games only.',
  cap:'Wind is real. In games with 15+ mph wind, QBs scored 1.7 points below their projection on average and WRs/TEs 0.9 below, in both 2018–22 and 2023–26. RBs: no real effect.\n\nCold (25°F or colder) cost pass catchers about 0.9 points.\n\n28,174 player-weeks, 2018–26, real PPR points vs Sleeper’s projection.'},
 {id:'revenge',src:'x27 revenge games',
  ey:'Narratives',h1:'Revenge games<br><span>aren’t a thing.</span>',big:['−0.2','points vs projection in 438 revenge games'],
  bars:{h:'Facing a former team: points vs projection',rows:[['All positions',-0.23,'438 games · no effect'],['QB',-1.88,'102 · played worse'],['RB',0.47,'120 · no real effect'],['WR',0.30,'150 · no real effect'],['TE',-0.21,'66 · no real effect']],diff:true},
  take:['Don’t start a player because he faces his old team.','The only group that stood out was QBs, and they did worse, not better (a small sample: treat it as a lean).','Start the projection, not the storyline.'],
  how:'Every game since 2018 where a player faced a team he had played for earlier (snap counts back to 2016), Sleeper projection 5+ PPR. Real points minus Sleeper’s projection, adjusted for position and season; ranges from resampling games.',
  cap:'Revenge games aren’t a thing. In 438 games against a former team since 2018, players scored 0.2 points below their projection: no effect.\n\nQBs were the only group that stood out, and they did worse (1.9 below, 102 games).\n\nReal PPR points vs Sleeper’s pregame projection.'},
 {id:'restweek',src:'x27 team situations',
  ey:'Rest and travel',h1:'Off a bye?<br><span>No boost.</span>',big:['−0.6','points vs projection coming off a bye'],
  bars:{h:'Points vs projection',rows:[['Off a bye',-0.55,'1,691 player-games'],['Short week (5 days or less)',0.56,'1,804 · beat projections'],['Extra rest after a Thursday game',-0.13,'1,951 · no effect'],['West Coast team, 1 pm ET road game',0.03,'925 · no effect'],['Division game',-0.10,'10,060 · no effect']],diff:true},
  take:['A bye week doesn’t make a player better the next week.','Thursday-night worries are overblown: on short weeks players beat their projections slightly.','West Coast teams flying east for 1 pm games: no fantasy effect.'],
  how:'28,174 player-weeks, 2018–26, Sleeper projection 5+ PPR. Rest days and kickoff times from nflverse schedules. Real points minus Sleeper’s projection, adjusted for position and season.',
  cap:'Off a bye? No boost: players scored 0.55 points below their projection the week after a bye (1,691 player-games, 2018–26).\n\nShort weeks: players beat their projections by 0.56. West Coast teams at 1 pm ET: no effect. Division games: no effect.\n\nReal PPR points vs Sleeper’s pregame projection.'},
 {id:'history',src:'x27 history vs opponent',
  ey:'Narratives',h1:'“He always torches them.”<br><span>Doesn’t matter.</span>',big:['0.01','link between past games vs a team and this week'],
  bars:{h:'Does history vs the opponent predict this week?',rows:[['Past results vs this team (2+ games)',0.008,'7,897 player-games'],['Past results vs this team (4+ games)',0.010,'3,121'],['Past results in this stadium (road)',0.044,'1,907 · gone in 2023–26']],corr:true},
  take:['A player’s history against one team tells you almost nothing about this week.','“Owns this team” players (past scoring 30%+ above their norm) beat projections by only 0.4, and not reliably.','Matchups matter through the defense and game script, which projections already use.'],
  how:'For every player-week since 2018 with a Sleeper projection of 5+, we took how he had done vs projection in earlier games against the same opponent and checked it against this week, controlling for how he does against everyone.',
  cap:'“He always torches them” doesn’t predict anything. Across 7,897 player-games, how a player did against a team before had almost no link (0.01) with how he did the next time.\n\nPlayers who “own” an opponent beat their projection by only 0.4 points, and not reliably.\n\nReal PPR points vs Sleeper’s pregame projection, 2018–26.'},
 {id:'latescratch',src:'x8 / x18 inactives (10,109 team-seasons 2022-25)',
  ey:'Lineup locks',h1:'Late scratches<br><span>flip matchups.</span>',big:['1 in 9','team-seasons lost a game to a late scratch they could have fixed'],
  bars:{h:'Starters who sat out, per team-season',rows:[['Listed Out or Doubtful (missed by the manager)',0.65,''],['Questionable, ruled out late',0.53,''],['Not on the injury report',0.49,'']],num:true},
  take:['Check lineups about 90 minutes before kickoff, when teams announce inactives.','Managers left an Out or Doubtful player in their lineup 0.65 times a season.','The best bench option scored about 14 points each time.'],
  how:'10,109 Sleeper team-seasons, 2022–25. A starter “sat out” when his team played without him. We swapped in the best bench player who did play and counted how often that turned a loss into a win.',
  cap:'Late scratches flip matchups. In 10,109 Sleeper team-seasons, about 1 in 9 lost a game they would have won by swapping out a player ruled out late.\n\nManagers also left a player already listed Out or Doubtful in their lineup 0.65 times a season. The best bench option scored about 14 points each time.\n\nWe post late inactives in our story before 1 pm kickoffs.'},
 {id:'handcuffs',src:'x25 handcuffs',
  ey:'Handcuffs',h1:'Handcuffs work<br><span>only if the backup is clear.</span>',big:['11.8','PPR points for a clear backup RB when the starter sits'],
  bars:{h:'Backup RB, PPR points per game',rows:[['Clear #2, starter out',11.8,'12+ points in 44% of games'],['Clear #2, starter plays',7.6,''],['Crowded backfield, starter out',7.1,''],['Crowded backfield, starter plays',4.1,'']],num:true,max:12},
  take:['Roster the backup only when he’s clearly next in line.','You can’t predict which starter gets hurt: lead backs missed 3+ games 25–32% of the time at every age.','A crowded backfield’s backup barely helps even when the starter sits.'],
  how:'Lead and backup RBs by snap share (2016–25), PPR points 2021–25. “Clear #2” = 1.5x the snaps of the third back. Injury odds by age and past missed games, tested on 2022–25.',
  cap:'Handcuffs work only when the backup is clear. When the starter sits, a clear #2 RB has averaged 11.8 PPR points (12+ in 44% of those games). A backup in a crowded backfield: 7.1.\n\nAnd you can’t predict who gets hurt: lead backs missed 3+ games about 1 in 4 times at every age.'},
 {id:'futurepicks',src:'x11 (17,554 trades) + x12 (7,217 trades traced to the real rookie)',
  ey:'Dynasty trades',h1:'Future 1sts<br><span>are on sale.</span>',big:['~18%','cheaper for a 1st just one more draft away'],
  bars:{h:'What managers paid, vs a 1st in the next draft',rows:[['1st in the next draft',1,'baseline'],['One draft further out',.82,'about 18% cheaper'],['Two drafts further out',.6,'another 25–31% cheaper'],['Sold by a contender',.85,'10–20% cheaper']],pct:true,max:1},
  take:['Managers discount future picks far more than results justify.','Valuing future picks with little or no discount named the trade winner more often (65%) than the market’s steep discount (64%).','Buy 1sts two drafts out, especially from contenders.'],
  how:'17,554 real dynasty and keeper trades with picks (2019–26) to measure prices. Then 7,217 trades traced to the player actually drafted with each pick, and the value of each side six months after the draft.',
  cap:'Future 1sts are on sale. Across 17,554 real dynasty trades, a 1st one draft further out sold for about 18% less, and two drafts out for 25–31% less again. Contenders sell theirs 10–20% cheaper.\n\nBut when we traced 7,217 trades to the player actually drafted, valuing future picks with little or no discount picked the trade winners better than the market’s steep discount.\n\nBuy future 1sts from contenders.'},
 {id:'draftclass',src:'x10 draft classes 2016-23',
  ey:'Draft classes',h1:'“Loaded class”?<br><span>Mostly noise.</span>',big:['5–8','fantasy hits in every class’s top 12 picks'],
  bars:{h:'How much classes really differ',rows:[['Real class-to-class spread',1.05,'hits among the top 12 picks, 2016–23'],['Spread from luck alone',1.71,'what random chance would give']],num:true,max:2},
  take:['Every class from 2016 to 2023 produced 5 to 8 hits among its top 12 picks.','The differences between classes are no bigger than luck.','Don’t pay extra for a “loaded” class or sell a “weak” one.'],
  how:'Rookie classes 2016–23. A hit = a top-24 RB/WR or top-12 QB/TE PPR season within 3 NFL seasons. We compared the class-to-class spread with what random luck would produce.',
  cap:'“Loaded draft class” is mostly noise. Every class from 2016 to 2023 produced 5 to 8 fantasy hits among its top 12 NFL picks, and the differences between classes were smaller than luck alone would create.\n\nHit = top-24 RB/WR or top-12 QB/TE season within 3 years.'},
 {id:'coordinators',src:'x26 coordinators',
  ey:'Coaching hires',h1:'New coordinator?<br><span>Watch the defense.</span>',big:['0.62','how closely a new DC’s coverage matches his old team’s'],
  bars:{h:'Carries over with a new coordinator',rows:[['Defense: coverage shell',.62,'16 new DCs'],['Defense: pass rushers sent',.56,''],['Offense: pass rate over expected',.25,'team’s own past: .34'],['Offense: pre-snap motion',.6,'15 new OCs']],corr:true},
  take:['New defensive coordinators bring their coverage and pass rush with them.','New offensive coordinators mostly don’t change how often a team passes.','For fantasy points, projections already price it in: no adjustment beat them.'],
  how:'Head coaches and coordinators 2016–26 matched to team tendencies from play-by-play and charting data. Small samples (15–16 coordinator changes). Then we tested whether any of it improved early-season projections (2024–26): it didn’t.',
  cap:'New coordinator? Watch the defense. A new defensive coordinator’s coverage looks like his old team’s (correlation 0.62), not his new team’s. New offensive coordinators mostly don’t change how often a team passes.\n\nFor fantasy points, projections already account for it.'},
 {id:'contracts',src:'x23 contracts',
  ey:'Contracts',h1:'Expiring contracts<br><span>don’t sink value.</span>',big:['No','extra value drop for vets 28+ on expiring deals'],
  bars:{h:'Ranking players’ value a year later',rows:[['Hashmark’s value model',.830,'without contracts'],['Same model + contract details',.809,'worse']],corr:true},
  take:['Veterans 28+ in the last year of a deal did NOT lose more dynasty value than other vets.','Cap hit, guarantees and years left added nothing to value forecasts.','Sell aging players for their age, not their contract.'],
  how:'Contract data (cap share, years left, guaranteed share, rookie deal) added to Hashmark’s value model, tested on 2023 production and 2023–24 market values.',
  cap:'Expiring contracts don’t sink dynasty value. Veterans 28+ in the last year of a deal did not lose more value than other veterans, and contract details made our value forecasts worse, not better.\n\nSell aging players for their age, not their contract.'},
 {id:'tradehabits',src:'x2 trade habits (v139)',
  ey:'Trading',h1:'Want a trade?<br><span>Ask the traders.</span>',big:['43%','of managers with 2+ early trades traded again'],
  bars:{h:'Traded again in weeks 9–17',rows:[['2+ trades in weeks 1–8',.43,''],['1 trade in weeks 1–8',.26,''],['No trades in weeks 1–8',.12,''],['Your previous trade partner',.45,'vs 34% for others']],pct:true,max:.5},
  take:['Managers who already trade keep trading: send offers there first.','A past trade partner is more likely to deal again.','Hashmark marks “open to trades” on its trade partner cards.'],
  how:'Real trades from our archive of Sleeper leagues: who traded in weeks 1–8 and who traded again in weeks 9–17.',
  cap:'Want a trade? Ask the traders. Managers with 2+ trades in the first 8 weeks traded again 43% of the time later in the season, vs 12% of managers with none. A past trade partner: 45%.'},
];
function build(H,posted){const {page,C,esc,TAGS,ROWCSS}=H;const t=T.find(x=>!posted('research-'+x.id));if(!t)return null;const n=T.indexOf(t)+1;
  const ey=`What the data says · ${t.ey}`;const B=t.bars;
  const fmtv=v=>B.pct?(v<.01?`${(v*100).toFixed(1)}%`:`${Math.round(v*100)}%`):B.corr?v.toFixed(2):B.diff?`${v>0?'+':v<0?'−':''}${Math.abs(v).toFixed(B.dec||2)}`:String(v);
  const max=B.max||(B.corr?1:0)||Math.max(...B.rows.map(r=>Math.abs(r[1])))||1;
  const bar=r=>{const w=Math.max(1.5,Math.abs(r[1])/max*100);const neg=r[1]<0;
    return `<div class="br"><div class="bl"><b>${esc(r[0])}</b>${r[2]?`<small>${esc(r[2])}</small>`:''}</div><div class="bt${B.diff?' d':''}">${B.diff?`<i class="${neg?'n':'p'}" style="width:${w/2}%;${neg?'right:50%':'left:50%'}"></i><u></u>`:`<i class="p" style="width:${w}%"></i>`}</div><em class="${B.diff&&neg?'n':''}">${fmtv(r[1])}</em></div>`;};
  const CSS=ROWCSS+`.br{display:grid;grid-template-columns:1fr 330px 120px;align-items:center;gap:22px;padding:20px 0;border-bottom:1px solid #232429}.br:last-child{border:0}
   .bl b{display:block;font-size:27px;font-weight:750;line-height:1.2}.bl small{font-size:20px;color:#8E8E93;font-weight:600}
   .bt{position:relative;height:22px;background:#1C1D21;border-radius:11px;overflow:hidden}.bt i{position:absolute;top:0;bottom:0;left:0;border-radius:11px;background:linear-gradient(90deg,#E85A0C,#FF7A2E)}.bt.d i{border-radius:0}.bt i.n{background:#6B6C73}.bt u{position:absolute;left:50%;top:-4px;bottom:-4px;width:2px;background:#8E8E93}
   em{font-style:normal;font-size:34px;font-weight:800;text-align:right;color:#FF7A2E}em.n{color:#F5F5F7}
   .big{font-size:150px;font-weight:850;letter-spacing:-.05em;line-height:1;color:#FF7A2E}.bigs{font-size:30px;font-weight:650;color:#C7C7CC;margin-top:14px;line-height:1.3}
   .tk{display:flex;gap:22px;padding:22px 0;border-bottom:1px solid #232429;font-size:30px;line-height:1.35;font-weight:600}.tk:last-child{border:0}.tk i{font-style:normal;flex:0 0 52px;height:52px;border-radius:26px;background:#2A1608;color:#FF7A2E;font-weight:800;display:flex;align-items:center;justify-content:center}
   .hw{font-size:30px;line-height:1.5;color:#D1D1D6;font-weight:500}`;
  const s1=page(`<div class="ey">${esc(ey)}</div><h1>${t.h1}</h1><div class="box" style="top:500px;padding:56px 56px"><div class="big">${esc(t.big[0])}</div><div class="bigs">${esc(t.big[1])}</div></div>
    <div class="foot">Research #${n} · from Hashmark’s own tests on real games and real Sleeper leagues. Swipe →</div>`,CSS);
  const s2=page(`<div class="ey">${esc(ey)}</div><h1 style="font-size:58px">${esc(B.h)}</h1><div class="box" style="top:420px;padding:10px 40px">${B.rows.map(bar).join('')}</div>
    <div class="foot">${B.diff?'Bars: real PPR points minus the pregame projection. Orange = beat it, grey = fell short.':B.corr?'Scale: 0 = no link, 1 = a perfect match.':''}</div>`,CSS);
  const s3=page(`<div class="ey">${esc(ey)}</div><h1>What it means<br><span>for your lineup.</span></h1><div class="box" style="top:420px;padding:16px 40px">${t.take.map((x,i)=>`<div class="tk"><i>${i+1}</i><div>${esc(x)}</div></div>`).join('')}</div>
    <div class="foot">Hashmark runs every claim through tests like this before it goes in the app.</div>`,CSS);
  const s4=page(`<div class="ey">${esc(ey)}</div><h1>How we<br><span>tested it.</span></h1><div class="box" style="top:420px;padding:44px 48px"><div class="hw">${esc(t.how)}</div></div>
    <div class="foot">Free for your Sleeper leagues, read-only, no password · link in bio</div>`,CSS);
  const checks=[C(true,`topic ${n} of ${T.length}: ${t.id} (source: ${t.src})`),C(B.rows.every(r=>typeof r[1]==='number'&&isFinite(r[1])),'every bar has a number'),C(!posted('research-'+t.id),'not posted yet')];
  return {key:'research-'+t.id,checks,title:`Research #${n}: ${t.h1.replace(/<[^>]+>/g,' ').replace(/\s+/g,' ').trim()}`,html:[s1,s2,s3,s4],
    caption:`${t.cap}\n\nWhat the data says, #${n}: every week we test a piece of fantasy wisdom on real results. Hashmark only puts what holds up into the app. Link in bio.\n\n${TAGS} #fantasyfootballresearch`};}
module.exports={build,T};
