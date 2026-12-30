# Hashmark — working notes for Claude

Sleeper-connected fantasy football PWA. The whole app is one file, `index.html`, served by GitHub Pages from `main`.
Data files in `data/` and backtest archives in `bt/` are rebuilt by GitHub Actions (`.github/workflows/`).

## How the owner works
- HANDOFF RULE (owner 2026-12-24): after ANY change that lands (code, workflow, data rule, owner decision), add a dated
  entry at the TOP of HANDOFF.md (what changed, why, how it was tested, open items) and update the matching CLAUDE.md
  notes in the same commit. The next agent reads CLAUDE.md, then HANDOFF.md's top entries.
- Rebuild the analytics engines one at a time to *dominate* (not just beat) public benchmarks; measure on real outcomes,
  give a breakdown of weaknesses and fixes, then **stop and wait for "go"** before building each engine.
- Pull as much free, legal data as helps accuracy. Never scrape sportsbooks or KeepTradeCut directly.
- Never ask for API keys in chat. Keys live in repo secrets: CFBD_API_KEY, ROSTERAUDIT_KEY, ODDS_API_KEY,
  APISPORTS_KEY, HIGHLIGHTLY_KEY, MSF_KEY, ODDSPAPI_KEY.
- Repo is public: archives store numbers only (hashed league ids; no usernames, team or league names).
- No real player photos or NFL logos.
- Design: black/greys, rounded, Apple-like mobile UI; no repetition; clear, concise, data-driven.

## Code conventions
- Changes are layered blocks inserted before `/* ===== boot ===== */`, newest last (v50 … v64). Sources kept in `.build/vNN.js`.
- Wrapper pattern: `fn=(function(prev){return function(...a){... prev(...a) ...}})(fn)`.
- In-place edits via small Python scripts with exact-match counts asserted.
- Syntax check: extract all inline `<script>` blocks into one file and run `node --check`.
- QA: `python3 -m http.server 8765` in the repo, then Playwright (Chromium is preinstalled in the cloud sessions);
  the demo league ("Open demo league") works offline.
- Pushing: `git pull --rebase && git push` (workflows commit data to `main` often). data/report.json conflicts on merge
  are normal (data.yml rebuilds it): keep the newer-code version or rebuild it with `python3 scripts/build_report.py`.
- QA gate (2026-12-12, owner improvement #7): .github/workflows/qa-gate.yml runs after every preview deploy (cf-deploy
  preview=<branch>) and by hand (branch input): crawl_live.js + dup_scan.js on <branch>.hashmark-em1.pages.dev AND
  hashmarkff.com, scripts/qa/gate_diff.py fails on any problem the preview has that live doesn't (script errors, NaN/
  undefined text, overflow, empty cards, page not found, new duplicates; numbers ignored, #wire "big number" skipped).
  Merge app changes only after qa-gate passes for that branch (~15 min).
- Fix agents (2026-11-11/12): brief in `.build/AGENT_BRIEF.md`; tools `.build/tools/mkapp.sh NAME PORT` (private app copy)
  and `.build/tools/asplice.py NAME vNNN`. Agents never edit index.html/CLAUDE.md/HANDOFF/data; the coordinator splices.
  Owner: run ONE agent at a time (several Opus agents at once hit the 5-hour usage limit twice). Agent reports are kept
  in `.build/agents/<name>/REPORT.md` (git-ignored, local to the session).

## Engine status (see the "Hashmark analytics engine review" doc for the original audit)
1. Projections — done. v108 refit (`backtest/e14_data.py` -> `e14_fit.py`, `e14_props.py`): median regression per position
   on the app's own inputs (Sleeper proj, PPG, last-3, xFP, last-3 xFP, DvP rank, implied total, has-PPG/has-xFP), fitted
   2021-24: 2025 MAE 4.961 vs Sleeper 5.199 (16/18 weeks), 2026 5.071 vs 5.185 (7/9); a gradient-boosted ceiling did no
   better (4.977 / 5.075). Shipped weights refit on 2021-25 (2026: 5.059); QB keeps the old PJC (refit worse for QBs both
   years). Props share by position `PJ_PROPS_POS` QB .1 / RB-WR-TE .3 (2026, 1,214 player-weeks: .2 -> 5.322, .3 -> 5.31).
   Full replay incl. props, 2026: Hashmark 5.037 vs Sleeper 5.186, 8 of 9 weeks.
   2026-11-12 audit fixes (each tested on held-out seasons; see HANDOFF.md "2026-11-11/12 engine audit"):
   - e15 (no change): PPR weights already beat Sleeper in half-PPR (2025 4.60 vs 4.90, 2026 4.69 vs 4.88) and standard
     (4.40 vs 4.73; 4.45 vs 4.67); format-specific weights gained <0.3%, not shipped. proj_panel `build(seasons,
     scoring="ppr"|"half"|"std", C=None, feats=False)`; report key `projections_fmt` (scripts/rpt_formats.py).
   - e24 (no change): nothing beat the QB formula on both 2025 and 2026; on clean 2026 it only ties Sleeper (5.94 vs
     6.00, CI includes 0). QB props: keep PJ_PROPS_POS.QB .1 and the flat 1.6 pass TDs (pass-TD line tested worse).
   - p111 (e28): hand-set multipliers measured. Questionable x.88 -> x.97 (Sleeper itself discounts Q tags since 2025, so
     .88 double counted); doubtful x.35 -> x.02 (1 of 278 doubtful players played); limited-practice x.97 removed;
     did-not-practice x.9 kept (.888 held out); wind x.94 and rain x.97 kept (fitted .928; rain only from gamebook
     text). Patched in BOTH hmProj definitions. proj_panel reads the questionable factor from index.html.
   - e28 K and D/ST (no change): the app shows Sleeper's number (kdPts / hmProj wrapper); no correction beat Sleeper on
     both seasons. Report key `projections_kd` (scripts/rpt_kd.py). 71 kicker-weeks had no Sleeper projection (shows 0).
   - v114 (e26) rest-of-season points/wk: `ROS114` = 25% shipped rosPPG + 75% per-position fitted model (Sleeper proj,
     PPG, last 3, xFP, last-3 xFP, last season, games, injury, depth chart, missed games, age, week); held out 2025
     3.82 -> 3.50 pts per team game (best simple method 4.51), 2026 4.24 -> 3.94. wvRate kept (wins its 4-week horizon).
     Report key `ros` (scripts/rpt_ros.py). Shipped estimate ran 1-4 pts/wk high for starters before.
2. Win odds / playoff odds — done (fitted on 44k Sleeper matchups).
   p112 (e29, 99,975 league matchups 2021-26, fit 2021-24): `const WP={k:.16,c:5,b:.918}` (b was 1.01: favourites were
   overconfident after the projection refit). Held out: 2025 Brier .2138 -> .2135, 2026 .2105 -> .2103; top decile 2026
   said .937 won .927 (was said .939 won .916). k/c kept so season/playoff simulations (use k,c only) are unchanged.
   build_report grades every league in its own scoring (half/std panels + `sc_adj` from Sleeper's projected stat line).
   v123 (e20, play-by-play 2023-25, fit 2023-24, test 2025): live player projection = shipped rule x (1 + g x team
   margin/10), g QB -.14 RB -.06 WR/TE -.2, held .4-1.6 (MAE 3.62 -> 3.56); live spread `LV123` {p 1.2, s .909} (s was
   1.1; changed with p112 so live odds stay as tested). Only when ESPN supplies live scores. Report key `live`.
   v112/v113 matchup "likely X-Y": v113 builds each team's 80% range from its starters (E30.player per position, measured
   correlations QB-WR/TE .23, QB-RB .07, opponents .04, K/DST fitted sd, asymmetric z -1.086/+1.735): 2026 lineups 82.1%
   inside (was 76.1%, 21.8% above). Note: replayed team totals run 8-11% below real scores (median projections +
   scoring the archive lacks); head-to-head odds are unaffected, the range's skew absorbs it.
   v116 (e32, 617 finished leagues 2022-25, fit 2022-23, held out 2024-25): playoff/title odds. PO.u/PO.sh refit kept
   .04/.5; three live bugs fixed (`po116Weeks`, `po116Med`): this week's game was never simulated while the record lagged,
   the last regular week played 6 random weeks (L.remWeeks||6), median wins were not simulated. Playoff Brier .1170 ->
   .1165 (standings rank .129), last week .057 -> .046; said 60-75% made it 68%. v127 uses the week's real result once
   every starter's game is final. Report key `playoff_odds` (scripts/rpt_playoffs.py reads backtest/e32_fix.json,
   force-added to git). v127 half-PPR pregame b .849 (`HB127`; build_report matches: rec == .5).
3. Value engine — done (fitted on 2020-24 dynasty markets vs production; measured age curves; pick values).
   v106: Value card breakdown (`vb106`): Dynasty market 60% / This season 20% / Hashmark model 20% (SF; 1QB .6/.25/.15),
   keeper = keeper value 50% + this season 50%, redraft = experts 62% + model 38%; footer names the adjustment (league
   size, TE premium, catch scoring, injury, smoothing; `vb106Why`). Young-player retest `backtest/e13_young.py`
   (owner: Germie Bernard 955 vs market ~1,250): see HANDOFF.
   v107 (removed) -> v118 (e16): young-player adjustment fades with age: production model looks 4 seasons ahead at .8
   discount with weight 1 at <= 23, 2/3 at 24, 1/3 at 25, 0 from 26 (`YW118`, hmModelVal wrapper); NO this-season cut.
   e13's Superflex this-season input was empty (bt/hv.json.gz "rsf" has no November lists), so v107's cut was an
   artifact. Held out 2023-24: SF all 722/1,178 -> 722/1,174 (miss vs next-year market / 2-season production), <= 23
   697/1,162 -> 694/1,136; 1QB helps too (713/1,169 -> 711/1,165). Largest one-year value step 9% -> 3%.
   Demo league deals rosters by value, so value changes reshuffle demo teams (matchup odds there move; not a bug).
   C2: FFC ADP feeds (adp_ppr/dyn/rook) are near-empty in-season; build_values keeps the last good board (same season,
   <= 150 days, `carried:true`) or drops the source; nothing in the app reads those keys.
   v121 (e18, nflverse 2016-26, fit 2017-21, held out 2022+): breakout odds = logistic model (next season for
   dynasty/keeper, rest of season for redraft), capped 60%; AUC .72 -> .92, 30%+ calls came true 5.5% -> 30% (old odds
   said 18% on average for a 2.6% event). `p.broke` = top-12 QB/TE or top-24 RB/WR this or last season. Risk = within-
   position percentile of predicted bust share (rank corr .26 -> .36; top tier busts 60%, safest 30%). Players without
   adv data and IDP keep old numbers. Trend lists show 10%+ breakout odds only. Report key `signals`.
4. Trades — done. v119 (e25, owner approved after before/after examples): TC d .75 -> .9, g 1.3 -> 1.0 (smaller
   consolidation premium). 18,221 real dynasty/keeper trades; scored on points above replacement only in weeks the
   players STARTED for the team holding them: shipped constants worst of 20 on 2021-24; 2025 Brier .2258 -> .2242,
   2-for-1 said 70 won 67% -> 74%. Young-player value bump made grades worse (no age term). IDP: 30 trades, stays out.
   Report key tested.trade_grades (scripts/rpt_trades.py). Original grades from 7,656 real trades; redraft graded on championship odds; keeper leagues blend this season
   with next season's keeper value (weight fitted on 1,657 keeper trades: ~25% at 1 keeper per 10 roster spots,
   ~35% at 2, levelling near 38%; contender ×0.75, rebuilder ×1.3); keeper pick costs; IDP kept out of trade ideas.
5. Waivers / FAAB / buy-sell / usage risers — done (v64). Adds ranked by 4-week lineup lift with best drop; fitted
   rate `wvRate` (coefficients `WVC`); FAAB bid tables `FAABQ` + league calibration `faabLeague`; trending top 100;
   buy/sell from fitted rate vs season pace; Hot streaks tab; weekly track record (localStorage `hm_tags_<league>`).
   v65 (from the redraft retest, `backtest/e9_exact2.py` + `e9_fix.py`): each add/drop pair scored g' = lift − 0.25 ×
   drop's own 4-week points (`WV_DROPW`); shown from g' ≥ 4, ≥ 6 in dynasty (`wvBar()`); "close call" flag when the drop
   projects ≥ 45% of the add. Redraft shown moves +10.8 real pts / 73% helped / 20% hurt (was +8.7 / 68% / 25%);
   managers' claims +7.6 / 66% / 17%. No position correction: position effects flip between seasons. See HANDOFF.md.
   v67: free agents' outlook trimmed 1.5 pts/game when picking (`WV_FAH`, winner's-curse guard). With lineups set before
   games (`r3s`), redraft shown moves +8.8 / 25% hurt (v65 +7.2 / 32%); keeper +7.3 / 25%; dynasty +4.3 / 34%.
   v115 (e31, 516 leagues 2024-25, lineups set by today's projection, real points over the next 3 weeks): a WR add whose
   best game is >= 45% of his season points (`WV_SPIKE`, `wvSpike`) no longer counts as a move ("One big game" tier).
   Chosen on 2024, checked 2025: all formats +6.75 -> +7.51 pts, hurt 24.0% -> 22.3%; redraft +8.38 helped 62% hurt 23%;
   keeper +7.18 59/23; dynasty +6.08 50/21; WR dynasty -1.1 -> +8.4. Managers' own claims (honest measure) redraft +3.79,
   keeper +3.08, dynasty +1.16. The old "73% helped" and "managers +7.6" were hindsight-lineup numbers: both waiver lines
   now read report.json `tested.waivers` (scripts/rpt_waivers.py, by_fmt). No 2026 check (roster archive lacks 2026).
4a. Trade finder (v68): ideas must fit BOTH teams' plans. Plan from record + playoff odds (dynasty/keeper: rebuilding if
   po<=.15 or win%<=.3 after 4 games; contender if po>=.5 with win%>=.45, or win%>=.65), user can set Contend/Rebuild
   (localStorage `hm_plan_<league>`). Contender side: starting lineup +0.3 pts/wk or more; rebuilder side: no players at
   age cliff-1+, and 1.5+ years younger or adds a pick. Market within -15%/+20%; you gain value to your roster, they lose
   at most 8% of theirs. Redraft: their lineup must improve too. Card explains the fit for each side.
   Tested (`backtest/e11_trades.py` + `e11_an.py`, 3,413 real in-season dynasty/keeper trades 2022-25): contender sides
   that fit raised their real lineup 80% vs 44%; rebuilders gained dynasty market value 1 yr later 73% vs 40%; both sides
   benefited 48% (fit both + fair) vs 19%. Caveat: rebuilders' NEXT-season production favours veterans; two seasons out,
   player-only fits +58 pts vs +25 (n=103) - the rebuild rule is backed by market value more than near-term production.
4b. v69: owner asked for ideas that are "not egregious" for the other side rather than strictly win-win, and targets
   beyond breakouts. Redraft has its own search (`rdFinder`): your lineup +0.5 pts/wk, title odds not down; theirs at
   most -1.5 pts/wk and -3 title pts; market: they give up 15% or less. Keeper/dynasty: your side must fit your plan;
   theirs only `okForThem` (contender lineup >= -1, rebuilder no ageing vet unless with a pick); full fits rank first.
   Trade targets (`targetsAll`): breakout -> buy-low -> lineup upgrades at fair price (young players when rebuilding).
6a. Live games (v66): in-game projection = points so far + pregame projection × share of game left (ESPN scoreboard
   clock, fallback kickoff time); win odds narrow with the share of lineup points left (`gameState`, `lineupLeft`).
6b. v70: no start/sit advice for locked players. `locked(p)` = his game has kicked off (`gameState` from v66, else schedule
   final flag / 4-hour kickoff window). `alertsFor` (feeds matchup "Needs attention", home moves, start/sit) skips locked
   starters (finished ones show "has played · X points banked") and never suggests a locked bench player.
   v71: 2+ finished starters fold into one line ("N starters have played · X points banked").
   v72: `pc()` shows "<1%"/">99%" (never 0/100 unless certain); live win odds held to 0.1-99.9% until all games final;
   win-chance texts use pc (bar widths still PCT); edge-by-position says "live projection" during games; LIVE badge
   number only for players rostered in the league being viewed.
   v73: methodology paragraphs move behind info buttons (`CONDENSE` rules matched by opening words, applied in `decorate`;
   full text goes to `DEFS["cx_*"]`, button in the section's tag pill or heading, never inside team-name headings);
   trade cards are one compact line per side. Add a rule to CONDENSE when a new long explanation is added. Legal stays.
   v74: matchup lineup cells (`mxCell`/`mxBench`): bold = real league points once a game starts (from matchup
   players_points), grey "proj" before kickoff; status Final / Q4 13:06 · proj / opponent+time; Sleeper weekly stat line
   (`loadWkStats`, `statLine`, refreshed with live scores). Needs attention: opponents' problems without advice, "played"
   line as footer. Page chrome (`pageChrome`, final render wrapper): no breadcrumb eyebrow, sub-title replaces title.
   One info button per row. Waiver rows: tier pill under the number. Trade cards show value in points, not %.
   Wider tap areas for inline links (::after); War Room buttons 36px.
   v75: player tiles (`mono`) show POS / jersey number / TEAM stacked (small) or big number with "POS · TEAM" (large);
   "–" when Sleeper has no number. No initials.
   v76: small box = number + team only; list rows put the position tag before the name and drop the team text (inline
   tag keeps only age in dynasty/keeper); matchup live cells "21.0  23.7 proj" with a red dot + clock in the status line;
   K and D/ST get their own named rows (`kdMatchRows`/`kdCell`, names from `kdMeta`).
   v77: risk "missed games" = weeks listed Out/Doubtful on this season's injury reports (`values.json` injh[2]), not team
   games minus games played (that branded backups / new signings injury-prone). Fallback without data: gaps between a
   regular's appearances only. Value breakdown hides the win-now/future split when both are 0.
   v78: live lineup cells (players and K/DST) get a tinted card with a red edge, pulsing dot and red "LIVE" label.
   v79: overtime-safe game state. Final only when ESPN `type.completed` or name contains FINAL (end of regulation/period
   and OT stay live, labelled); time-only estimate keeps a game live up to 5.5 h (was 4.2); liveSet windows 5.5 h.
   v80: final matchup cells show ▲/▼ difference vs Hashmark's pregame projection (`preProjOf` = hmProj, else Sleeper proj;
   K/DST via kdPts with no live data), green/red, grey within 0.5.
   v81: "Final · W 27–24 vs TB" (`nflResult`): scores/opponent/home from the ESPN scoreboard (GCLK.m pf/pa/opp/home),
   fallback sched.json as/hs.
   v82: lineup rows align (names on one line, scores pinned to a shared bottom line); "N of M starters finished · X pts
   scored" uses this matchup's own players_points (was max across leagues -> inflated); bench rows: short right column,
   result + stats under the name.
   v83: bench finals get the vs-projection marker. Roster tab (`vRoster` override; other teams still use `vTeam`):
   3x2 at-a-glance boxes (this week + win%, power, playoffs, roster spots/IR/taxi, bye/injury holes next 4 wks, risk);
   To do (`rosTodo`: lineup alerts, best waiver add, cut candidates <4 pts/4 wks not value-protected, sell-high, week
   holes); Depth chart per position (`rosRow`: slot chip/BN/IR/TX, age, ROS/wk, value or rank, injury + SELL tags,
   this-week proj) incl. K/DST; Next 4 weeks planner (`rosHoles`, week-specific holes beyond permanent ones); roster
   moves + keeper plan; start/sit breakdown collapsed.
   v84: no Final/Live flip-flop. ESPN scoreboard requested for this week (`GCLK_URL`: seasontype=2&week=&dates=); each
   response merges into GCLK.m (teams missing from a response keep their last state); a "post" never reverts, and
   gameState returns a known final regardless of age.
   v85: game clock fetches ESPN's default AND week-specific scoreboards (`gcParse`), merges every success (finals never
   revert); if ESPN answered in the last 5 min without the game and kickoff was 3.4+ h ago, it's final. Kickoff-only
   estimate and liveSet windows: 4.5 h.
   v86: Sell-high / Buy-low cards list up to 4 built trade options (`tradeOpts`: 1-for-1, 2-for-1, 1-for-2, at least one
   of each type when available; same scoring as the finder; max 2 per team) with Build buttons. Realism (`realOK`, also
   filters finder): asking for a team's most valuable player needs the market to favour them 5%+ and their lineup not
   to drop; asking for their top player at a position needs their lineup not to drop more than 0.3 pts/wk.
   v87: bigger deals (`bigDeals` in the finder; `tradeOpts` wrapper on cards): 2-for-2, 3-for-2, 2-for-3 from each side's
   top 7, shared `dealEval`, higher bar (redraft +1.5 pts/wk; keeper/dynasty +5% value, and non-rebuilders' lineup
   ≥ -2 pts/wk); redraft big deals must not lower your title odds. New finder filter tabs.
   v88: Sleeper-wide manager percentiles on My stats ("All leagues"): "Top X%" / "Bottom X%" / "Average" (`topTxt`),
   `mrPanel` + `mrOpen` breakdown sheet, `mrSeasons`/`mrCareer`. Reference `data/mgr_ref.json` from
   `scripts/build_mgr.py` (run by leagues.yml after the crawl): 9,357 team-seasons / 828 leagues after outlier filters.
   Season score = all-play z .45 + finish value z .40 + lineup efficiency z .15, per format bucket (type x size, min 150).
   Career: title seasons 1.25x, below-average keeper/dynasty season before a title within 2 seasons 0.5x, shrunk toward
   average by k=(1-tau2)/tau2 (tau2 assumed .25 until the archive has 300+ repeat owners, then measured).
   Crawler now stores hashed owner ids (`uhash`, "hmu:" salt) + hashed previous league id; backfills old leagues;
   seasons 2019+; leagues.yml MAX 1500 / GROW 250, push trigger limited to main. League views keep league-mate ranks.
   v89 (owner: weigh titles, playoff records and points titles enough that off years don't make everyone average):
   "out" is now hardware = finish value + .1 per playoff win + .3 points title (ref v2: PT/PW); weights ap .40 /
   hardware .45 / lineups .15; title seasons 1.5x, points-title seasons 1.15x; once a career has a title or points title,
   below-average seasons count .75x; rebuild-before-title .5x. Panel shows letter grade (SKG), titles, finals, points
   titles, playoff record.
   v90-v98 rebrand + rebuild (see HANDOFF.md for the brand decisions): v90 Pylon palette/fonts/P2 mark/icons, dock
   Huddle·Team·GM·Scout, `#menuBtn` -> Locker (route `stats`); v91 Huddle (`vHuddle`, `hdPhase`, `hdMove`, `hdMatchups`);
   v92 Locker Records/Almanac (`STB.records`, `STB.almanac`); v93 Sleeper-wide waivers/trades/drafts (`mrTrans`, ref
   metrics wv/tr/dr from `trans_metrics` in build_mgr.py; waiver = pickup QUALITY, volume tested ~0 vs winning);
   v94 Scouting report (`scButton`/`scOpen`, button under the matchup page); v95 Voices (`VOICES`, `VOICE_FX`, LS
   `hm_voice`, default numbers) + Huddle "Last week" personal lines (`pvLines`); v96 weekly awards + share images
   (`awData`, `awImage`); v97 The Wire (`wireStories`, route `wire` in the Team hub, top story on Huddle); v98
   notifications (`nfCheck`, LS `hm_notif`, quiet hours; local/background only, no push server yet).
   v99 motion + polish (owner: skip sounds and haptics): directional page transitions (`m99Dir`: tab cross-fade, deeper
   slide-in, back slide-out), count-up on first view / tick on change keyed by the number's label (`m99Nums`; Top/Bottom
   ranks never count), bars fill once per screen (`m99Bars`), press spring on every tappable thing, pylon loader +
   skeletons (`HM_LOADER`, `m99Skel`), empty states in the voice (`EMPTY99`), pull to refresh (Huddle, Matchup, Wire),
   instant open from the last Huddle snapshot (LS `hm_snap`, `S._snapOn` blocks demo renders until live data arrives).
   v100 consistency audit: Locker tile grades come from the Sleeper-wide percentile on "All leagues" (no A+ next to
   "Bottom 48%"); Luck/Activity ungraded; Skills radar labelled "vs league mates"; Sleeper-wide card's titles block is
   one line; `pageChrome` keeps info buttons out of h1 text; League page one tab row (`ltMerge`); Huddle eyebrow above
   the greeting, awards top 3 + "All awards" sheet, tiles that duplicated tabs removed ("More"); "you" tag in Pylon, no ▲;
   tab names Huddle · News · Gameday and Team "Player news"; search PAGES renamed (+ The Wire, Records, Almanac);
   position chips neutral everywhere (specificity override); My teams card shows projections pregame, not 0.0-0.0.
   v101 release detection (owner: "Jordan Love was released" came from the headline "Jordan Love Makes The Cut"):
   `relMatch` only counts transaction phrasing (team verb + name, "was/has been released|waived|cut", "released by/from",
   "cut ties with"); and if Sleeper still lists the player on a team, a release story only counts for 36 hours.
   v102 The Wire in depth (`wxCtx`, `wGameStory`, new `wireStories`/`wireStory(s,brief)`): lead + fact panel + details;
   game stories (kickoff chance, top 3 starters, loser's biggest miss vs average, zero-point starters, bench left and
   whether the best lineup would have won, records/odds after, lifetime H2H); trades (each player: team, age, pts/g,
   ROS/wk, value; picks; points started since; ROS and value balance only when every piece has a number, no value
   verdict when picks are involved); waiver bids vs the league's median winning bid; standings (rank, PF rank,
   all-play, luck, odds, next opponent, core, track-record notes); playoff race table; Week in review; Injury report;
   Who's hot (last 3 weeks). Huddle shows the top story brief with "Full story".
   v103 lighter launches: data files go through the service worker (`sw.js` `dataFetch`: keeps each file with its
   ETag/Last-Modified, sends If-None-Match, reuses the copy on 304, works offline); app fetches use fixed URLs with
   cache:"no-cache" (no more ?t= busting with no-store); the 1.6 MB college file only loads in Scout; finished Sleeper
   weeks (>= 2 weeks old) cached in IndexedDB for good, last week for 6 h (`hxGet` wrapper, key hxw1:<path>).
   Note for QA: Playwright disables the HTTP cache whenever page.route is used; test caching without routes.
   Cleanup: 21 provably dead items removed (superseded definitions never called before being replaced, captures of
   old versions never used; acorn analysis, see HANDOFF). Only ~2% of the code was dead; most size is live features.
   v105 (owner: scrolling Players, the app "timed out", closed See all and jumped to the top): background renders
   keep the page. The 45 s live poll (`pollQuiet`, S.quiet) and the 3 min transactions / game-clock timers (`bgRender`)
   only redraw live pages (`UI105_LIVE`: home, matchup, league, team, roster, gameday, tx); they wait 1.5 s after the last
   touch/scroll; every same-route redraw restores expanded `.lmore` lists (marked data-open), open details, table
   side-scroll and scrollY. New timers that redraw must call `bgRender()`, never `render()`.
   v130 (owner: 30 s live, 3 min otherwise): one scheduler (`LV130`, 5 s tick) refreshes scores every 30 s while any game
   is live (liveSet or ESPN st "in"), every 180 s otherwise, and on return to the app (15 s+). The old 45 s / 60 s timers
   and the forced ESPN-clock timer still exist but their automatic calls are skipped; pull to refresh (touch event) runs.
   New refresh logic must go through lv130Refresh(), not new setIntervals.
6. NFL team ratings and matchups — done (v104, `scripts/build_teams.py` -> `data/teams.json`, run by news.yml every 30 min,
   writes only when something changed). Backtests `backtest/e12_*.py` (games 2002-2025, player weeks 2021-25):
   points-margin Elo (K .08, home 2.0, prior x.7, cap 28, sigma 12.5) Brier .2246 on 1,355 games 2021-25 (old power
   rank .230); closing line .2118 -> odds use the line when posted, the rating otherwise (fitted blend weight on the
   line = 1.0). 1-6 weeks ahead the rating beat market-implied ratings (.220-.227 vs .226-.232). Defense-vs-position,
   opponent-adjusted and shrunk, improves player MAE by only ~0.02 (context only). Implied team total moves players
   (QB best/worst 10% of environments +3.5/-2.5 pts) but Sleeper's projection already prices it (adding it on top
   tested worse) -> this week's projections unchanged; the environment factor (beta QB .577 RB .535 WR .245 TE .224)
   is used only for future weeks: Scout › NFL teams Power rankings + Fantasy playoffs table, GM › Waivers Streamers
   (QB/TE/DST/K), Team › Roster Fantasy playoffs for your starters. Prediction log graded in teams.json `log`/`card`.
7. Devy (see engine 7 below) and C4 snapshots: `scripts/snapshot_proj.py` + `.github/workflows/snapshot.yml` freeze
   Hashmark's projection per game at kickoff into bt/proj_log/<season>-<week>.json.gz; scripts/rpt_snapshot.py grades
   them (`projections_live`, report row "Recorded before kickoff"). e27 leak check: bt/sleeper_proj is fetched after
   games but not revised by results; it reflects inactives (honest for lineups set at kickoff; ~+0.02 MAE earlier).
   v120 (A5): log keeps per game `early` (first prediction, with days before kickoff) and `final` (last pregame, rewritten
   until kickoff, frozen after); card {final, early (7+ days out only), by_src line/rating}. build_teams.py env overrides
   HM_OUT_TEAMS, HM_GAMES_CSV, HM_SCHED, HM_ODDS, HM_NOW for testing. Nothing graded on real games before 2026-11-12.
   v122 (e19): Streamers' D/ST (.6) and K (.5) factors match the fitted elasticities; no rule beat them on 2025-26. Tag
   fixed to "next 3 games"; top-3 D/ST streamers beat the average free agent by 2.6 pts/wk (81% of weeks, 2021-26).
7. College prospect (devy) — v124 (e23, cfbfastR-data rosters/stats + nflverse outcomes; classes 2016-20 fit, 2021-23
   held out; hit = top-24 RB/WR or top-12 QB/TE PPR season within 3 NFL seasons): fitted "starter odds" (`dvOdds`,
   `DVM124`): AUC .903 -> .918 final season, .839 -> .865 one season earlier, .697 -> .743 two earlier, vs the hand-set
   score (kept for board order). Recruiting rating (CFBD, Actions only via manual .github/workflows/devy-test.yml) wins
   everywhere (.930 / .880 / .772, log loss better too): `DVM124.pwr` shipped (undrafted prospects; rating = p.rec.rating,
   else unrated flag); pre-draft odds display capped at "40%+" (35%+ bin said 42%, happened 31%, n 16). Note: TEs lead the
   40%+ group (top-12 TE is an easier bar; few TE hits behind it). Rated share train 62% / test 51% / app 2027 62%. build_cfb: position
   fallback for '?'/'NA' rosters; recruiting classes cur-7..cur.
8. Confidence labels + live model report card — done (v108). `scripts/build_report.py` -> `data/report.json` (data.yml,
   twice daily) grades the app's full projection replayed by `scripts/proj_panel.py` (stdlib; downloads nflverse weekly +
   ffopportunity to /tmp/hm_dl, reads PJC/PJ_PROPS_POS from index.html), win odds (Brier .211, calibration), NFL picks,
   ranges (cells pos x tier x volatility x questionable, fitted 2021-24, 80% range held 81% on 2025-26). App: `e8Range`
   (hmProj wrapper sets lo/hi/sd/conf), labels HIGH/MEDIUM/LOW (`e8Chip`), player card "Week N projection" (stat tile
   relabelled "Sleeper's Wk N projection"), matchup "likely X-Y" under team totals (sd = .16m+5), start/sit "Coin flip"
   under 58%, Report card page (route `report`, `vReport`, link card at the bottom of the Locker, in search), track-record
   lines on Waivers (Best adds) and Trade finder (dynasty/keeper).
   v126 report card rows: rest of season, half-PPR/standard, breakout odds, risk score, kickers and D/ST, trade grades,
   playoff odds, recorded-before-kickoff (appears once graded). v128: Clutch tile ungraded on All leagues.
   v125 (owner decision): Locker Sleeper-wide ranks need reliability n/(n+k) (k=(1-tau2)/tau2 from mgr_ref.json): grade
   from .5, muted "small sample" from .25, record only below; trades and drafts HIDDEN from the Sleeper-wide panel
   (tau2 .06/.035: ~16/~28 seasons needed); tiles say "mostly luck season to season". "How repeatable" line per skill.
   v127 (e33): verdict "expected" = v114 model refit per GAME PLAYED (`ROS127`, `exp127`; net right buy/sell 2025
   133 -> 148, 2026 78 -> 101, sell precision 78 -> 91% / 74 -> 78%); questionable play-rate line (practice x position)
   on start/sit, roster To do, Needs attention (projection unchanged). Replacement levels and kicker 0-fallback tested:
   no change.
   v113 (e30, owner decision 2026-11-12): ranges from per-position piecewise-linear quantile curves (RPT.ranges.model,
   `E30`, new `e8Range`; old cell table = fallback): held out 2025-26 80.1% inside (9.7% below / 10.1% above). Past
   volatility, games played and questionable did NOT predict misses, so HIGH/MEDIUM/LOW labels were REMOVED (owner chose
   "drop labels" after a side-by-side). Player card: projection + range + "lands inside 8 times in 10". Report card
   "Projection ranges" table by position (inside/below/above). Start/sit keeps "Coin flip" (<58%).
   Report plug-ins: scripts/rpt_*.py each `section(ctx)` merged into report.json by build_report.py (HM_OUT env to test).

## Open items
- Audit list 2026-11-11/12: all items done (see HANDOFF.md).
- Watch the first real runs: snapshot.yml (first call to Sleeper from Actions), build_cfb with cur-7 recruiting.
- Not verifiable here (no Sleeper/ESPN access): v121 breakout/risk and v123 live-score term in a real league; Sleeper's
  practice-status field format for the v127 questionable line.
- v129: topTxt "Average" = 45th-55th percentile; QB range top x1.03 (chosen 2024-25, held out 2026 77.1% -> 80.4%);
  TE left as is (78-80% every season 2021-25 on the report population, 2026 75% at n 271 = edge of noise; recheck as
  2026 fills in); Skills tile ungraded on All leagues.
- WR waiver adds largely fixed by v115; dynasty waiver test still can't replay value-protected drops.
- v131 + p131 (outside new-user review, owner said fix 1-5): Huddle tiles skip the hero's move (`hd131Same`: same t + go;
  Moves tile shows "Next: …"); hero for Sell high/Buy low reads "Sell high: X"; insights lead with the call ("Running
  hot: scoring X a game more than his usage supports", "TD rate likely to cool: …", "Due to rise", "More TDs likely");
  "105.3 vs 82.0" on Huddle; "You're contending in …"; empty Trade Lab hub tiles say "None right now" + what appears
  there (`TL131`). Review item 1 (dock covering the last tile) was a full-page-screenshot artifact: main already pads
  96px + --dockb. Review items 6-12 (44% vs 0% win check, sign-in pitch/theme, contrast, roster rank vs value, jargon
  explanations, trust line, greeting): done in v132-v135 below; tagline (7) being brainstormed with the owner.
- v132: leagueSummary cache (Huddle/My teams win chance) lives one redraw only (1.5 s); it used to survive projection
  changes until a score changed, so Home could show 79% while Team showed 29% (review item 6, reproduced and fixed).
- v133: light-mode text contrast to WCAG AA: --good #08795B, --bad #B8253F; small orange text (.hdk, .stcmp, .tag.good,
  .wtag.w-acc, devy .dvo/.dvp/.dvr .up, active dock label) #BF4706; fills/buttons keep #E85A0C. Grey meta text already
  passed. Contrast checker false positives: gradient pills (.pill.hot) and translucent pill backgrounds.
- p134: roster rows show value rank ("WR6 value") instead of the raw number; Next 4 weeks lists slots empty every week
  once ("Empty every week: FLEX").
- v134: confidence notes in plain words (`CF134`); "Value to you" says why ("you'd start him less than most teams
  would"); roster glance boxes explained behind one info button (DEFS.rosglance).
- v135: proof line under the Huddle's top move (`hd135Proof`: waiver track record / sell 91% / buy 69% held-out 2025 /
  projections vs Sleeper weeks); greeting uses the Sleeper display name in live mode; live note says 30 seconds.
- v136 (owner: Luther Burden, concussion + questionable before a bye, showed Long term LOW "Uncertain injury
  (Undisclosed)"): Sleeper's "Undisclosed" no longer counts as an uncertain (heart/spine-type) injury unless the player is
  on IR/PUP/NFI with no named injury in 3 weeks of news; otherwise minor, named from the news (concussion, ankle ...).
  Short term is capped at Medium while a player carries any injury tag ("but listed questionable (concussion)").
  Matchup page win bar (.wp) now orange for you / plain track for them, like the other win bars (was mint/rose).
- v137 (owner: Burden "worth less to me" on his rebuilding keeper team; the card said REDRAFT): the player card values
  for the league selected in the app. The Value tag now names the league and "Value to you" starts "On / Not on your
  roster here." Value to you = market x (your lineup loss or gain / average other team's)^.6, clamped .5-1.6 (-34% is
  the floor). Known asymmetry, not changed: valIn adds a breakout bonus for contenders that valOut never gets.
- Edge tests x1-x8 (2026-11-13, HANDOFF "outside the box"): win-max lineups and playoff schedules dead; owner said go on
  4 builds, one at a time: A offseason sells, B crowd add/drop in projections, C league-mate profiles, D injury types.
- v138 (build A, backtest/x7_fit.py -> x7_fit.json): `OFS138` Nov->May dynasty value drift vs the market by fmt x pos x
  age band (rookie/<=23/24-26/27-29/30+) x rank tier (top 60 / 61-200). Held out 2023-24: flagged (-25%+) lost 41/46%
  by May vs 23/20% others (70% fell more); expected +15%+ held -3/-7% vs -26/-21%. Dynasty/keeper only, Oct 1-Mar 1:
  roster To do "Sell before the offseason" (owned, -20%+, value >= 800) and an "Offseason:" line on the Value card.
- Build B (backtest/x3_fit.py, NOT shipped): crowd add/drop rank (900 leagues, window Monday -> first kickoff, no
  post-game leak) did not improve Hashmark's projection held out 2024-25 (MAE 4.822 -> 4.828; 3-week residuals flat).
  The x3 crowd edge was vs Sleeper's projection only; Hashmark's inputs already carry it.
- v139 (build C, backtest/x2_fit.py): trade habits persist (2+ trades in weeks 1-8 -> 43% trade again in 9-17, 1 -> 26%,
  0 -> 12%; previous partner 45% vs 34% chance). Trade partners + Trade finder cards: "Open to trades: N trades this
  season · traded with you" (`tr139`, from L.tx); partners with equal fit sorted by trades. League-only FAAB bid style
  does not persist (r .11) -> no bid profiling.
- Build D (backtest/x6_fit.py, NOT shipped): injury-type multipliers on Hashmark's projection (questionable / first game
  back / games 2-3 back, fit 2021-23) made held-out 2024-25 worse: per type 4.103 -> 4.142 MAE (900 rows), pooled worse
  too (Q 4.366 -> 4.426, R1 3.871 -> 4.084); per-type patterns flip between periods. x6's effect was vs Sleeper only.
  Untested idea: injury type in the v127 questionable play-rate line (hamstring played 59% vs 63-73% others).
- v140 (owner): My teams tiles size scores to the tile (container query on .lbx) so "proj" never runs past the edge;
  h1/h2/h3 lowercase (wordmark style) except names (`hnm140Mark` MutationObserver adds .hnm when a heading equals a
  league/team/owner/player name) and The Wire headlines (.wst). Trade calculator redesign (A tug of war / B verdict first
  / C scoreboard) and trade sharing (1 image card / 2 link with trade in # / 3 short link + live preview via a worker)
  shown as mockups. Owner: B for the calculator, add buttons under each side, share = image only.
- v141: two-team calculator = verdict card (`C141V` grade -> "Do it." ... "Don't send this.", value/lineup or title odds/
  comes-out-ahead line), You give + Add / You get from <team> + Add, lineup bars, what changes, Make it fair (`c141Fair`:
  their players that re-grade you to -2%..+12%, each tested with calcEval), Share (`c141Image` 1080x1350 card -> share
  sheet or download), old result under "Full breakdown". 3-4 team trades keep the old layout.
- v142 (owner): every win-chance bar is the orange gradient (tlPaint wrapper: bar whose neighbouring text says win
  chance/odds); other bars keep the green/yellow/red traffic light. Owner asked about a projected-value-over-time graph
  for trades: x9 test run (backtest/x9_paths.py -> x9_fit.json; train paths END before 2023, test starts 2023+):
  players: median beats "value stays flat" by 2% at 6 mo, 6.5% at 1 yr, 17% at 2 yrs, 23.5% at 3 yrs (60 days: tie);
  10-90% bands hold 76-80% (slightly narrow). 1,256 real keeper/dynasty trades 2023+: side ahead later picked 69.3% vs
  67.9% flat at 1 yr, 65.6% vs 59.5% at 2 yrs, 57% vs 52% at 3 yrs (n 126).
- v143 (owner "go": both sides' market value + dotted value to your team): calculator "Value over time" card for
  dynasty/keeper two-team trades (under the lineup bars). data/valpath.json from backtest/x9_ship.py 1.1 (cells x 11
  quantiles, bands widened x1.1: x9_cal.py held-out coverage 81-84%; pick buckets r1e/r1m/r1l/r2/r3/r4 = real 2020-24
  rookies' values .5/1.5/2.5 yrs after the draft). `vp143Sim` 500 seeded draws per side (stable per trade), points
  Now / Draft (or 6 mo) / 1 / 2 / 3 yrs; dotted = median x today's roster-fit ratio (implied() / market); headline names
  who's ahead now and the month the lines cross. Picks: today's value until their draft (May 1 of pick year), r1 uses
  the mid bucket. Not in the share image yet. Rebuild data: python3 backtest/x9_paths.py && python3 backtest/x9_ship.py 1.1.
- x10 (owner: do pick values account for strong/weak draft classes? NO, by design now): backtest/x10_class.py on e23 rows
  (classes 2016-23; run backtest/e23_run.sh first). Hits (top-24 RB/WR, top-12 QB/TE within 3 NFL seasons) among each
  class's top 12 by NFL pick: 5-8 per class, sd 1.05 vs 1.71 expected from luck alone; top 24: 7-15, sd 2.24 vs 2.43.
  Class-to-class differences are no bigger than chance; leave-one-class-out predictions correlate .25-.51 (n 8, not
  significant). Picks stay flat by class. Aside (untested): market pick prices in values.json (dd) fall ~19%/yr
  (2027 1st mid 6,165 -> 2028 4,991 -> 2029 4,235) vs the app's 7%/yr discount (pickVal).
- x11 (backtest/x11_picks.py, 17,554 real keeper/dynasty trades with picks 2019-26, bt/leagues.json.gz; pick entries
  are [season, round, original roster, previous owner, new owner]): implied 1st price (median players paid, app curve)
  next draft 3,490 1QB / 3,246 SF, one more year out 2,870 / 2,672 (-18%), two more 1,985 / 2,133 (-25..-31% more);
  Huber regression on all trades agrees (~-30% then -10..-14%). App: 3,772 / 3,508 / 3,262 (7%/yr) -> future picks
  overvalued ~25-30% one year out, ~55% two out. Who pays: contenders receive 1sts ~10-20% cheaper (regression 1QB
  2,427 vs 2,912 rebuilders / 3,354 middle; SF 2,769 vs 3,064 / 3,094), rebuilders do NOT pay more than middle teams
  (app: contender x.85 supported, rebuilder x1.15 not). Landing: a contender's pick traded 1 draft out landed in the
  late third 55% (avg slot .66), rebuilder's early third 40% (.50); 2 drafts out contender .61 / rebuilder .48 (n 71/29)
  -> strength persists into the second year (app adjusts slot only for the next draft).
- x12 (backtest/x12_picktest.py, owner "go test"): 7,217 dynasty trades with picks traced to the real rookie draft (the
  player actually picked), real value of each side at draft + 180 days. Which pick rule names the side that ended ahead?
  Held out 2023+ (n 4,536): app 7%/yr 65.2% right / log error .922; market-like 20%/yr 64.2% / .933; no discount 65.5% /
  .918; fit on 2019-22 picked .93. Second-year slot lean: no gain. Pick level x1.1-1.2: right 65.8-66.3%, error flat.
  -> KEEP pickVal as is. The market's ~20%/yr discount is an inefficiency: future picks are underpriced (managers,
  contenders most, sell them cheap but they hold their value) = a buy signal, not something to copy.
- v144 (owner "yes do that"): Trade Lab hub (dynasty only) "future picks on sale" card (`fp144`, `fp144Card`): other
  teams' 1sts/2nds 2+ drafts out (picksOf), contenders first then most trades (tr139); price table per pick (Typical ask =
  pickVal x (.8/.93)^years beyond next draft, Worth = pickVal); tap a pick chip -> calculator with that pick on the get
  side. DEFS.fp144 explains x11/x12.
- v145 (owner: Burden for nothing graded B for both, "Gets 3,703 · sends 3,703"): a player added before choosing the other
  team was stored from you to you; choosing the team later didn't re-point it. `calc145Fix` (runs before calcEval and
  vCalc) sends any asset whose destination is its own team or a team not in the trade to the other side.
- p146 (owner: Chuba Hubbard 27 RB ~ same value as Luther Burden in the keeper league): explained (keeper value = 50% keeper
  value + 50% this season; dynasty markets Burden ~5,200 avg vs Hubbard ~3,000 (ECR #31 vs #95), this season Hubbard RB8
  vs Burden WR15 so the halves pull them together). Fixed: (1) questionable + MINOR injury no longer trims long-term value
  x.9 in valueEngine (card already said long-term unchanged); (2) trade finder "▲ +-8 value" -> signed / "about even value".
- v147 (owner: "app is moving a little slow"): profiled (CDP, 10 Huddle redraws, 5 leagues): lostSeason() scanned every
  news story for every player on each filter (players x stories) = top cost before and after today's work. lostSeason
  and injClass now cached per player (key id|inj|offRep|news.rep) until NW.built / NW.items.length changes. Huddle
  redraw with 1,500 stories: 57 -> 6 ms; other pages equal or faster. Perf scripts: scratchpad qa/perf.js, perf3.js
  (old build served on :8766 from git show <commit>:index.html).
- v148 (owner: "bottom tabs take very long to register"): demo dock taps render in 11-14 ms, so: dock button lights up on
  pointerdown (before the page renders), tab fade .12 s from opacity .5 (was .22 s from 0), touch-action: manipulation on
  buttons, and m99Snap (live Huddle copy to localStorage, up to 180 KB, after EVERY Huddle redraw incl. 30 s refreshes)
  throttled to once a minute and only when the page changed.
- v149 (owner: "reopening feels bogged down for 20-30 s"): (1) sj caches /stats/nfl/regular/<season>[/<week>] in
  IndexedDB (key sj149:) for past seasons and weeks <= current-2 (connectSleeper re-downloaded every week's full stats
  each launch); (2) hxGet caches every call under a league that is not one of this season's leagues for good (key
  hx149:; v103 only cached this season's finished weeks, so past seasons' weeks >= the current week number and their
  league/users/rosters/drafts calls were re-fetched every launch); (3) the Huddle's history read (hxLoad for pvCard) waits
  until 15 s after launch and 4 s without a touch (was 2.5 s), then runs at idle; (4) background renders (no
  window.event) in live mode during the first 40 s are merged to one per 400 ms. Cache test: scratchpad qa/v149.js.
- v150 (owner: The Wire filters + read like news): chips All/Games/Trades/Waivers/Standings/Playoff race/Injuries/Who's hot
  (`W150G` tag -> group, S.wireF, only groups with stories); wireStory renders headline, lede, written paragraph from the
  details (`w150Sent` rewrites fragments: Core/Standings/Clinched/Eliminated/Lifetime/biggest miss/injury, trade player
  lines as sentences, repeated team names -> they/their, "You posts" -> "You post"), then "By the numbers" facts box.
  Playoff race (`w150Rewrite`): "clinched" only at 100%, near-locks / long shots / eliminated named in prose. Wire
  headlines keep their case (.wst h3 text-transform none; v140 had lowercased them). Huddle brief unchanged.
- v151 (owner: team-stat league insight, "doesn't have to be just the last 4 weeks"): Wire "Preview" story per game this week
  (chip "Previews", `w151Stories`): form window = current streak if 3+, else the most extreme of the last 3-6 games
  (`w151Form`, |win% - .5| x sqrt(games)), with points-per-game rank over the same weeks; stars = top-2 starters by
  rosPPG on bye/out, other starters out/bye named, questionable listed; projected totals + winProb (teamWeek, as the
  Matchup page), records/standings ranks. Interest order: top-2 clash, both top-4, close (<8 pts from 50%), hot vs cold,
  star missing, streak length. Uses L.matchups, else pairs 0-1/2-3/... (demo). Demo records come from an archived league
  (names don't match demo projections) - real leagues use their own.
  Owner follow-up: previews ignore players missing from set lineups (bye/out/questionable not mentioned; managers will
  swap them) and project each team's BEST available lineup (teamWeek with no Sleeper starters).
- p152 (owner: "NFL live game picks at 0??"): report.json games.live_log had n 1 (logging began 2026-11-12; that pick came
  from the betting line, whose favourite lost). Report rows / NFL-teams line from the live log show a percentage only
  from 16 graded games; before that "N graded so far · from 16 games". Owner also asked to beat betting lines: plan
  given (see reply), not built - wait for go.
- x13 (backtest/x13_line.py, owner "test 2"): closing line (de-vigged moneyline, spread logistic fallback) + adjustments
  (backup QB, short week, off bye, rest difference, west-coast team at 1 pm ET, wind >= 15 x line, division x line),
  fit 2006-22, test 2023-25 (815 games): line alone Brier .2103 / 68.5% right; with adjustments .2111 / 68.6% (gain
  -0.0008, 95% CI -0.0024..+0.0008). One at a time: none beat the line by more than +0.0002 (west-coast early);
  backup QB and wind made it worse (market already prices them). NOT shipped: the closing line stays the pick.
- x14 (backtest/x14_open.py, owner "test 1"; data: .github/workflows/open-lines.yml -> scripts/fetch_open_lines.py ->
  bt/nfl/lines_espn.jsonl.gz, ESPN public odds; opening lines exist only from 2023, pregame providers, ESPN BET first):
  721 games. Hashmark rating vs the OPENING line: Brier 2024-25 .2188 vs .2097 (closing .2069); blend weight fit on 2023
  = 0 (rating adds nothing). Line moved toward the rating 55-58% when they differed by 2+ (corr .10-.18, weak). Rating's
  side against the opening spread 2024-25: 46-48% covered at 2-5+ point gaps (break-even 52.4%). No edge; nothing shipped.
- x15 (backtest/x15_drift.py, value test A): shade today's dynasty value by the x9 expected 1-year drift (cells fit only
  on paths ending before each test November 2022/23). Error vs next-year value -12..-16% at shade .5, but rank order
  barely moves (rank corr -.013..+.011, SF 2022 worse; vs next 2 seasons' points +-.01). Marginal; NOT shipped (v138
  offseason line already surfaces the drift).
- x16 (backtest/x16_scoring.py, value test C): value in each league's own scoring (prior-season PPG in league scoring /
  PPR PPG) vs fmtMult, 1,542 two-team player-only dynasty trades 2021-24, outcome = points above replacement in the
  league's scoring to the end of next season. Held out 2023-24: side named right 56.5% -> 56.8%, Brier .2444 -> .2439;
  custom-scoring leagues 56.1% -> 56.1%. No real gain; fmtMult stays.
- x17 (backtest/x17_value.py, value tests B/D/E; e16 rows, fit 2021-22 dates, test 2023 production / 2023-24 market):
  B blend weights per position x age band: production MAE 1,174 -> 1,129 (SF) but rank corr .627 -> .586 (1QB .552 ->
  .497) and market fit worse (cells lean on the model, shrinking values) -> NOT shipped. D role signals (weeks 1-8 snap
  share, target share, WOPR) on top of a per-position refit: SF MAE 1,163 -> 1,156, rank .639 -> .638; 1QB rank .565 ->
  .573; market worse -> noise, NOT shipped (the per-position linear refit alone gave rank +.012, one test year, untested
  further). E: only FantasyPros ECR has history (values.json's 16 sources since 2026-11-07, committed daily, so they can
  be graded from late 2027); trusting the market less when experts disagree (ECR sd) gave nothing (k 1.5: rank down).
- Data test 1 (inactives; backtest/x18_inactive.py on the x8 population, 10,109 team-seasons 2022-25): swapping an inactive
  starter for the best bench player who played turns a loss into a win 0.112 times per team-season for late news
  (questionable or unlisted, decided ~90 min before kickoff; 1 in 9 team-seasons) and 0.071 for Out/Doubtful. The app
  re-reads Sleeper's player list (injury_status) only every 24 h (cachedPlayers 864e5). MSF_KEY is EMPTY in Actions
  (scripts/probe_msf.py, msf-probe.yml: "no MSF_KEY"). Sunday logger (scripts/log_inactives.py + inactives-log.yml, 4
  Sleeper player-list calls per Sunday) scheduled 2026-11-15 and -22 (owner "schedule the logger"); grade with
  backtest/x18_timing.py (written + checked on a synthetic 2025 wk 10 Sunday; X18_SNAPS env for test dirs) after Nov 23
  (reminder set for 2026-11-23 10:00 ET), then remove the schedule.
- Data test 2 (backtest/x19_adp.py): ADP from archived Sleeper drafts. Redraft 1QB (45-106 drafts/season): season-points
  rank corr 2024-25 ADP .403 vs FantasyPros Aug ECR .450 (per game .449 vs .524) -> no. Rookie drafts: 2-season points
  SF .625 vs .615, 1QB .596 vs .553 (n 116, drafts may run after the July ECR date); market 1 yr later FP slightly
  better (.769 vs .756). Not shipped.
- Data test 3 (backtest/x20_*, manual .github/workflows/devy-usage-test.yml, CFBD key): CFBD usage (share of team plays)
  + PPA per play + total PPA from the final college season (snapshots: that season), on top of shipped pwr. PASSES the
  e23 ship rule (better AUC and log loss on test and both snapshots): test .930 -> .936 / .099 -> .095; 1 season earlier
  .880 -> .895 / .1229 -> .1179; 2 earlier .772 -> .804 / .1484 -> .1422. Usage found 97% train / 93% test. Coefs
  (standardised) total PPA .56, PPA/play .29, usage .09, missing .22. Portal not testable (CFBD portal from 2021 only).
  v153 (owner "go"): `DVM124.pwu` (raw constants from x20_fit "DVM_pwu", Actions run 43502774236), `dv153Use`: this
  season's use/ppa once the player has 6+ games (total PPA scaled to 12 games), else last season (cfb.json use1/ppa1,
  new in build_cfb: CFBD cur-1 usage + PPA, 7-day cache), else the missing flag; drafted players keep the pick model.
  Held-out calibration improved at the top (35%+: said 45%, hit 43.5%, n 23; pwr said 42 hit 31); display cap 40%+ kept.
  Devy explanation text updated (AUC .94/.80, calibration). use1/ppa1 appear after the next data.yml build_cfb run.
- p154 (owner: Burden card "Case Keenum is OUT; the passing game should improve when he returns" while Caleb Williams
  starts): returnEffect's QB line (both definitions) only counts the team's starting QB: skipped when he is below #1 on
  Sleeper's depth chart or another QB on the team has more value.
- v155 (owner): roster depth-chart rows show this week's game under the projection ("vs BUF" / "@ CHI" / "BYE", `g155`
  from gameOf, as kdGame) instead of "this wk"; BYE is amber when the player is in a starting slot; falls back to
  "this wk" when the slate isn't current.
- v156 (owner: Trade finder led to the OLD calculator once a third team got in - adding another team's player after both
  sides are set pushes a side): 3-4 team trades use the v141 design (your grade + verdict, other teams' grades as chips,
  one card per team "<team> sends" with tap-to-change destination chips `.c156to` (data-cdest), + Add, remove team,
  lineup bars for all teams, what changes, + Team up to 4, Full breakdown = old view). Share image stays two-team.
- x21 (backtest/x21_three.py, owner: 3-way trade recommendations "if tested and proven"): the archive has 91 dynasty /
  28 redraft / 1 keeper 3-team trades vs ~24,000 2-team (0.5%); player-only with consensus ranks at the trade and 1 yr
  later: 2-team 2,319 (value at trade names the team ahead a year later 68.0%), 3-team only 2 -> cannot be tested or
  proven. NOT built: no 3-way recommendations. Calculator supports 3-4 teams (v156) for trades users build themselves.
- x22 (backtest/x22_valpath.py, owner: chart too pessimistic for young players? e.g. Mendoza + Hampton vs Burden): cells
  behind such players are small (rookie SF QB ranked 37-100: 11 players, Wilson/Pickett/Levis/Lance/Mac Jones...; WR/RB
  <=23 ranked 37-100: 17-18). Tested A shipped vs B (kernel on log rank, no tier cliff, each player once, shrunk) vs C
  (B + draft pick for 3rd-year-or-younger + last completed season PPG percentile); leave-one-start-season-out 2020-23 +
  strict (fit ending <2023, test 2023+). Shipped median bias for young players ~0 (-.04..+.2; strict 2yr -.24): the drops
  are what similar players really did. B/C order players a bit better at 2-3 yrs (young 3yr rank .60->.65 etc.) but
  are MORE pessimistic (bias -.1..-.6), C's 1-yr error worse, and real trades: no consistent gain (strict 2yr A 65.2% vs
  B 58.6 / C 60.4; 3yr 57.2 / 56.2 / 56.2; LOSO 2023 A best, 2022 B/C +1-2 pts). Today's values order young players
  3 yrs out about as well as any model (strict flat .540 vs A .343). NOT shipped; chart kept.
- v157 (owner "use range estimates"; edits inside .build/v143.js, re-spliced): Value over time shows 2- and 3-year
  points as the 8-in-10 range ("3,984–12,007", "middle 8,154", label "likely range"), the median line past 1 yr is faded
  with hollow dots, the crossing circle only within a year; headline names a crossing month only within 1 yr, otherwise
  "worth more now and likely through next year. After that the ranges overlap: too close to call." (or "by year 3 the
  ranges overlap"); footnote says 2-3 yrs are ranges, not forecasts.
- p158 (owner: "Waller and Kiner both projected 19 pts?"): the waiver "close call" note is about the DROP; now reads
  "close call: Mitchell still projects 19.8 pts over 4 weeks" (was "he still projects 19.8 pts").
- x23 (backtest/x23_contracts.py, owner "test 1"): contracts (cap share, years left, guaranteed share, rookie deal; OTC
  via nflverse, signed by that season) on top of the x17 per-position refit: production rank SF .639 -> .624, 1QB .565
  -> .572; market 1 yr later worse (SF 672 -> 739 MAE, rank .830 -> .809). Vets 28+ with <=1 yr left and <35% guaranteed
  did NOT lose more value than other vets (less, if anything). NOT shipped.
- x24 (backtest/x24_vacated.py, owner "test 2"): vacated targets/carries (team's Y share held by players not on its
  week-1 depth chart in Y+1; 2025 depth file = dated snapshots, last before week 1). Weeks 1-4 vs Sleeper, fit 2022-23,
  test 2024-25: RB 4.875 -> 4.875, WR 5.362 -> 5.341, TE 4.125 -> 3.922 - but a plain median shift does better (RB
  4.780, WR 5.156, TE 3.745: Sleeper's numbers are means, real points' median runs ~1.6 lower; Hashmark's median
  regression already does this). Value Aug 20 -> Nov: RB worse (error 581 -> 690), WR/TE flat. NOT shipped.
- v159 (owner: roster page "bland on load up", add a touch of Pylon orange): first glance box (this week) gets the
  soft orange corner glow (as .c141hero) and an orange number; To do "info" bullets in the accent with a soft ring; To do
  count pill `.tag.t159` orange. Light mode uses #BF4706 for the orange text (v133 contrast rule).
- v160 (owner approved after a preview): Roster tab section headings (h2 inside `.r160`, vRoster wrapper) get a small
  rounded orange tick before the text (4px x .9em, soft glow). v161 (owner: other pages too): every `#view h2` except
  name headings (.hnm) gets it, inline-block ::before (headings with pills/info buttons keep their layout); sheets and
  The Wire's h3 headlines don't.
- v162 (owner: Huddle "more" header squished): `#view h2.hdmore` margin 28px above / 14px below.
- v163 (owner: finder offered 2-for-1 for George Kittle, 33, while he has Bowers and Warren at TE; the +1.9 pts/wk was
  Kittle in FLEX): `dp163` drops finder / bigDeals / tradeOpts ideas whose most valuable incoming player wouldn't start
  at his own position after the trade (dedicated slots; + SUPER_FLEX for QB; + FLEX-type slots for RB/WR only), ranked by
  rosPPG among your remaining players there. A rule, not backtested.
- Startup measurement (owner: "startup still slow and laggy"; backtest/perf/mockgen.py builds a fake 5-league Sleeper
  from public data, backtest/perf/bootperf.js times a live launch with CPU 4x, service worker blocked, taps every 2 s).
  Before: one main-thread freeze right after leagues load, 17.1 s on reopen / 20.5 s first launch (taps dropped).
  p164: nrm() memoised (players x news headlines x 4 regex passes in release checks) + injClass's no-injury exit moved
  before its news scan. v164: drasticCause() cached per player until news/injury/team change. p165: selectLeague's
  transactions and the history load call bgRender. v165: before a live Huddle redraw, leagueSummary + leagueDigest are
  warmed for all leagues in one pass (withLeague rebuilt the selected league after EVERY other league: 2 rebuilds per
  league per redraw); computeAll calls during launch 10 -> 3, Huddle redraw 1.0 s -> 0.6 s (1x). After: first freeze
  7.4 s reopen / 4.4 s first launch (4x); later work (history load ~15 s in, live refresh) now shows as separate 1-6 s
  freezes. Remaining per-league cost: rebuildLive + buildHistory + computeAll (~0.3-0.4 s per league at 1x).
- v166 (owner, Huddle): matchups card heading "Week N" (was "This week"); each score line has "proj" or an orange LIVE
  tag under it once points are scored (`hd166p`/`hd166l`, d.live), text red + pulsing red dot while games are on (P.live); The Wire brief on the Huddle gets an h2 "The Wire"
  (orange tick) and 14px space above (was touching the matchups card). Greeting is already time-of-day (hdPhase: late
  night <5, morning <12, afternoon <18, evening; "Game on." while live). p166: roster To do week holes read
  "Week 13 (in 3 weeks): no TE starter".
- v167 + p167 (owner: The Wire, Last week and week awards invisible for ~30 s on the Huddle until history loaded): the
  last rendered copy of those cards (same user/season/week, LS `hm_hx167`) shows right under the matchups card until
  HX is ready; history read now starts 6 s after launch once 2 s pass without a touch (v149 had 15 s / 4 s). Fake-Sleeper
  test: cached cards visible from 2 s, history ready at ~8 s.

- v168 (owner: "make all the page headers orange"): page titles (`#view .pgtitle h1`, incl. the Huddle greeting) in the
  accent, light mode #BF4706; name headings (.hnm) keep the text colour.
- v169 (owner: GM > Moves was "boring", links only): top 5 moves are action cards (`g169Card`): sell/buy/pre-breakout show
  the best tradeOpts deal with its calculator grade (`g169Grade`: calcEval on a temporary S.calc) + Build trade / N more
  options; free-agent adds show +gain over 4 wks, drop and bid; lineup alerts with no bench fix name the best free agent
  for the slot (`g169FA`, distinct per alert). The rest fold under "N smaller moves".
- v170 + p170 (owner: Players tab "No players match" in every league): the player card's tabs (Overview/Trends/...) also
  use data-ptab and the global click handler copied them into S.ptab (position "tr"), emptying the list. p170: handler
  ignores .ptabs; allPlayers falls back to All for unknown positions. Filters reworked (`pl170List`): switch + search on
  one row, position chips, Show / Sort dropdowns (sorts: value, this week, rest of season, season points, per game,
  breakout, safest, youngest), count line, Clear filters, rows show team · age · ppg.
- v171 (owner: "do the same for any other boring pages"; audit of hubs/sub-pages in the demo): Trade Lab hub leads with
  "Best deals right now" (top 3 finder ideas, one per team, `d171Deal`: calculator grade via `g171Eval`, lineup and value
  change, Build trade; picks encoded "k:" and named "2028 1st"); Pre-breakout tile reads targetsAll (it said "None right
  now" while its page listed targets); Trade partners tile names a team with a working deal. Trade partners cards show
  the best deal with that team (teams with deals first) instead of an empty "Open in calculator". Scout hub adds "Rising
  this season" (devy risers, else top devy scores) and redraws when cfb.json arrives (loadCfb wrapper; bgRender skips
  non-live routes, so it calls render()). League rules hides sections with only a heading. Team/GM hubs, Gameday, News,
  Trends, Locker, Devy, NFL teams already carry content: unchanged.
- v172 (owner: Huddle awards box overlapped Last week, and showed one league on the all-leagues page): with 2+ leagues the
  Huddle awards card lists each league (`aw172All`): the award you won there (team first, "you" tag), else its top
  score; "All N awards" sheet = each league's full list with its own Share buttons (`data-awlg` -> S._awLg, which awLS
  now honours, set on pointerdown, cleared after 8 s). One league keeps the old card. Huddle cards get 14px between them.
  Tested on the fake 5-league Sleeper (scratchpad qa/mk172.py -> v172.js, MOCK_DIR).
- x25 (backtest/x25_handcuff.py, owner: do values account for handcuffs, e.g. Kaelon Black behind McCaffrey? The app has
  NO handcuff logic). RB1/RB2 by snaps before week 4/10, snaps 2016-25, PPR 2021-25, dynasty ranks Nov 2021-24.
  (1) Starter out: a clear backup (1.5x RB3's snaps) scores 11.8 vs 7.6 pts (12+ in 44% of games vs 22%); crowded
  backfield 7.1 vs 4.1. (2) Who misses time is NOT predictable: missed 3+ of the remaining games 27% at <=25, 29% 25-28,
  25% 28-30, 32% 30+ (n 28); missed 25%+ of the last 2 seasons 28% vs 24% under 10%; model AUC .57 held out 2022-25 (age
  alone .52), top third said 40% happened 25%; only "already missing games" carries signal. (3) Market: current RB2s beat
  rank-matched peers on later points (+.15 log, CI just above 0) but NOT more behind fragile or 28+ starters (n 8-10,
  -.01..-.11); dynasty value a year later: no group differs (CIs span 0). NOT shipped: no handcuff bump.
- v173 (owner: "Label with backup to X"): player card panel "Backup to <starter>" for RBs listed #2 on Sleeper's depth chart
  (`bk173`: starter = team RB with dc 1, best rosPPG; "Clear #2" when no #3 or 1.5x the #3's rosPPG, else "Shared #2"),
  x25 numbers (clear 11.8 vs 7.6 pts, 12+ 44%; crowded 7.1 vs 4.1; lead backs miss 3+ about 1 in 4, age/history barely
  matter; age sentence only when the starter is 28+), "<starter> is listed Out: X is next in line" when he is
  Out/Doubtful/IR. No value change. Demo players have no depth chart (tested on the fake Sleeper, qa/v173m.js).
- Audit 2026-11-14 (owner: "check for other discrepancies"; scratchpad qa/scan.js demo|mock scans every route for
  NaN/undefined/null/"+-"/"0 of 0", overflow, empty boxes; qa/cons.js + qa/mcons.js compare numbers across pages).
  v174: playoff odds differed by page (Team hub 56% vs Standings/Roster 60%): oddsFor's 1,500 random seasons were redrawn
  after league rebuilds; simLeague now runs on a seeded RNG (league id + week + rosters/records) -> identical everywhere
  (checked 5 mock leagues: Huddle/Team/Matchup/Roster/Standings agree on win% and playoff%). Buy/sell cards drop the old
  unvetted "Offer" line when the Trade options block shows (it said "Offer X" next to "No realistic trade").
  p174: League rules hides empty Lineup/Settings boxes; Wire waiver stories drop "Started since 0 of 0 weeks". p175:
  players already broken out (p.broke) no longer show breakout odds in the Waivers Stash pick, Trends breakout list, GM
  hub tile or War Room board ("Arrived"); "Value to you" within 3% says "Within 3% of market" (was "Same as market").
  p176: Locker "0 of 0 seasons in the playoffs" -> "First season in progress". p177: empty Free agent guide box hidden.
  Checked and consistent: value breakdown sums (60/20/20), card vs Players list values and weekly projections, waiver
  gains Moves vs Waivers, calculator grade vs Moves/Trade Lab cards. Demo-only quirks (not bugs): demo week 8 vs data
  week 10 in streamers; demo players have no depth chart; Lamar Jackson has no 2026 stats in the snapshot.
- p178 (owner: The Wire waiver stories repetitive): one Waivers roundup story per league (biggest claim = headline with
  started-since/projection/ppg; other paid claims as rows "team: player $bid (x median)"; Week or Weeks a-b); the doubled
  team tag ("Audric Estime NO (NO)") removed. v172 edit: the Huddle awards card no longer adds its own "you" pill (the
  existing .awr.mine "· you" label already shows). p179: Playoff race prose used 5-95% as "bubble" while the lead counted
  20-80% ("4 teams" then 10 named): now bubble 20-80%, "in good shape" 80-95%, "long shots" 5-20%; each matchup once.
- v175 (owner "go" on live mockups A + C): live NFL game page, route gameday-<AWAY>-<HOME> (Gameday cards open it once
  the game has started; pregame keeps gameSheet), and a "Lineups | Live feed" toggle on the matchup page (S.mxTab).
  Data: ESPN public scoreboard (lg175Parse keeps event id, records, situation) + per-game summary (drives/plays,
  winprobability), fetched only while those views are open, <= every 25 s per game, refreshed by an lv130Refresh wrapper.
  Page: game chips, symmetric score bar (pill / score / clock / score / pill, record under pill, possession ball by the
  record), down & distance + 4 down markers, broadcast-angle SVG field (away end zone left, home right; blue LOS, yellow
  1st-down or goal line, straight drive line with a dot per play, last-play label), red zone (glow, shaded 20->goal,
  & Goal, RED ZONE, "If X scores here": best-projected starter of yours/theirs on the offense, TD + yards in that
  league's scoring, win chance before -> after via lg175Wp = the v123 live formula), ESPN win-probability chart, play
  feed with per-play fantasy points (lg175Parse1 parses ESPN play text: rush/pass/rec/INT/sack/fumble lost/2-pt/FG/XP;
  lg175Pts uses L.scoring; orange you / grey bench / red opponent). Matchup Live feed: plays by either lineup's
  starters across all started games, points + change in win chance. ESPN unreachable from the cloud sessions: tested
  with an ESPN-shaped fixture built around demo starters (.build/v175_test.js, routes espn.com). Needs a real-game check;
  ESPN field names used: competitions[0].situation {down,distance,possession,possessionText,isRedZone}, drives.previous/
  current {team.id,offensivePlays,yards,timeElapsed.displayValue,start.text,plays[{text,type.text,statYardage,period.number,
  clock.displayValue,start/end{team.id,yardsToEndzone},wallclock}]}, winprobability[{homeWinPercentage}].
- v176 (owner: expandable player stats on the live game view): "Player stats" card above Plays from the same ESPN summary
  (boxscore.players[{team,statistics[{name passing|rushing|receiving|fumbles|kicking, labels, athletes[{athlete,stats}]}]}]):
  team switch (S.lg176T), rows = one-line summary + fantasy points from box-score totals (lg176Pts, the league where he's
  in your matchup, else S.L scoring), yours / opponent / your bench first; <details> expands every category as stat
  tiles + Player card button. Fixture box score added to .build/v175_test.js.
- v177 (owner "go"): Time Machine Draft (own name/look; genre like Sleeper's 17-0, not a copy), route tm (Scout tab +
  Scout hub tile with your best record). Data data/tm.json (scripts/build_tm.py; .github/workflows/build-tm.yml, yearly Feb 20 14:17 UTC (owner "schedule it") + manual:
  run after each season to add it): nflverse weekly stats 1999-2025 summed per player x team x season (traded players
  count for each team), QB/RB(+FB)/WR/TE with PPR > 0: 861 team-seasons, 14,495 player-seasons, 3,473 players; college +
  draft year (nflverse players), Sleeper id (DynastyProcess). 780 KB / 242 KB gz, loaded only on the tm route. No K/DST.
  Rules: 7 slots QB RB RB WR WR TE FLEX, random team-season rolls every game (never a dead roll), 3 re-rolls, a player
  once; score = PPR pts / max(games, 6) + chemistry per pair: same team-season +2 > former teammates +1 (shared any
  team-season) > same franchise +1, plus same college +2, same draft class +1; +1 per pick on your Sleeper rosters.
  Season: 17 computer lineups (random rolls, one of the top 2 available each round, no re-rolls), weekly scores +-13%;
  calibrated (.build/v177_test.js, 60 games of a simple chemistry-aware strategy): median 13-4, 17-0 about 5%. Result:
  record (+ typical record when luck moved it 3+ games), lineup, chemistry links, best lineup from the same 7 rolls (local
  search) + biggest miss, share image (1080x1350). Pick rows show college + draft year (owner) and +chem total; tiles
  show college. State LS hm_tm177 (game), hm_tm177h (history). Page wrapped in data-nolink (no auto player-team tags). Scrolls to top on open, pick and new game; roll scrolls the pick list into view (v105 keeps scrollY on same-route redraws, which had opened new games cut off). Record "11 – 6" spaced.
- p180 (owner: Scout hub quick view didn't show the top-ranked prospects): the Devy Lab tile mixed every class after the
  War Room's by devy score; it now shows the next class (ny+1) by projected NFL pick ("#1 in the 2028 class", rows
  Rd N), matching that class's Devy Lab tab. War Room tile = ny class by projected pick (unchanged).
- p181 (owner: War Room big board ▲▼ did nothing): prospect ids are "c:<cfb id>", and the handler split data-wmv
  "c:5189530:-1" on every colon (looked for player "c"); now splits on the last colon. Star/tier/off were unaffected.
- v178 + p178b (owner: projection bars on League › Matchups, tap to see rosters and scoring): the cards used each
  lineup's REST-OF-SEASON strength (lineup().pts) with their own win formula, so a final 145-123 game still read "proj
  117.4, 75% win". Now `lm178Cards` uses myMatchup pointed at any team (`MX178`/`mx178(L,a)`, patched into the base
  myMatchup so all live/WP wrappers apply): this week's projection, live points, live win chance, Live/Final tag; one
  bar per team (solid = points scored, faded = projected rest; scale = league max; favourite orange); your game first.
  Tap -> your game: matchup-<li>; others: read-only view route matchup-vs-<li>-<team> (`vLMx178`: both heads + win bar,
  lineups via mxCell + kdMatchRows, edge by position, both benches, roster buttons; no advice). Tested demo + fake Sleeper.
- Sleeper backfill 2018-20 (owner "try the backfill"; scripts/fetch_bt_old.py + manual .github/workflows/bt-backfill.yml,
  run 43795161679): bt/sleeper_proj_old.json.gz + bt/sleeper_stats_old.json.gz (SEPARATE files so the report and old
  backtests are unchanged; merge the dicts in new tests). Weeks 1-17 each season (no week 18 then); projected players per
  week 2018 ~360, 2019 ~460, 2020 ~490 (2021+ ~490); 99% have a stat line. Sleeper MAE (proj >= 5) 2018 5.62, 2019 5.63,
  2020 5.38 vs 2021 5.54, 2022-26 5.19-5.28: older numbers are no better than recent ones (no sign of after-the-fact
  revision). Fits can now run 2018-24 and hold out 2025-26.
- x26 (owner: cross-check head coaches / coordinators for scheme trends; "test and tell me results before you do anything"):
  bt/nfl/coaches.json (scripts/fetch_coaches.py + manual coaches.yml; Wikipedia infobox + staff lists, 2016-26, 309 of
  352 team-seasons with OC and DC); backtest/x26_profiles.py (participation man/zone + shell + pressure + rushers from
  2018 only, box, pbp_team PROE/pace/EPA, top RB carry and target share, FTN motion/PA 2022+) -> x26_fit.py.
  A: a new DC from elsewhere brings his coverage shell (single-high r .62 with his old team vs -.18 with the team's own
  last season, n 16) and pass-rusher count (.56 vs -.01); man rate weaker (.27 vs .06). Offense: new OCs do NOT carry
  pass rate over expected (.25 vs team .34), neutral pass rate, pace or target concentration; motion carries (.55-.63
  vs .30, n 15). Held-out 2023-25 checks on 10-19 changes each: mixed. Samples tiny.
  B: weeks 1-4 PPR residual vs Sleeper (2018-26 incl. backfill), fit 2018-23, test 2024-26: all features 5.015 ->
  5.046 (worse; WR CI +.019..+.093); defense-only shell/rushers/man, heavy shrink: 5.015 -> 5.021 (CIs span 0, mixed
  by year). NOT shipped: coaching schemes are real and follow coordinators, but Sleeper's projection already prices
  what matters for fantasy points. Possible context-only use (untested for value): "new DC runs X-high shells".
- v179 (owner: every starter final, matchup said "Proj 191.1" for 178.2 live and "8 of 8 starters finished · 154.2 pts"):
  (1) the league scoring adjustment (lgCal x share of starters left) only treated a game as done via the schedule
  file's final flag, so it stayed at full size after ESPN said final (fake-Sleeper repro: proj 135 vs 92 live, cal
  +13.1); now gameState "post" counts too -> 0 when all games end; (2) livePtsMap (max of a player's points across ALL
  your leagues) fed live projections; the league being viewed (S.L, set by withLeague) now uses its own matchup points;
  (3) "N of M starters finished" now includes K and D/ST with their points (24 pts were missing). Test qa/v179.js
  (PORT=8766 serves the previous build from scratchpad/old).
- p182 (owner: Wire said "sends WR Kyle Williams ... for nothing" and "wins the deal by 100%" for a Williams-for-$11-FAAB
  trade): history trades carry FAAB in t.fb ([{from,to,amt}]) and live L.tx in waiver_budget; the Wire trade story now
  lists "$N FAAB" with picks (lead, gets rows, a detail line) and treats FAAB like picks (no market-value verdict);
  League > Transactions trade rows list picks and FAAB per receiving team. Test qa/p182.js with MOCK_DIR=scratchpad/mockfb.
- v180 (owner: look at past/future weekly lineups on the roster page, like Sleeper): Roster tab "Lineup" card above the
  depth chart with a week switcher (data-rw180 -1/+1, S.rw180 {L,w}, weeks 1-18). Past weeks: Sleeper matchups/<w>
  (starters by L.allSlots, players_points, bench in <details>, final score + W/L vs that week's opponent by matchup_id).
  This week: myMatchup (live points or wkProj/kdPts + "proj") + Open matchup. Future weeks: Sleeper projections/<season>/<w>
  scored in L.scoring (fallback rosPPG when Sleeper has < 50 projections for that week), best lineup from the current
  roster (startIds, greedy by slot restrictiveness, byes from NFLS/SCHALL = 0, IR = 0), opponent's best lineup the same
  way, winProb. Fetched on demand into RW180 (memory only). Test qa/v180.js (fake Sleeper has no future projections).

- v181 (audit fixes, owner "go" 2026-12-05; audit doc "Hashmark launch audit"): sign-in never hides the form when Sleeper's
  /state fails (message + `retry181` background retries, `probe181` on submit); `sj` has a 15 s timeout and 2 retries with
  backoff on network/429/5xx (Retry-After honoured). Unknown routes -> "Page not found" card (`nf181Known`, `KN181`/`KP181`
  route lists, vHome sentinel S._nf181) and old names redirect (`AL181`: standings, matchups, huddle, transactions,
  calc, finder, locker, warroom, timemachine, reportcard, teams). New routes MUST be added to KN181/KP181.
  News: For you = your players, or important news about their NFL teams (college sources only when they name your player,
  also in teamFeed); "Breaking" pill only injury/trade/release/suspension from the last 2 h (`pin181`); summaries that
  repeat the headline hidden (`dup181`); "Your player: X" line. build_news.py drops content farms (BLOCK_SRC), CJK
  reposts and other sports (NOT_FOOTBALL unless an NFL team is named). Players list: info("mv") after "sorted by value".
  Trends usage cards: "Usage through Week N" (`adv181Wk`, amber when nflverse is behind). Tap areas: 44px ::after hit
  areas on chips/segments/info buttons/stars/tier/link buttons; table rows get 12px cell padding (no overlays in
  tables: they would steal taps from neighbouring rows). Icon buttons get aria-labels (`a11y181`), <noscript> message.
  Removed dead first copies of heroCard/homeBoxes, the On3 staging URL, msf-probe.yml and the November inactives-log
  schedule. Demo Transactions explains what appears there. Test scripts: scratchpad au/crawl.js, t181.js, xss.js, tiny.js.

- Phase 1 hosting (2026-12-05): Cloudflare account (owner), secrets CLOUDFLARE_API_TOKEN (template "Edit Cloudflare Workers":
  Workers/KV/R2/Pages edit, zones: Workers Routes edit; NO DNS edit) + CLOUDFLARE_ACCOUNT_ID. Domain hashmarkff.com (Cloudflare
  Registrar). cf-deploy.yml publishes ONLY public files (index.html, sw.js, manifest, icons, data/*.json minus cfbd_cache,
  bt/calib.json, bt/hv.json.gz, bt/sleeper_proj.json.gz, bt/idp/ecr.json; _headers) to Pages project "hashmark"
  (hashmark-em1.pages.dev; custom domains hashmarkff.com + www via scripts/cf/domain.sh) on app pushes and after
  refresh-data / refresh-news / nflverse-pull, then smoke-tests (private paths must not be served). If the app fetches a
  NEW file, add it to the dist list in cf-deploy.yml. edge/ = Worker "hashmark-edge" (edge-deploy.yml): cron every
  minute copies Sleeper state, players/nfl (6 h), trending (10 min), stats this week (1 min in game windows, else 30 min),
  last week, season, projections this week +3 (15 min), older weeks once, ESPN scoreboard (+ ?week=) into R2 bucket
  hashmark-data; serves them at https://data.hashmarkff.com/<sleeper|espn>/... with CORS + x-fetched; _status.json = last
  run. v182 (app): window.fetch wrapper maps those Sleeper/ESPN URLs to the edge, falls back to the original URL on
  error/404/timeout (8 s, players 30 s) or stale copies (players 48 h, stats 6 h, ESPN 10 min, others 3 h). ED182
  counts hit/miss. Per-league Sleeper calls stay direct.
- Instagram poster (2026-12-05, owner): approval-first, no auto comments/DMs. ig-draft.yml (Sun 13:23 / Tue 16:23 / Thu
  16:23 UTC + manual kind) runs scripts/ig/make.js (picks = this week's NFL win chances from teams.json; scorecard =
  projections vs Sleeper by week from report.json; power = top 12 from teams.json; feature = marketing/instagram 01-06;
  Thu alternates power/feature; no data -> feature), uploads PNGs to R2 hashmark-data/ig/<id>/ (cdn, public: the Graph
  API fetches image_url) and opens an issue (label ig-draft, assigned to the owner) with the images and the caption in a
  CAPTION block. Owner comments /post -> ig-publish.yml (owner only) publishes via graph.instagram.com v23.0 (media ->
  status FINISHED -> media_publish; carousels for 2+ images), closes with the permalink, label ig-posted; /skip closes.
  Secrets IG_TOKEN (long-lived, 60 days) + IG_USER_ID (optional: falls back to /me). ig-refresh.yml (Mon) refreshes the
  token into the PRIVATE R2 bucket hashmark-private/ig/token.json; scripts/ig/token.sh uses that copy if it still works,
  else the secret. Manual ig-refresh run = token check (prints the account).
  New Meta apps only get "API setup with Unified login" (no Instagram-only setup): step 2 gives a Facebook-type token
  (starts EA..., 262 chars; NOT readable on graph.instagram.com) -> publish.js uses graph.facebook.com and needs
  IG_USER_ID; no ig_refresh for it (expiry unknown: debug_token needs an app token). App "Hashmark Poster", business
  portfolio "Hashmark", @hashmark_ff accepted as Instagram tester. Checked 2026-12-05: token works for @hashmark_ff.
  2026-12-05 posted: Week 13 picks + launch set 06->01 (ig-launch.yml, one-time). Profile picture: scripts/brand/avatar.js
  -> marketing/instagram/profile/avatar.png (profile/bio set by hand: the API can't edit profiles).
  AUTOPILOT (owner: "automate them, double check data"): ig-auto.yml replaces ig-draft.yml. Sun 14:47 UTC picks, Tue 16:47
  scorecard, Wed 16:47 buysell, Thu 16:47 power, hourly 12-03 UTC news. scripts/ig/auto.sh: make.js -> addChecks (data
  age, counts, ranges, recounts e.g. weeks won and fp-xfp=fpoe, dedupe key vs state, NaN scan, caption length, layout
  overflow) -> CDN image check -> all OK and vars.IG_AUTO != 0 => publish + closed "Posted:" log issue; else approval
  issue (news that fails is skipped quietly). State: private R2 hashmark-private/ig/state.json {posted:{key},day:{date:
  {posts,news}}}; ig-publish also records keys. Buy/sell: RB/WR/TE, g>=5, played in last 2 weeks, not Out/IR; buy fpoe
  <= -2 & xfp >= 12; sell fpoe >= 2.5 & fp >= 12 & TDs >= xTD+2 & dynasty value outside top 36 (stars run hot every
  year). News: titles with season-ending/IR/trade/release/suspension phrasing, no hedges, player name before the phrase,
  unique Sleeper match, dynasty value >= 3500, 2+ outlets in 12 h, Sleeper agrees (injury status set / team changed for
  trades), max 2 a day. Test without posting: dispatch ig-auto with test=1.
  2026-12-05 (owner: scheduled posts focus on Hashmark projections, edges, breakouts, exploitable matchups; all promo up
  today): posted feature drafts 08-15 (marketing/instagram/drafts, brand-features.yml: shots2.js + ig2.js; Time Machine
  retaken until 13+ wins; ig-launch.yml now takes a folder input). New schedule (ET): Sun 9:47 proj (Hashmark vs Sleeper,
  gaps beyond each position's median hm-sl offset, both raw and centred >= 1 pt; one list if a side is thin), Tue
  scorecard, Wed breakout (v121 odds, report signals calls30_hit/base_rate), Thu matchups (defenses allowing most per
  position this week), Fri buysell, Sat edges (app exploits() top 7). picks/power = manual kinds only. proj/edges/
  breakout/matchups read numbers from the LIVE app: scripts/ig/appdata.js opens the demo on hashmarkff.com and evaluates
  hmProj/exploits/PL.brk/matchup (demo league is half-PPR: rec .5, labelled in the post). ig-auto concurrency keeps only
  one pending run: dispatch tests one at a time.
  Buy low / sell high paused 2026-12-05 (trade deadlines passed; manual kind buysell). Pinned promo carousel:
  scripts/brand/promo.js -> marketing/instagram/promo (6 slides + caption.txt), posted via ig-carousel.yml (any folder as
  one carousel). STORIES (owner "go" 2026-12-05): ig-story.yml, 2 a day ET: 12:30 pm (Sun 10:15) + 7:30 pm (cron 00:30
  UTC = previous ET day; story.js decides day/slot in America/New_York). scripts/ig/story.js types: teaser (today's feed
  image from state posted[*].img, auto.sh now records img), spot (rotates marketing/instagram 01-06 + drafts 08-15 +
  promo 01, pointer state.spot), night (sched.json games today with time >= 19:00, app exploits() for those teams;
  appdata edgesAll), waivers (cdn sleeper trending/add + rosPPG; appdata trend), tot (same position, Sleeper within .8,
  Hashmark gap >= 1.5), stat (rotates weekly through report.json numbers). am: teaser (Mon/Fri spot); pm: Mon/Thu/Sun
  night, Tue waivers, Wed/Sat tot, Fri stat; no data -> spot. Published with media_type STORIES (no caption, no stickers:
  API can't add links/polls). Stories skip the closed log issue; state.day[ET date].stories cap 2. State writes re-read
  R2 first (feed/story/news runs can overlap). Test: dispatch ig-story with test=1 (default for manual runs); the log
  prints "STORYB64 <jpeg>" previews.
  2026-12-05: the first scheduled story (00:30 UTC) never ran (GitHub skipped it; workflow added minutes before). Now every
  feed/story slot has backup crons +25 and +50 min; auto.sh exits quietly when the slot key is already in state; ig-auto
  passes kind "auto" (auto.sh maps the UTC weekday). If drops keep happening: trigger from the edge Worker cron instead
  (needs a GitHub token with actions:write as a Worker secret).
  STREAMERS (owner "go" 2026-12-05): data/rostered.json from scripts/build_rostered.py (rostered.yml Tue 16:13 + Sat 12:13
  UTC): BFS from SEED_USER over leaguemates' 2026 leagues, ~500 redraft leagues (type 0, 8-14 teams, not best ball, in
  season), share with the player on a roster; totals only (first run: 500 leagues, 241x10 / 234x12, 1,404 calls).
  Cutoffs: QB/RB/WR/TE <= 39% (cut .40 - .01), K/DST <= 49%; floors (Hashmark half-PPR median) QB 12, RB/WR 4.5, TE 4,
  K 6, DST 5 (Sleeper proj). Score = proj x (.6 + .4 x avg next-3 factor), as the app's Streamers card (tmStreamers);
  QB-TE from the live app (appdata.js stream), K/DST from cdn Sleeper projections + players + teams.json (demo league
  has no K/DST). Feed: kind streamers, Wed 00:00 UTC (Tue 7 pm ET) + backups + Wed 13:30 last try; carousel cover + a
  slide per position with 2+ players (thinner positions named in the caption). Picks + eligible pool saved to
  state.streamers[key]. Stories: Tue pm teaser (streamers post), Sat am kdst, Tue am graded (latest finished week:
  pick half-PPR pts from cdn sleeper stats vs the mean of the rest of that position's eligible pool; "N of M beat the
  average player you could have streamed"). Week 13 test: QB Rattler 23% 14.3 / Penix 36% / DeVito 21%; RB/WR thin
  (Wilson 5.97, Kupp 4.74); TE Otton, Engram; K Bates/McLaughlin/Stevens; DST GB/PHI/WAS. Not shown in the app yet.
  SUNDAYS (owner 2026-12-06: busiest day): ig-sunday.yml + scripts/ig/sunday.js (own concurrency group; every slot has
  EST and EDT crons, `node scripts/ig/sunday.js gate <kind>` decides by ET time). Sat 10-11:45 pm `baseline` (no post);
  8:30-9:15 am `early` only when a Sunday game kicks off before noon, that game's teams only; 12:00-12:45 pm `sunday`
  "Final word before kickoff" (inactives for 1 pm games, movers since Saturday, best edges, ceilings, game environment);
  3:40/3:55 and 7:40/7:55 pm `snap` (no post); every 15 min from 3 pm `recap` once a slate (early/1 pm/4 pm/night) is
  final on ESPN and 3.5 h past its last kickoff: Hashmark vs Sleeper avg miss, players closer, inside likely range,
  2+ point disagreements, beat/missed (half-PPR, Sleeper live stats, players Sleeper projected 5+).
  Inactives: Sleeper flips statuses between 11:30 and ~12:50 ET (Nov logs: ~20 None->Out, ~10 Q->None by 12:49). The noon
  post WAITS (returns nothing) until 60%+ of the 1 pm teams' questionable players changed status vs the Saturday baseline
  (or 2+ new outs when none were Q); the 12:38+ run posts without the inactives slide and says so. Sunday kinds run
  appdata with IG_FRESH=1: the app gets a player list fetched from Sleeper that minute (page.route on /players/nfl;
  the shared cdn copy is up to 6 h old) and D.status / D.projAll (all projected QB-TE, out=1 for outs) are saved.
  Snapshots: private R2 hashmark-private/ig/snaps.json {"<season>-<wk>":{base|early|s1|s4|sn:{t,proj,status}}}, last 2
  weeks kept. Floors slide dropped: E30 ranges depend only on projection + position, so floors = projection order.
  Approval issues are not duplicated (same open title). Test: dispatch ig-sunday with now=<ISO>, force=1, forceinact=1
  (test=1 default); snapwrite=1 stores the snapshot in a test. Recap tested on synthetic data only so far.
  Owner 2026-12-06: 12:25 pm ET is the LATEST feed post for 1 pm games (noon tries 11:47/11:57/12:07/12:15, the 12:12+ try
  posts without inactives; build() refuses after 12:25, early after 9:25). After that, story-late (12:28/12:38/12:48,
  story.js late()): roster-worthy (rostered 50%+ in rostered.json or Saturday proj 8+) 1 pm players newly Out or
  questionable-now-active that the noon post didn't name (state.announced[date]); exempt from the 2-stories cap.
- x27 (backtest/x27_narratives.py -> x27_results.json, owner "test 6-8"): real PPR minus Sleeper projection, 28,174
  player-weeks 2018-26 (proj >= 5, played), position x season adjusted, CIs by resampling games; X27_Y=2018-2022 etc. for
  halves. Revenge games (n 438): -0.23 (CI -.88..+.38), none by position except QB -1.9 (n 102; same sign both halves,
  small; the OPPOSITE of the story). History vs opponent: corr +.008 (2+ games), +.010 (4+); "owns" (past PPG 30%+ above
  his avg) +0.42 pooled, neither half significant; road stadium history weak (+.07 slope, 2nd half 0). Off a bye -0.55
  (1st half -.82 real, 2nd -.22 ns): no bye boost. Short week (<= 5 days) +0.56 (+.42 / +.71, 2nd half real): players
  beat projections. West Coast at 1 pm ET, division, Monday night last week, rest advantage: nothing. Weather: wind 15+
  real both halves (QB -1.4 / -2.5, WR/TE -.9 / -1.0, RB ~0); 25F or colder -0.69 pooled (same sign both halves, ns each).
  Hashmark already trims wind x.94. Nothing shipped; content use: weather warnings + "we tested it" myth checks.
- Instagram 2026-12-06 (owner "playoff schedules, reels and research series"): (1) kind `playoffs` Mon 12:47 pm ET (ig-auto
  17:47 UTC + backups, auto map day 1) while the current week <= last fplay week: per position top 5 / toughest 3
  fantasy starters (app rosPPG >= QB 14 / RB 9 / WR 9 / TE 7, half-PPR; appdata `ros`) by teams.json env factor averaged
  over the remaining fplay weeks, opponents listed. (2) Reels: make.js saves each slide's HTML (N.html); after a carousel
  posts automatically, scripts/ig/reel.js renders 1080x1920 frames (slide at .78 scale in the safe area, parts slide in,
  bars fill, numbers count up, end card) -> ffmpeg H.264 + silent AAC -> R2 ig/<id>/reel.mp4 -> publish.js reel
  (media_type REELS, share_to_feed false: Reels tab only). Never blocks the post; IG_REELS=0 turns it off. Posts approved
  by hand (/post) get no reel. Test runs build the reel and print REELB64 frames.
  Owner 2026-12-06 (first reel too small and too fast): slides with a .box are laid out natively at 1080x1920 (REELCSS in
  reel.js: no wordmark bar, headline 86px, rows 38/44px, box x 110..920 and y <= 1560, shrunk to fit; footnote under the
  box or hidden; "Swipe" text removed; phones crop ~100px per side and the like/comment buttons cover the lower right);
  other slides keep the old .8 scaled view. Timing: cover max(5, 3+.5/row) s, others 3 + .75 s/row (6-12 s), rows
  stagger .22 s, progress bar at the top, end card 2.5 s. (3) kind `research` Fri 12:47 pm ET
  (auto map day 5): scripts/ig/research.js topics in order, each once (key research-<id>): wind, revenge, restweek, history, latescratch, handcuffs, futurepicks, draftclass,
  coordinators, contracts, tradehabits. 4 slides: hook + big number, bars, what it means, how we tested.
  Owner 2026-12-06: injury designations moved OUT of research into a weekly kind `injuries` (make.js injuries()): Fri 8:47
  pm ET + backups (ig-auto 01:47/02:12/02:37 UTC Sat), last try Sat 9:17 am ET. Sunday games only. Game status = Sleeper
  fetched that minute (IG_FRESH; appdata status[5] practice_participation, [6] body part); final practice = official
  report (nflverse injuries_<season>.csv fetched at run time) once it covers >= 80% of Sunday teams (else waits; the
  Saturday try falls back to Sleeper's practice field). Fantasy-relevant = rostered 30%+ or Sleeper proj 6+; players where
  Sleeper and the report disagree are left out. Play odds (injury reports x snaps 2021-26, counted 2026-12-06): Q full
  69.7% (478), limited 64.0% (1,493), no practice 43.3% (381), any 61.9% (2,391); Doubtful 1/286; Out 2/1,865. Next up
  (Sleeper depth chart) only for QB/RB/TE. Research order now starts with wind.
  CLOCK (2026-12-06: GitHub's scheduler ran most cron jobs hours late or not at all; the Sunday 9:47 proj post never ran,
  the am story posted at 2:53 am): ig-auto / ig-story / ig-sunday have NO cron now. ig-clock.yml runs scripts/ig/clock.py
  (~5h45m job, wakes each minute, workflow_dispatch's every slot at its ET time from the slot table in clock.py, then
  dispatches the next clock run; its own "11,41 * * * *" cron only restarts a broken chain, concurrency keeps one clock).
  Change posting times in clock.py. CLOCK_LIST=1 python3 scripts/ig/clock.py prints the table (239 slots).
  LINEUPS (owner "go" 2026-12-06; scripts/ig/lineup.js): QB RB RB WR WR TE FLEX K D/ST, half-PPR. Thu 5:00 pm ET kind
  `lineup` (IG_FRESH + IG_KD: appdata D.kd = every K/DEF with a Sleeper projection): Hashmark best lineup (hm) + waiver-wire
  lineup (rostered <= 39%, K/DST <= 49%); also stores (not posted) Sleeper's best lineups by Sleeper's projection (sl).
  Injury rule: Out/IR/Doubtful/Sus/PUP never; Questionable after no practice left out (43%); Q after limited/full allowed,
  flagged with 64/70% (unknown 62%). Sat 10:30 am story `story-lineup` (story.js lucheck): re-applies the rule after the
  final report, swaps in the best eligible player per slot (same cutoffs), same for Sleeper's lineups; swaps saved in
  state.lineups[key].swaps. Tue 9:30 am kind `lgrade`: real best lineup from Sleeper weekly stats (pts_half_ppr, K and DEF
  included), our lineups' real points with swaps applied, hits (finish top 5 QB/TE/K/DST, top 10 RB/WR), head to head vs
  Sleeper's lineup, running record state.lrecord. Test lgrade with ig-auto inputs lgweek=<past week> (stand-in lineup from
  bt/sleeper_proj.json.gz; waiver = best there because pct is fixed).
- x28 (backtest/x28_boom.py -> x28_results.json, owner "go"): boom = half-PPR >= QB 25 / RB 20 / WR 20 / TE 15; 24,995
  player-weeks 2018-26 (Sleeper proj >= 5, played). Projection-only logistic vs + usage from the previous 8 games (air yards,
  aDOT, deep/RZ/EZ targets, RZ/GL carries, target share, TD share of points, volatility, best game) + over/under, spread.
  Fit 2018-23, test 2024-26: QB AUC .666 -> .698 (gain CI +.004..+.056), log loss .412 -> .397, better in every single
  season 2023 (fit to 2022), 2024, 2025, 2026; same-projection QBs differ 2x (proj 18.4-20.4: 11.6% vs 26.4% boom);
  drivers: game total / implied total, QB carries + RZ carries, best game vs average. RB .774 -> .773, WR .734 -> .735,
  TE .692 -> .694: no gain (projection already holds their boom odds). Nothing shipped yet (waiting for owner).

- PROOF posts (owner 2026-12-06 "numbers don't lie"; scripts/ig/proof.js): Tue 11:47 `receipts` replaces scorecard (auto map
  day 2): bt/proj_log frozen-at-kickoff projections graded vs Sleeper stat lines (repo bt/sleeper_stats, else cdn), PPR:
  week + season avg miss vs Sleeper, share of players closer, E30 80% range inside/below/above by position (report.json
  ranges.model + QB x1.03), every 2+ pt disagreement with Sleeper (season so far 77-69, ~53%: weak edge, posted as is).
  Tue pm story `misses` (5 biggest misses of the graded week, why from the full cdn stat line: snaps vs last 3 weeks, TDs,
  yards). Mon 17:47 `reportcard`, first Monday of the month only (projections, frozen log, win-odds calibration chart,
  positions with honest ties (QB), playoff-odds bins, trade grades, waivers, breakouts). Streamer graded story adds the
  season tally. Scorecard stays as a manual kind.
- x29 (backtest/x29_ecr.py -> x29_results.json): weekly order vs FantasyPros weekly PPR ECR (Friday snapshots, top QB 24 /
  RB 48 / WR 60 / TE 24), Spearman per position-week: 2026 (held out) Hashmark .416, experts .414, Sleeper .406 (won 24 of
  44 position-weeks, gap CI -.018..+.021); 2025 (in fit) .349 vs .359. RB ahead both years, WR/TE behind. A tie with the
  experts: no "we beat the experts" post.

- x30 (backtest/x30_division.py -> x30_results.json, owner: division-game trends): TEAM points vs closing implied total
  2016-25 (schedules start 2016) and PLAYER PPR minus Sleeper 2018-26. Players: nothing (division -0.07, second meeting
  +0.03, rematch after a loss/win ~0, first-meeting residual -> rematch corr +.010 vs +.016 for his last other game; WR on
  7+ division underdogs +0.45 CI crosses 0; TE dogs flip sign by half). Teams: the one steady pattern is FIRST division
  meetings scoring 1.4 pts under the closing total vs same-week non-division games (CI -2.57..-0.33, both halves -1.5/-1.4;
  over rate 45.7% vs 53.2% in rematches) - worth ~0.15 fantasy pts per player, not a projection change. "Won the first
  meeting by 14+ -> +1.46 in the rematch" is one of ~15 cuts, halves cross 0: noise. Nothing shipped; research-post material.
- Reel covers (owner 2026-12-06: reels showed black on the Reels tab): reel.js also renders <dir>/cover.jpg (logo, label
  from the post key via KL, post title, slide 1 headline; text kept in the middle 3:4 for the grid); auto.sh uploads it to
  R2 ig/<id>/cover.jpg and publish.js reel passes it as cover_url (4th arg). Reels already posted keep their old cover
  (the API can't edit a published reel; change it in the app).

- NFL picks + results (owner 2026-12-06 "both"): kind `picks` now scheduled Thu 3:00 pm ET (clock, retry 3:25) and saves the
  posted numbers (post.json nflpicks -> state.nflpicks[key], last 20). Kind `nflresults` Tue 3:00 pm ET (retry 3:25): latest
  posted week with every game final in teams.json; record, season record, grade = Brier skill vs coin flip (1 - B/.25:
  A .30+, B .18+, C .06+, D -.06+, F), upsets (65%+ favourite lost), all games as a 2-column grid, calibration slide
  only from 48 graded games. Caption says the numbers follow the closing line when posted (x13/x14). First results post:
  the Tuesday after the first scheduled picks post (no posted picks for earlier weeks). Test: IG_STATE=<file with
  nflpicks> IG_TEST=1 node scripts/ig/make.js nflresults <dir>.
- Drift alert: scripts/drift_check.py (last 3 replayed or frozen weeks all lost to Sleeper, season gap gone, ranges outside
  75-85% / a position under 70%, win-odds bin off 4+ pts at n 500+, NFL picks Brier > .235 at 48+ games) -> drift.yml
  opens/comments one "Drift alert" issue; dispatched by ig-clock Tue + Fri 8:05 am ET.
- Offseason refit check: scripts/refit/refit_check.py [Y] -> /tmp/refit.md; refit.yml Feb 20/21/23 15:17 UTC (skips if
  "Offseason refit check: Y season" exists) + manual. Projections: A fit 2021..Y-2, B 2021..Y-1, C last 3 seasons, all
  graded on Y, + shipped (flagged when SHIP_FIT_END >= Y) + candidate PJC fitted through Y; ranges/win odds/NFL picks from
  report/teams; manual list for the archive-heavy engines. Ships nothing. First look (Y 2025): one more season of data
  B vs A +0.006 (CI -.006..+.018, 8 of 18 weeks), recent-only C worse +0.022: the projection formula is near its ceiling;
  gains must come from new inputs, not more seasons.

- v192 (owner: trade targets shown after his leagues' deadlines): `td192(L)` = closed when settings.disable_trades == 1 or
  S.week > settings.trade_deadline (0/99 = none; Sleeper closes trading when the deadline week's last game ends; dynasty/
  keeper reopen at renewal). Closed league: tradeSignals returns no sells/buys/pre (Huddle/GM moves, SELL pills go with
  it), finder/rdFinder/bigDeals/tradeOpts/targetsAll/tradeTargets/fp144 return [], rosTodo drops Sell high/Buy/Trade to-dos
  and "Sell before the offseason" -> "Sell when trading reopens", gapRows pills Sell high/Buy low -> Running hot/Due to
  rise, vTrade/vTradeSub lead with `td192Note()` (calculator still works); GM hub Trade Lab tile says "Trade deadlines
  have passed in your leagues." when all are closed. Tested on the built-in demo with trade_deadline forced (qa t192.js).

- v193 (owner "go ahead with the trade window logic"): L.lst193/prev193/ssn193 (league status, previous_league_id, season)
  kept from the league object. td192 wrapper: league status "complete" = closed (Sleeper's week counter resets in the
  offseason); renewal found (`rn193Check`, 4 s after connectSleeper: /user/<id>/leagues/nfl/<league_create_season, else
  season+1 once a league is complete>, matched by previous_league_id, sessionStorage hm_rn193 6 h) -> dynasty/keeper open
  again (rosters carry over; note "Trading is open again ... renewed for 2027"), redraft stays closed with a note (new
  rosters; app moves to 2027 leagues when Sleeper's league_season flips). Field names from Sleeper's API docs, not yet
  seen on a real renewal. Test qa t193.js (stubbed sj).

- Wednesday spotlight (owner picked mockups R1 + D1; scripts/ig/spotlight.js, kind `spotlight`, Wed 5:47 pm ET + 6:12 retry
  in clock.py): cover + up to 2 redraft stashes (rostered <= 50% in rostered.json, ROS rank inside QB20/RB36/WR40/TE14,
  one per position, comparator = more-rostered (75%+) same-position player projecting 0.5+ less, fantasy-playoff
  opponents + env factor) + dynasty ladders (market = mean of dd/fc_sf/ra_sf/dp_sf, position rank, 2 above/2 below,
  FantasyCalc 30-day change; one buy window age <= 26 falling 12%+, one riser 12%+, value 2,000-7,000; pick equivalent on
  the DD scale since only DD prices picks; app breakout odds via appdata out.brkAll when 10%+). Test run week 13: 1 stash
  (Mayfield QB17, 43%), Kyren Williams -32% (about a late 2027 1st), Blake Corum +56%. Late-season weeks may have 0-1 stashes.

- Devy spotlight (owner "yes" 2026-12-06; scripts/ig/devy.js, kind `devy`, Sat 3:47 pm ET + 4:12 retry): appdata IG_DEVY=1 loads
  cfb.json in the live app and exports every undrafted QB-TE prospect with dvOdds/dvOddsTxt (40%+ cap), score, trend,
  projLine/keyLine, usage/PPA, stars, comps (out.devy). Picks: 2 best odds in the next class (different positions) + 1
  riser (trend >= .35 = key share metric up 35%+ on last season, score >= 60) else the best of the class after; never
  repeats (state.devy ids, last 300). Cover + 1 slide each. Test run: Jeremiah Smith, Trey'Dez Green, Nate Sheppard.
  Offseason plan given to the owner (season wrap, devy, combine TEST first, free agency market reaction, draft landing
  spots, rookie drafts, redraft prep TEST first); next suggested builds: combine test (Feb), FA market-reaction posts.
- v194 Hashmark Wrapped (owner "lets build that" 2026-12-06): route `wrapped` (KN181), deck per league-season from HX
  (current leagues, this season + last, 3+ games): cover, the season (record, finish, PF rank), luck (all-play), best
  week, MVP (points started), best pickup (started pts), best/your trades (points each side scored in lineups after the
  deal, from x.tx), bench (efficiency rank, losses a better lineup would have won, the one that got away from scores.sw),
  moments (record in games < 7 pts, upset by pregame p, closest win/loss), type (`wr194Deck` rules: champion, runner-up,
  luck +-1.5, PF #1, efficiency #1, most moves, fewest, winning record, dynasty/redraft losing). Tap right/left, arrows,
  Share = 1080x1920 story PNG (`wr194Img`, content centred between y 400-1560). Huddle card from week pws-1 or complete
  (`wr194Ready`); Locker link always. Page in data-nolink (no auto team tags). Test: scratchpad wr/t.js (built-in demo).
- Content set 2 (owner 2026-12-06 "lets go with your suggestions"; scripts/ig/extra.js, asks.js, race.js, build_history.py):
  history story Wed 9 pm ET (story-history: data/history.json = top 30 PPR games per week number 1999-2025 + single-game
  records, rebuilt yearly by build-tm.yml; one unused game per week, state.hist; exempt from the 2-story cap), twins
  carousel 2nd Monday + rookie re-draft 3rd Monday (clock kind `monthly` 7:47 pm ET; twins = top-PPG player per position
  this season (6+ games, never repeated, state.twins) matched to tm.json seasons (per-game z distance, PPR x2) + their
  next season; redraft = SF rookie drafts in bt/leagues.json.gz whose picks all have DynastyProcess draft_year == class,
  players picked in 25%+, today's order = mean dd/fc_sf/ra_sf/dp_sf; classes rotate season-2/-3/-1 by month, IG_CLASS
  overrides), race reel Tue 1:47 pm (kind `race`, reel only, shared to feed: REEL_FEED=1; auto.sh reel branch), you ask
  we test Mon 3:47 pm (kind `ask`: next unposted entry of asks.js; entry 1 = call for takes, 2 = rookie wall: 2018-25
  rookies weeks 13-17 +0.27 vs projection (CI -.17..+.68), WRs +.73, vets 0.0; 8+ PPG rookies +0.34/g late vs vets -0.69),
  call-for-takes story Thu 9 pm, kind `takes` Mon 8:40 am: publish.js comments 14 -> "Takes to test" issue (text only, no
  usernames; needs instagram_manage_comments on the token). New takes: owner picks one, Claude tests it, appends to asks.js.
- v195 (owner 2026-12-06: Huddle "Sell high: DeMario Douglas" after trading closed): scripts/diag/trade_settings.py (manual
  diag-trades.yml, numbers only, hashed ids) showed his 2026 leagues: deadlines 11/12/10 (closed in week 13), one
  disable_trades, and the KEEPER league trade_deadline 14 (Sleeper keeps trading open through the deadline week's last
  game: support.sleeper.com 2435411) -> the move was correct. v195 `td195Txt` adds "Trade deadline: after next week's
  games (Week N)" / "Last week to trade" to trade moves (leagueDigest wrapper) and a Trade Lab banner, from 2 weeks out.
- Stories (owner 2026-12-06: no 2-a-day cap, "the more content the better, as long as it's not redundant"): cap removed;
  check is now "no repeat of a story type already posted today" (state.day[date].types, spot/teaser exempt); new
  afternoon slot story-mid Mon-Sat 4:30 pm ET picks the first of waivers/tot/stat/spot not used by today's am/pm plan.
- Reel layout fix (owner 2026-12-07: Sunday-night recap reel's two-line eyebrow ran into the headline): reel.js prep() moves
  the h1 under the eyebrow's last line; reel rows' grey sub-lines wrap only between their " · " pieces (never inside "Hashmark closer"); the "Hashmark/Sleeper closer" verdict always gets its own second line (reels + the Sunday recap feed slide); boxes take
  their content height (the recap box had a fixed height with empty space). Checked on a copy of that slide.
- Reels (owner 2026-12-07: "any content that can be a reel should be a reel", no duplicate posts, keep all planned content):
  the automatic reel COPY of every carousel is off (IG_REELS default 0; =1 turns it back on). Reel-native series in
  scripts/ig/reels2.js render(kind,data,dir) -> reel.mp4 + cover.jpg, posted via the auto.sh reel branch (share to feed):
  `call` Mon 10:00 ET (biggest Hashmark-vs-Sleeper gap from Sunday's recaps: sunday.js recap returns `calls`, saved to
  state.calls[ET date], last 4 days; caption + verdict say who was closer, wins and losses), `histreel` Wed 9 pm (replaces
  the story-history slot; same data/history.json pick + state.hist), research Fri 12:47 and ask Mon 3:47 now post as
  "myth vs data" reels (research.build returns reelData; diff bars on a zero line scaled to max(2, 1.25 x biggest);
  IG_RESEARCH_CAROUSEL=1 restores carousels; the call-for-takes entry stays a carousel), race Tue 1:47 (unchanged).
  Sunday recap carousels stay carousels (no copy). render() reports layout overflow (safe area x 96..934, y <= 1690).

- IG audit (owner 2026-12-07 "double check everything"): Thu 9 pm story-askprompt slot restored (lost in a clock.py comment);
  Sat injuries last try 09:02 (09:17 is the news minute; ig-auto keeps one pending run); ig-sunday snaps have their own
  concurrency group. No-repeat rules: story-mid per-day order (`MID` in story.js: Mon waivers, Tue tot, Wed stat, Thu
  waivers, Fri tot, Sat stat, skipping today's types); state.storynames {t,type,names} (last 60) keeps this-or-that pairs
  (6 days), waiver risers (3 days) and stat-of-the-week numbers (6 days) from repeating; feed posts with `names` go to
  state.feednames (edges), and Sunday noon's edges slide leaves out Saturday's edges ("More edges beyond Saturday's
  list"). Waiver risers story labelled "last 24 hours". Lineup caption handles an unfilled slot; devy eyebrow is a short
  tag (riser reason has its own row); make.js check "eyebrow runs into the headline" holds such posts. All feed kinds
  test-ran in Actions on 2026-12-07 (nflresults / lgrade / call had nothing yet: first picks, lineups and saved calls come
  this week). Owner's schedule page: claude.ai artifact "Hashmark posting schedule" (update it when clock.py changes).

- v196 (owner 2026-12-07: "extremely slow and laggy" after signing in, also for a friend): perf-live.yml (manual,
  scripts/perf/live_perf.js: real site, real Sleeper, CPU slowdown input, 1 s pings with 4 s limits, request counts,
  CPU profile, call counts after launch) showed the app FROZEN for good on first launch at 4x CPU. Cause: v132/v165 expired
  every league summary after 1.5 s, so each render re-warmed all leagues (rebuildLive + computeAll each), and on a phone
  the warm took longer than 1.5 s. Now summaries stay valid until data changes (`GEN196` moves on every computeAll outside
  withLeague/wl165Warm; explicit _sum resets still apply; 90 s backstop); a page needing another league's summary or
  digest warms all leagues in one pass (`nd196`, launch rebuilds 22 -> 11); score() uses compiled non-zero scoring keys
  + per-stat-line memo (`SC196`/`SM196`; 135 -> 6 ms per 26k lines on repeat); relStatus cached by player/name/team/news
  version (`RS196`; was on the player object, lost on every rebuild); p196 rebuildLive rank loop uses a week map. Output
  checked identical on the fake Sleeper (PL hash). Real site at 4x: first launch frozen indefinitely -> ~5 s of freezes in
  seconds 7-12, then smooth; Locker in ~1 s. Still heavy: history analysis at launch (hxLoad/analyze/dayOne ~3-4 s at
  4x, every launch), first sign-in downloads ~700 Sleeper history calls (cached after).

- v197 (owner 2026-12-07: signed out and into a friend's account, the Locker still showed his own stats): HX (history) is
  per user but stayed "ready" after the user changed (Locker/Huddle cards/Wrapped/Wire check only HX.st), and a load
  running for the old user stamped HX.key with the NEW user's key at the end. `hx197Reset` on every render where HX.key's
  mode|uid differs from the current one and on Sign out; hxLoad drops a result whose user/generation changed (`g197`);
  the Huddle launch snapshot (hm_snap) carries its username (u) and is cleared on Sign out. Perf: lgCal fired one
  render per caller while a league's calibration loaded (64 renders in the first minute) -> one bgRender per league;
  day-one trade grades kept in LS hm_d1_197 (key v|league|trade|side|type|season|HV|date for keeper|week for this
  week's trades), so analyze() stops re-running 12 lineup sims + 2x1,200 title sims per trade every launch.

- v198 (owner 2026-12-08: Monday-night edges story listed Drew Lock (IR; Darnold back and starting) as a top edge):
  exploits() only took .10 off for an injury tag and scored anyone with 9+ PPG, so a backup with spot-start PPG or a
  player on IR ranked. exploits wrapper drops players tagged Out/IR/PUP/Sus/Doubtful (ABS/OUTRX) and anyone whose
  wkProj (Sleeper's weekly projection, else ROS) is under max(3, 35% of the PPG base). All edge lists use it (Edges,
  Gameday, Huddle tiles, IG edges post, Sunday noon slide, night-edges stories via appdata edgesAll).

- Availability checks (owner 2026-12-08 "we need to check for these type of things, it hurts trust"): (1) scripts/ig/verify.js
  runs in auto.sh on every post/story before it can publish: finds each NFL player named in the caption + slide HTML
  (story.js now writes 1.html) and checks Sleeper fetched that minute. Week kinds (proj, edges, matchups, streamers,
  lineup, stories night/tot/kdst/lucheck): no Out/IR/PUP/Sus/NA/Doubtful tag and Sleeper week projection >= 3 half-PPR;
  season kinds (playoffs, breakout, spotlight, story waivers): no IR/PUP/Sus/NA. Fail -> held as an approval issue.
  Past-tense kinds (recaps, receipts, injuries, research, history...) are not checked. (2) Every appdata run uses a
  fresh Sleeper player list (IG_FRESH=1), and appdata serves the app Sleeper's `week` when display_week still shows the
  finished week (Tuesdays: streamers/this-or-that were built on last week's games). (3) make.js curWeek: a game counts
  as played once final or 5 h after kickoff (teams.json lagged MNF). (4) scripts/qa/avail_audit.js + avail-audit.yml
  (ig-clock 10:05 + 18:05 ET daily, Sun 12:40): live app demo league with a fresh player list; Best edges (week rule)
  and waiver adds (season rule) vs Sleeper; failures -> one open "Availability check" issue (label avail-check), closed
  when clean. First run 2026-12-08: all clear (week 13, 6 edges, 12 adds).

- v199 + IG (owner 2026-12-08: "injury news for gamedays ... accurate updates throughout the week"; 80% windows like
  "2.4-24.6" useless -> boom/bust): x31 (backtest/x31_boombust.py -> x31_results.json, 30,219 player-weeks 2018-26, fit
  2018-24, test 2025-26; input Sleeper half-PPR projection; boom = top-12 QB/RB/WR or top-6 TE week, bust = outside top
  24 QB / 36 RB / 48 WR / 18 TE; logistic on proj/10 + square, clamped at the vertex): AUC boom/bust RB .80/.80, WR
  .75/.72, TE .71/.68, QB .63/.61; usual range = middle half (held 49-52%). App player card (`e8PlayerSec` override):
  projection + boom % + bust % + "usually scores lo-hi" (`BB199`/`bb199Of`, input LIVE.proj pts_half_ppr); IG
  scripts/ig/bb.js (same constants: keep in step) in streamers, Sunday "Best boom odds" (was Highest ceilings), early
  board; 80% range slide/rows removed from receipts, report card, Sunday recap. Matchup TEAM "likely X-Y" kept.
  Injury feed: scripts/injury_feed.py (injury-feed.yml, dispatched by clock.py: every 30 min 07:03-23:33 ET, every 5 min
  Sun 10:58-13:13 / 14:28-16:33 / 18:43-20:28, Mon+Thu 18:43-20:28, Sat every 10 min 11:08-20:28) -> R2
  cdn.hashmarkff.com/sleeper/injuries.json {built, s: tagged players, all: last state (for diffs), chg: 72 h change log
  [t,id,name,pos,team,from,to,kind s|p|t]}. App `INJ199`/`inj199Pull` (launch + lv130Refresh, 5 min, 2 min game days;
  ignored if 6+ h old) overlays injury_status/body part/practice/team on LIVE.players, then rebuildLive + computeAll.
  Gameday "Injury updates" (last 24 h, fantasy-relevant, yours first) + Huddle "Injury news on your players" (18 h).
  Edges skip players whose game kicked off (`kick199`: locked() or gameState st != pre); appdata drops kicked-off players
  from proj/stream (projAll keeps them with ko:1). verify.js (week kinds) fails a player whose game has kicked off
  (sched.json, ET offset by date). Test: scratchpad t199.js (mock Sleeper + fake feed).
- v200 (owner 2026-12-09 "move next week slate to Tuesday"): connectSleeper wrapper `wk200` reads data/sched.json; in the
  regular season, once every game of display_week is final or kicked off 4.5+ h ago, S.nfl.display_week = W+1 (_wk200 = W).
  Sleeper's display_week lags to ~Wednesday. Tested on the fake Sleeper (week 10 -> 11).
- p201 (new-user load test, perf-live NET=4g CPU 4x, jackdixon, empty cache): landing page painted 0.7 s, app live 15.0 s,
  8 MB / 920 requests (most are history after live); reopen live 5.4 s. Finished weeks' cdn stats copies were judged by age
  and re-fetched from Sleeper (15 week files twice); `ed201Old` accepts any age for weeks <= current-2 and past seasons.
  Worker copies past seasons' season totals (season-7..season-1) once. perf-live.yml has a net input (4g).
- v202 (owner 2026-12-09: "first impression ... not a waiting game", "do not sacrifice anything"): measured new visitor on
  4G + 4x CPU, real site (perf-live newuser=1 net=4g cpu=4): Huddle 19.3-20.6 s after submit -> 7.6-9.4 s; 7.0 -> 5.3 MB;
  repeated 2-4 s freezes gone (largest during launch ~0.6 s); fast phone 1.6 s after submit. Same numbers (mock compare: every
  league summary/digest + PL hash identical). Pieces: `pf202Start` (shared downloads start on sign-in box focus/typing or at
  connect; `PF202` promise map consumed by `sj`; unused ones dropped after 2 min), `cachedPlayers` reads
  cdn sleeper/players-lite.json (scripts/injury_feed.py writes it every 30 min: fields first/last/full name, position,
  fantasy_positions, team, age, years_exp, college, height, weight, number, depth_chart_order, injury_*, practice,
  news_updated; 12k players 2.8 MB raw; device copy written at idle; falls back to the full list), leagues load in
  parallel (Promise.all in connectSleeper; each league's calls at once), no live renders under the sign-in screen while
  connecting (`CN202`), slate applied before the first Huddle (`sch202` + liveSlate wrapper), `warm202` prepares every
  league one at a time with yields + progress text ("Getting your leagues ready · 2 of 5"; renders and lv130/inj199
  wait: `WARM202`), score refresh keeps summaries when nothing changed outside live games (`mu202`; it used to re-warm
  all leagues every 3 min), first lv130 refresh waits its turn, one IndexedDB connection (`idb` memo; was ~700 opens on
  a first history load), history analysis waits for a 2.5 s pause in input (`idle202`, max 45 s; immediate on
  stats/wrapped/wire/tx). `cal202`: each league's scoring calibration (lgCal) loads BEFORE the first numbers (up to 6 s)
  and a late one clears that league's summary: the same matchup used to show different projections/win chances by load
  timing (real site: 99.5 vs 121.6). IG appdata/avail_audit route players-lite to a fresh Sleeper list.
  Tools: perf-live.yml inputs net=4g, newuser=1, site (prints each league's summary numbers); cf-deploy.yml input
  preview=<branch> -> <branch>.hashmark-em1.pages.dev; crawl-live.yml (every page of the live demo at a width: text
  NaN/undefined/+-, overflow, empty cards, script errors, optional SHOTB64 screenshots); errors.yml (crash reports via the
  Cloudflare R2 API: none but a test in 14 days). Local benches (scratchpad): nu.js (new visitor through a simulated 4G
  link, OUT/CONS/REOPEN/PROF/G env), crawl.js, shot.js.
- v203 tried and NOT shipped: drawing the sign-in screen before boot() (no measurable gain in the bench).
- v204 (live-site crawl): team-N pages crashed in leagues past the trade deadline (tradeTargets [] from v192; now an empty
  set + "Trading is closed in this league."); desktop kept the previous page's column layout on #view (dk189 never
  cleared it on #view itself: Roster title in one column, 230 px columns); "+-6.4 vs avg" on the desktop depth chart
  (safety net `sg204` rewrites +- / +− before a digit; root cause not found); pregame matchup header showed "0.0 Live
  points" (now the projection until a starter scores); ESPN edge copy accepted up to 30 min (direct ESPN is CORS-blocked
  from hashmarkff.com). Worker copies next week's ESPN scoreboard + Sleeper stats (app shows next week from Tuesday).
  v204 #5 (avail audit failed once the app showed week 14: Mariota/McKee/Keenum as edges): a QB/RB/WR/TE whose Sleeper
  projection this week is under 0.5 PPR (or missing; Sleeper's rows for backups carry only ADP fields) gets a 0 Hashmark
  projection (`ns204`, hmProj wrapper; p210 2026-12-11: also after kickoff, so a final game's "vs projection"
  marker compares with the 0 shown pregame - Kyler Murray read 8.1 after his final; only once >= 300 projection rows are loaded). Backtest 2021-26
  (bt/sleeper_proj keeps rows with pts_ppr >= .5; players averaging 8+ half-PPR over 3+ games): no row -> scored 0 in
  96.6% of weeks (mean 0.31, n 3,003) vs 12.1 with a 3+ projection. Affects edges, start/sit, lineup projections.

- v205 (owner: contradictions): Locker "0 titles · 0 finals" next to a 2-title career: the v100 line converter read the
  numbers while m99Nums' count-up was at 0. m99Nums keeps the final text in data-m99; the converter and m99Snap (Huddle
  snapshot) read it. Playoff trips count a season only once its regular season is over (current season said 4 trips in
  3 seasons). Checked on a preview with scripts/qa/diag_locker.js (2 titles, 3 trips). New code that reads rendered numbers
  must use el.dataset.m99||el.textContent.
- v206 NOT shipped: cache-first app shell in sw.js. sw_check.js: reopen first paint 171 ms on hashmarkff.com already (the
  page comes from the browser cache), preview 310 ms: no gain.
- v207: nd196 skips eliminated (rip) leagues: they are never warmed, so each summary/digest call for one asked for an
  all-league warm (101 calls after launch -> 11; numbers unchanged). Reopen at 4x CPU still has 1-3 s stalls in the first
  8 s (league warms after data files land, history read: IndexedDB deserialisation ~1.5 s, history scoring ~1.5 s).
- QA scripts (run with qa-script.yml, input script + site): diag_locker, diag_proj (NAMES), diag_empty (ROUTES),
  diag_leagues (per-league summary health for HM_USER, numbers only), sw_check. crawl_live skips cards inside closed
  <details> (they have no innerText). avail_audit ignores outliers explained by an out/IR tag (Sleeper still projects some).
- IG breakout list drops IR/PUP/suspended players only (same as verify.js season rule); a short Out tag stays in.
- History reel v2 (owner "go" 2026-12-10, after the Clinton Portis post): data/history_ctx.json from
  scripts/build_history_ctx.py (run after build_history.py in build-tm.yml; ~45 s, downloads every pbp season to /tmp/hm_dl):
  per listed game rank of all games, next best at the position that week, half/std, season total + finish, score,
  closing spread (games.csv spread_line = home margin) / total, records entering, defense PPR allowed to the position
  entering (4+ games, else none), play-by-play facts only when pbp matches the box score exactly (522/540). It also rewrites
  history.json team codes to that season's (player stats use today's LA/LAC/LV). extra.js histreel: intro + panels
  How he did it / The game / How rare / Then and now (best game at the position this season from cdn Sleeper stat lines
  scored with nflverse PPR rules; this week's top-3 boom odds at the position via bb.js, healthy players whose game is
  ahead). post.verify + verifyMode make verify.js check only those names. QA: scripts/qa/hist_reel.js (live build, no
  state, prints frames), scripts/qa/verify_test.js.
- x32-x35 (owner 2026-12-11 "run tests 1-3, be thorough"): backtest/x32_props.py (closing props, 2026 wks 1-13; PROPS env
  picks the archive), x33_teammate.py, x34_qb.py, x35_scan.py (group-bias scan, found 2021-23 / confirmed 2024-26).
  Props: closing lines help (RB with receptions line + Poisson TDs at w .9: -.066 MAE, CI above 0; TE lean), but the live
  feed pulls Monday night/Tuesday: bt/props_asof_tue.json.gz (scripts/fetch_props_asof.py, props-asof.yml) shows Tuesday RB
  lines made RB WORSE (+.029, 11 of 13 weeks); QB/TE early lines help a little, WR ~0. The replay (closing props) overstates
  the live app. ASOF=sat fetch returned 0 fixtures (OddsPapi quota after the tue run): rerun to decide a day-before pull.
  Data bugs fixed: prop name collisions across teams (build_odds.py + proj_panel.py now require the player's team in the game;
  Jaguars' Josh Allen -> Bills QB), replay dropped all Rams games (FIX LA->LAR).
  Teammate out (x33): next-man-up RB under-projected by a median 2.2 pts; rule hm x (1 + .4 x vacated carry share) fit
  2021-23, -.37 MAE on 2024-26 (each year). WR/TE versions mixed: not used.
  QB (x34): among real starters Hashmark already beats Sleeper (5.90 vs 6.20); the reported QB tie comes from QBs who barely
  played (benched/injured early: 135 games, miss 9.2). Mobile QBs under-projected (median +1.5 vs pocket 0); designed-runs
  rule +.019 MAE (2024-26 each year) but the app-feasible season-only version flips in 2026: not shipped.
  Scan (x35): only 4 groups survive (WR in domes +.6, WR short rest, QB/TE low totals); corrections <= .008 MAE: not shipped.
  v208 (next man up) + v209 (propsOf drops RB props pulled 48h+ before kickoff) are on branch fix208 (preview
  fix208.hashmark-em1.pages.dev, checked with scripts/qa/nm208_list.js, props209.js); merged to main 2026-12-11 (owner "merge all
  improvements"). OddsPapi (bt props archive, props.yml/props-asof.yml) hit its 250-request plan limit after the tue pull:
  the sat test waits for the reset (fetch_props_hist.py now prints 429 replies). qa-script.yml has a names input (NAMES env).
  crawl_live flags team points a game on #wire as "big number": false positive.
- v211 (owner 2026-12-11): update check (`UP211`, `up211Check`): fingerprint of "/" 20 s after launch, again on return to
  the app (away 60 s+, at most every 5 min) and every 30 min; changed -> reload by itself when back after 30+ min on a
  safe page (`up211Safe`: Huddle/matchups/team/roster/gameday/wire, no sheet, no focused input), else pill "New version
  ready · Refresh" (#up211) above the dock. Why: crash log showed 6 crashes of the v204-fixed team-page bug two days
  after the fix (open PWAs keep old code). Player card: `.nm211` line under the projection for v208 boosts (nm208Team
  now returns outs). proj_panel.py replays v208 (next_man(), b from index.html NM208) and v209 (no RB props while
  index.html has v209); APP_RULES=0 replays without. 2021-26 next-man rows 0.31 pts closer (120 closer / 96 farther);
  2026 RB replay a little worse without closing RB props (honest: the live app doesn't use them). QA scripts/qa/up211_test.js
  (needs serviceWorkers block: page.route can't see SW fetches).
- v212 (owner 2026-12-11 "use PostHog"): anonymous usage statistics. PostHog project "Hashmark" (id 809578, US cloud;
  anonymize_ips on, autocapture/recordings/heatmaps/surveys off, timezone New York). App `an212` queues events with a
  random device id (LS hm_aid, uuid; never linked to the username), session id (uuidv7, 30 min idle), route bucket only
  (`an212Bucket`: "team-3" -> team), mode/device/standalone/theme/build; flushes every 8 s / 20 events / on hide via
  sendBeacon to https://data.hashmarkff.com/_p. edge/worker.js /_p keeps only PH_EVENTS / PH_PROPS (allow-lists; add new
  events or properties THERE too), checks the id format, drops $ip, sets $geoip_disable + country from cf, personless
  ($process_person_profile false), forwards to us.i.posthog.com/batch/ with the public project key. Events: $pageview
  (live mode only), app_open (returning, launch_ms, referrer domain), signin_view, leagues_loaded (ms, first, counts by
  type, superflex, idp, sizes) / leagues_failed, demo_open, sheet_open (kind), share (trade/award/wrapped/time_machine),
  update_prompt (shown/refresh), analytics_off. Off for GPC/DNT, LS hm_noan (Privacy page switch "Your choice"),
  navigator.webdriver (our own IG/QA jobs), hosts other than hashmarkff.com; LS hm_an_test=1 forces on and tags qa:true.
  Privacy policy updated (LG187_DATE Dec 11 2026: "Usage statistics" section, 1-year retention on PostHog free plan;
  keep it TRUE when adding events). QA: scripts/qa/an212_test.js (demo + real sign-in; fails on any username/league/
  team string in payloads). Note: the up211Hash fingerprint check now looks for "function boot(){" (the boot marker
  comment must appear once, at line start: splice before "\n/* ===== boot ===== */\n").
- IG reach (owner 2026-12-11 "change 1-3", after Windsor: one-off reels reached ~105-113 accounts, feed images 2-8,
  0 saves): (1) the list kinds proj, edges, breakout, matchups, playoffs, streamers, lineup post ONE reel (shared to feed)
  instead of a carousel: each returns `reelList` {ey, hook (span = orange), sub, pages[{h, rows[{l,n,m,v,u,hi}]}] (max 3),
  save, share, endcta} -> reels2.js SC.list (make.js main; IG_LIST_REELS=<kinds> or 0 turns it off). Same post.json fields
  (picks, lineups, names), so auto.sh's reel branch now records them like the feed branch (streamers/lineup grading,
  feednames) + posted[key].img = cover.jpg for the teaser story. (2) Hook first: the headline/answer is on frame 0 (list
  scene; call/record/history/research start .9-1.1 s into their old timeline). (3) Save/share: per-kind caption line
  before the hashtags (`CTA` in make.js) and a "📌 Save this" card before the end card. NFL picks (Thu) / results (Tue)
  taken off the clock (commented in clock.py; manual kinds still work). Test runs print checks even when the slot was
  already posted. Tested 2026-12-11 on all 7 kinds (ig-auto test=1): layouts fit, captions OK. Read `gh api
  .../actions/jobs/<id>/logs` (gh run view --log truncates after the REELB64 lines).

- v213 (owner 2026-12-11: matchup "likely 65-127" too wide): matchup team range = middle half, "usually X-Y" (`MH213`
  z -.668/+.762 on e30Team mu/sd). Fit 2021-24 on real league lineups centred on each league's own level from earlier
  weeks (the app adds W.cal), backtest/e30_team.py (writes .build/agents/a3/work/e30_rows.pkl) -> backtest/e30_mid.py:
  held out 2025 50.4% inside (26.7 below / 23.0 above), 2026 49.1% (28.3 / 22.6), ~35 pts wide vs ~71. The uncentred
  fit (-.463/1.032) put 34-36% below once centred. No range when e30Team can't run (old fallback window removed). Live
  matchups show live points and no range (unchanged). p213: live forecasts' g.wx already holds "54°F" (+ wind 15+ /
  rain 40%+), and four sentences appended the numbers again ("54°F, 54°F"); `wx213(g)` writes descriptive words + temp,
  wind (gusts when higher), precipitation once. QA scripts/qa/v213_test.js (NAMES=pre zeroes the demo's scores).
- p214 (owner 2026-12-11: Huddle rows unclear live vs projected): leagueSummary mixed kinds once one side had points
  (my live 21.3 vs the opponent's projection 82.6, tagged LIVE). Now as/bs are both live points once either side has
  points (Huddle, My teams cards, league picker, win-chance notifications); Huddle rows add "proj X vs Y" (live
  projections ap/bp, `.hd214`) under LIVE; card tag reads "Score · win chance" when a row is live and no game is on.
  QA scripts/qa/p214_test.js.
- p215 (owner "check for any other mistakes like that"): searched every per-side live-or-projection choice and every
  "X vs Y" score pair. Fixed: roster Lineup card (v180 this week) decided live from your side only and picked the
  opponent's number separately -> one kind for both + "· proj X–Y"; old Team land Matchup tile showed live points
  pregame (0.0–0.0) -> d.as/d.bs + "live"/"projected". Checked fine: matchup header (both sides from the same Sleeper
  matchup, PRE204 is matchup-wide), League › Matchups (mx178State per matchup), Wire previews (projections only),
  probStrip (dead code). QA scripts/qa/p215_scores.js (all score pairs on home/myteam/team/roster/league/matchup/stats;
  NAMES=pre zeroes scores; its Locker error in pre mode comes from the stubbed empty weekly stats, not the app).
- p216 (owner "duplicate info like the weather temperature"): scripts/qa/dup_scan.js scans every demo page + player cards
  (all tabs) + game sheets for a piece repeated in one line, the same line twice, doubled words and the same sentence
  twice in a card; scripts/qa/dup_ctx.js prints context (NAMES "route=regex;..."). Fixed: League › Transactions trade
  rows listed every player as both "Added" and "Dropped" (Sleeper adds/drops hold both sides) -> "<team> gets players,
  picks, FAAB" per team (`tr216`); news "Your player: X" line skips players the headline names (by last name); NFL teams
  Offense/Defense cards dropped the pill repeating the selected metric; roster To do merges items with the same heading
  and reason ("Sell when trading reopens: A, B" + reason once; period added before "Trading reopens"); Draft prep shows
  the same pick reason once. Left as is (expected): different players sharing a school/team schedule/source line,
  the same best drop on several waiver adds, two separate $0 claims of one player.
- x36 + p216b (owner 2026-12-11: matchup "Totals include a -19.1 league-scoring adjustment ... no explanation"): lgCal
  subtracted the all-league weekly miss (bt/calib.json G, +21..+41 pts a team: median projections + bonus scoring) from the
  league's own miss, so plain-scoring leagues got large NEGATIVE adjustments while their real scores ran ABOVE the
  projections. backtest/x36_lgcal.py + x36b_lgcal.py (277k team-weeks of bt/leagues.json.gz, earlier weeks only): shipped
  MAE 33.2 / miss +28.8 (worse than none: 31.3 / +24.1; its -15-or-lower leagues scored +32.3 above, 92%) -> league's own
  gap shrunk k=4 (`lgCalLoad`, cap +-60): MAE 21.2, held-out 2025-26 miss +0.3. Win chances use totals WITHOUT it (`nc216`
  in the base myMatchup, both live layers, lg175Wp, Wire previews): WP/LV123 fitted on unadjusted totals (Brier none .2116
  / shipped .2119 / new .2123). Owner's 4 leagues (scripts/qa/cal216.js): last-3-week real gap +8.5..+19.9, old cal
  -13..-22, new +10..+20. Note under Lineups (`cal216Note`) says what it is and that win chances don't use it. v213 ranges
  (centred on the league's full level) now match. bt/calib.json / build_calib.py no longer read by the app.
- p217 (x37, owner "find tested solutions"): headline multiplier `applyNews` m (questionable x.97 per story, back x1.03,
  named starter x1.07 + breakout x1.2, demoted x.88) never tested; live demo hits were mostly about other players. Rebuilt the
  same events from official injury reports + depth charts (backtest/x37_news.py, x37b_fit.py; rpt_ros rows, weeks 5/9/12
  2022-26): named starter made ROS and next-4 worse, back/questionable/demoted noise. Only an official Out helps: ROS x.87
  (fit 2022-24, held out 2025-26 3.905 -> 3.706 pts per team game, CI +.02..+.39, 4 of 5 seasons better; fit on all years
  .79). Now news.m = 1 and _up = 0 after applyNews (news still listed; "Outlook +N%" tag gone; risk/sustain/buy/brk effects
  gone); `OUT217` x.87 on rosPPG when Sleeper's tag starts "Out" (not IR). wvRate unchanged (per-game rate; wvVec handles
  missed weeks). Sleeper-confirmed "ruled out" still zeroes wkProj.
- v217 (x38): Edge score (exploits) hand-set weights tested on 9,912 player-weeks 2021-26 (PPG 9+ PPR,
  backtest/x38_edge.py): Expected = PPG x (1+.55e) missed 6.39 vs Hashmark 5.97 / Sleeper 6.19 / PPG 6.46 (worse than
  Hashmark every season); rank corr with real/PPG .141 vs .288 for Hashmark/PPG; top 10 a week +1.08 over average (51%)
  vs +3.73 (65%); adding e on top of hmProj: 0 gain. Now e = hmProj/PPG - 1, score 50+110e, Expected = hmProj, ceil/dud =
  bb199 boom/bust (null without Sleeper's projection), first chip "Hashmark projects X (averages Y)"; Coverage beater /
  breakout / Sleeper-down-week chips dropped; matchup/total/weather/injury chips kept as context. Edges page text, DEFS.edge,
  IG edges/Sunday/night-story footers updated. QA scripts/qa/v217_test.js (preview: 85 edges, all with boom/bust, sorted;
  avail_audit all clear).
- RULE (owner 2026-12-11 "eliminate these type of issues"): no hand-set multiplier, weight or bonus ships without a
  held-out test (fit on earlier seasons, graded on later ones vs the current number); write the test and numbers here.
  Still hand-set and untested (check before relying on them): risk score parts (role/health/age, partly graded by v121),
  sustain score, buy/sell signal points (tradeSignals s += .3/.35/.2), coverage-beater index, wind/rain on Edge chips
  (display only now).

- x39-x46 + p218 (owner 2026-12-12 "test IR estimates ... injury types ... history"): data backtest/x39_data.py (nflverse
  weekly rosters RES R01/R48/R04/R05 + official reports (body part, practice) + snaps + PPR, 2016-26 -> 1,637 absence
  episodes of regulars; rosters downloaded to /tmp/hm_dl/rw_<y>.csv). Reports name only the body part (no ACL label).
  SHIPPED p218: (1) x40 IR/PUP/NFI rest of season: app said 7.9 pts/team game vs real 2.7 (2022-24) / 5.0 vs 2.0 (2025-26)
  (fitted model counted IR as healthy). Now healthy estimate (tag + weekly proj removed) x `IR218` share by team games left
  (<=5 .235 / 6-9 .359 / 10+ .422, fit 2022-24): held out MAE 4.63 -> 2.55, every season better. (2) x46 Out-tag availability
  in wvVec: was 60% each of the next 3 weeks; real 40/63/70% (held out 41/67/81); `OW218` per body part (concussion
  .6/.83/.81 fastest, hamstring/ankle slowest): 4-week miss 11.64 -> 11.40 (CI +.003..+.45). (3) x44 sustain: "Real
  breakout / Hold" claimed the pace holds; over-performers with sustain >= .6 kept ~30% of the extra (low sustain ~10%),
  68% fell below their pace; app rule worse than full regression 5 of 6 seasons -> labels "Running hot, partly real" /
  "Hold: some of it is real" / pill "Partly real" with the tested line (numbers unchanged). (4) x45 coverage beater:
  "Beats tough coverage" vs "Shrinks" made no difference vs Hashmark next time vs a tough D (-.28 / +.08, CIs span 0) ->
  card heading "Against tough defenses" + "This season" pill (descriptive only).
  TESTED, NOT SHIPPED: x41 return games (1,016 first games back): -1.3..-1.5 vs Sleeper both halves (QBs -5..-6.6, hand
  -3..-5), snaps x.88 game 1 (x.55 after 8+ games out, x.73 with no practice), back to normal by game 2; vs Hashmark
  +0.2 (already priced): no return / pitch-count / body-part / QB multiplier improved Hashmark's MAE held out (x41b).
  x43 in-season dynasty value: shipped .87 (out/IR) /.9 (questionable) beats no rule (held out .5350 -> .5367); fitted
  IR .76 / out .92 / q .92 / back-from-injury 1.0 ties held out on next season, +.004 on two seasons -> kept shipped.
  x42/x42b history: season-ending injury -> next season -12% PPG vs matched players and -1.8 pts/team game vs its late-Jan
  dynasty rank (both halves; knee/achilles/foot -2.7); repeat body part / 3+ episodes -> more new injuries next season
  (+11-15 pts, 2021-25); soft tissue recurs (+7%). Re-rank test (any episode this season +.4 log-rank, fit 2019-21): next
  season order +.014 held out 2022-25 (2025 -.012), two seasons +.009, but the market a year later -.004 -> NOT shipped
  (offseason only, mixed); content material.
  Not testable as predictions: tradeSignals partner points (+.3 contender hurt, +.2 thin position, +.5 age for
  rebuilders) are matchmaking rules (no acceptance data); old risk parts only apply to players without usage data (v121
  replaced the rest). Injury feed overnight gap (23:33 -> 07:03 ET) > the app's 6 h freshness limit: by design.
- x47/x48 + p219 (owner 2026-12-12 "test everything ... by position ... ship what works"): SHIPPED (1) questionable play
  rate `Q219` = v127 table + logit shifts by body part and "missed his team's last game" (x47_q.py, official reports
  2016-26, fit 2016-23 shrunk k 20): held out 2024-26 log loss .5487 -> .5239, Brier .1843 -> .1744, better in 2024/25/26;
  hamstring Q played 51% (table 75%), concussion lowest (shift -.73), missed last week 60% (said 75%); body from Sleeper
  injury_body_part / the "(Hamstring)" tag (`q219Body`), missed via p.log + wvPlays (`q219Missed`). (2) offseason dynasty
  value (x48_pos_history.py, x48b_rerank.py; late-Jan ECR 2019-25, residual vs market by position, halves): missed 25%+ of
  team games -> next season WR -1.7/-1.3 pts per team game (both halves), TE -.7/-1.1, RB -.5/-.8, QB 0/-1.2; ended on IR
  WR -1.7/-2.6, RB -1.8/-1.6; no games missed -> underrated (WR +1.0/+.4, TE/RB 2022-25 +1.1/+1.35). Re-rank +delta
  log-rank (`V219` QB .1 RB .25 WR .5 TE .05, fit 2019-21) for players with injs games played <= 75% (3+ games) or ended
  on IR: held out 2022-25 next-season order .5839 -> .5951 (every season 2019-25 better), two seasons .6373 -> .6492,
  market a year later .8666 -> .8619 (market stays optimistic). Value factor = market value at rank x e^delta / at rank
  (Dynasty Dealer dd / dd_1q scale from values.json, floor .6; VANCH is steeper and gave Jefferson .50 -> .71 on dd).
  Jan 1-Aug 31 only (`inj219On`), dynasty/keeper long-term value (vl, inside valueEngine), breakdown footer names it.
  Data: build_values.py writes v[sid].injs = [team games, games played, ended on IR/PUP/NFI] for the season just finished
  (Jan-Aug runs only; status "last season games"); first appears with the first January build. Games-missed-only flag
  (without IR) was weaker (held out +.005, 2022 worse): keep both parts.
  TESTED, NOT SHIPPED: IR share by body part known before IR (x47_ir_pre.py): factors flip between periods (in-game .76 ->
  1.98, other known 1.14 -> .06), MAE worse; x47b's after-the-stint body part leaks (only returners appear on reports).
  Players back from an absence (x47b): shipped ROS too low after long absences (4+ games out: real/shipped 1.32 / 1.41
  both periods; RB 1.17/1.13, WR 1.11/1.22) but MAE factors gained nothing held out; roleAvail's recent-absence cut
  (x.6 for 1 of the last 3-4 games, x.25 for none) leaves those players ~1.3-1.4x under in mean (x47_recent.py) yet a
  fitted factor per cell didn't improve MAE (3.623 -> 3.629): left as is. Re-injury: within 6 games of a return, a new
  absence 12-23% vs 17-22% for healthy regulars (RB/WR/TE lower, QB higher; same body part again 5-14%, hamstring and
  shoulder highest) -> no re-injury penalty.
- x49 (owner 2026-12-12 "injury severity and career projections"): backtest/x49_data.py (x39 extended to 2009-26: nflverse
  injury reports 2009+, weekly rosters, stats, games.csv; snaps 2016+ only, so 2009-15 regulars use PPR >= 6; pre-2016
  RES has no IR/PUP detail) -> 2,406 absences; x49_career.py: 2,634 player-seasons 2010-23 of prior-season regulars,
  expected = healthy players in the same position x age x prior PPG band x prior games cell. Findings (pts per team game,
  missed = 0): 1-3 games missed -> nothing later (2-3 games slightly positive); 4-7 -> -1.5 for each of the next 3
  seasons; 8+/season-ending -> -1.2/-1.4/-1.3 (both halves), games played -4/-8/-10 pts of share, still playing -6/-9 pts
  by Y+2/Y+3. By position (8+): TE worst -3.1/-2.8/-2.1 (still playing -17..-27 pts), WR -1.4/-1.5/-1.4 (PPG -17% Y+2),
  RB ~0 (RBs who come back recover; age 26+ RB n 29 also ~0), QB n 22 noisy. By body (4+ games): soft tissue
  -2.2/-2.1/-1.8 (both halves; still playing -17 pts Y+2), upper body -2.0/-3.1/-3.4, ankle -1.9/-1.6/-1.8,
  knee/achilles/foot -0.5/-0.6/-0.3 (CIs span 0), concussion n 20 noisy. Age (8+): 26-28 worst (-2.0 Y+1; still playing
  -22 pts by Y+2), <=25 -0.7. Second major -1.4/-2.3/-1.9. Market: players who missed 25%+ or ended on IR fall x1.14
  further in dynasty rank a year later and x1.21 two years later vs similar-ranked players (ended on IR x1.21 / x1.36).
  x49_recovery.py: Out-tag absences by body part (median games, back next game, within 3, season over; halves agree
  for ankle/hamstring/knee/concussion): concussion 57% next game / 87% within 3; hamstring 33% / 81%; ankle 31% / 80%;
  knee 26% / 75%; foot 21% / 59% (18% season over); hand 21% / 56%. IR rows' body part leaks (after-return reports), so
  IR timing stays by games left (IR218). Nothing shipped yet: proposed player-card injury profile + value-over-time
  drift, waiting for "go".
- v220 (owner "go" 2026-12-12, from x49): player card "Injury history" panel (`ip220Sec`, vPlayer wrapper, before News):
  status line (Out/Doubtful -> x49 recovery odds by body part; IR/PUP/NFI -> IR218 share; Questionable -> q127Pct), last 6
  seasons "gp of tg games" + absences (body part, reserve, games, rest of the season / still out / end of season), "What
  usually follows" from the latest season with an absence: tested career effects shown only when the CI excludes 0 in
  Y+1 and Y+2 (Y+1 only -> "no clear difference after that"), else "no clear lasting effect". Data data/injprof.json
  (scripts/build_injprof.py, injprof.yml dispatched by clock.py Tue+Fri 09:23 ET, backup cron Wed): p {sid: seasons},
  out (recovery by body), eff (matched-control effects, pts per team game Y+1..Y+3, missed = 0, 2010-25). Season-ending =
  missed the team's last 3+ games (shorter end-of-season reserve moves are "end of season", not major). Current eff:
  8+ games all -2.4/-1.6/-1.5; WR -2.4/-1.9/-1.6; TE -3.7/-3.3/-3.2; RB Y+1 -1.5 only; QB Y+1 -3.0 only; soft tissue
  -2.1/-2.5/-2.0; upper body -2.2/-2.2/-3.0; ankle -3.1/-1.8; knee/Achilles/foot none; hurt at 26-28 -3.1/-1.9/-1.5;
  second major -2.9/-3.0/-3.0; 4-7 games Y+1 -1.2 only; 1-3 games none. No projection or value change (display only).
  QA scripts/qa/v220_test.js. x50 (backtest/x50_drift.py): extra value-over-time drift for injured players did NOT
  help held out (1 yr MAE .341 -> .348, 2 yr .442 -> .441): chart unchanged.
- x51 social reporters (owner 2026-12-12, NOT shipped): X can't be scraped (ToS) and its API needs a paid key ($0.005 per
  post read; ~100 beat accounts ~$300-450/mo all posts, ~$15-50 injury-worded only). Free route: Bluesky open search
  (api.bsky.app; public.api.bsky.app returned 403). scripts/qa/social_lead.js (qa-script.yml): earliest status-worded
  Bluesky post per injury-feed status change vs our feed's time. Wed-Fri (78 changes): 35 had a post, median lead 33 min
  (weekday poll gap 30 min), 9 ahead 2h+ (Thursday "won't play"/"expected to play" before Friday designations), 7 after
  Sleeper. Rerun Monday 2026-12-14 for Sunday (5-min polls, 11am-1pm inactives window): build an "early word" line only
  if reporters regularly beat Sleeper by 15+ min.
  Rerun 2026-12-14 (Fri-Sun, 93 changes, 64 with a status-worded post): Sunday 56 changes, 35 matched, median lead 17 min,
  4 after Sleeper. Sunday 11am-1pm inactives window n 12: median 21, 8 of 12 15+ min ahead, but 2 of those were 18-31 h
  (Friday/Saturday "won't play" posts); same-day leads 15-237 min in 6 of 12. Leads are vs our 5-min Sunday poll (~2-3
  min generous to Bluesky). Matching = name + status wording, not checked that the post says the same status. One Sunday,
  small n: nothing built; owner decides.
  Rerun 2026-12-21 (Fri-Sun Dec 18-20, 93 changes, 63 worded): Sunday 54, 31 matched, median lead 26, 3 after Sleeper;
  11am-1pm window n 9 [-48,-21,9,17,19,247,265,1162,1295], same-day (<= 360 min) 7, 4 of 7 15+ min ahead. Pooled same-day
  (15 counts as 15+; the Dec 14 note's "6 of 10" missed the 15) 11 of 17 = 65%, Wilson 95% 41-83%: not conclusive (straddles
  60%, n < 40). Next rerun Mon 2026-12-28.
  Rerun 2026-12-28 (Fri-Sun Dec 25-27, 76 changes, 42 worded): Sunday 30, 12 matched, median lead 13, 2 after Sleeper; 11am-1pm
  window n 5 [-1,12,12,81,81] (all same-day), 2 of 5 15+ min ahead. Pooled same-day 13 of 22 = 59%, Wilson 95% 39-77%: not
  conclusive. Next rerun Mon 2027-01-04.
- v221 (owner 2026-12-12): Matchup page and the read-only League > Matchups game view show "8–5 · 3rd of 10 · 1st in
  <division>" under each team name (`mh221`, standing() as My teams; hidden on the built-in demo). QA scripts/qa/v221_test.js.
- v222 (x52, owner "run all that improve the app"): QB boom/bust odds = x31 definitions + game total, own implied total,
  own expected margin (data/sched.json sp = home margin), rush attempts/game, best game minus average, sd/mean, games
  (last 8 THIS season, p.log raw pts_half_ppr) (`BB222`, `bb222Feat`, bb199Of wrapper; no line -> x31). backtest/
  x52_qbboom.py (X52_THIS=1 = app window), fit 2022-24: boom AUC 2025 .632 -> .655, 2026 .661 -> .674, log loss better
  both; bust AUC .608 -> .639 / .653 -> .678; calibrated (top bin said .64 hit .60). Red-zone carries added nothing.
  Week 14 preview: all 30 projected QBs had lines (Allen 41/18 -> 62/8 boom/bust). QA scripts/qa/v222_test.js.
  Not yet in IG scripts/ig/bb.js (QB posts still use x31; switch appdata to the app's bb199Of if QB boom lists diverge).
- p223 (improvement list #6): Cloudflare Pages sends NO ETag/Last-Modified for HTML (checked on pages.dev and hashmarkff.com,
  scripts/qa/etag_check.js; data/*.json and sw.js do 304), so "/" is a full ~480 KB br download whenever fetched. The
  v211 update check fetched "/" 20 s after launch, on returns and every 30 min: now it reads /v.json ({"h": sha256 of
  index.html[:16]}, written by cf-deploy, Cache-Control no-cache -> 304s) and compares with BUILD223 (cf-deploy stamps
  "__HM_BUILD__" in dist/index.html; must appear exactly once). Fallback to the full-page fingerprint only without v.json.
  The launch download itself stays (v206: app-shell cache gave no reopen gain). QA scripts/qa/p223_test.js.
- Offseason dry run (2026-12-12): (1) v193 fields checked on real Sleeper (scripts/qa/renew_check.js): 2025 leagues status
  "complete"; 2026 statuses complete / in_season / post_season; previous_league_id links 3 of 5 2026 leagues to 2025 ids;
  state.league_create_season is already 2027 in week 14 (rn193Check looks for 2027 renewals now; none yet). (2) p219 injs:
  build_values' Jan-Aug block replayed on 2025 (609 players, 81 ended on IR); same definition as x48 (games played any
  cause, 3+ games, ranked players). Players on IR with 0 games get no injs (x48 excluded gp < 3 too). (3) refit.yml Feb 20.
- x53 (improvement #3, new inputs; backtest/x53_snaptrend.py on /tmp/panel.pkl replay rows 2021-26): snap-share trend (last 2
  games minus season, or last game minus season) as a correction to Hashmark's projection, fit 2021-23, held out 2024-26:
  multiplicative versions WORSE (4.2033 -> 4.2104, CI -.013..-.002), additive ~0 (CI spans 0). NOT shipped: Sleeper's
  number + xFP already carry role changes.
- v224 injury push alerts (improvement #5): built on branch fix224p, NOT deployed. edge/push.js (GET /push/key with a
  self-generated VAPID key kept in ERR push/vapid.json; POST/DELETE /push/sub storing push endpoint + rostered player ids
  in ERR push/s/<hash>.json; pushRun each cron minute: new injuries.json status changes to Out/Doubtful/IR/PUP/Sus ->
  empty VAPID push, max 25/min, 404/410 deletes), sw.js push + notificationclick (reads the feed, names the player),
  app toggle "Starter ruled out, app closed" (`p224On/Off/Sync`, re-sync daily), privacy policy section + Erase deletes it.
  Local test /tmp-style harness passed (bad host 400, first run sets baseline, only matching subs pinged, 410 deletes,
  JWT verifies). The deploy + real-Chrome end-to-end test (push-test.yml reads the private key from R2) was stopped by
  the session's safety check. Owner 2026-12-13: ON HOLD ("hold off on the push notifications for now"); don't
  deploy or merge fix224p until he asks.
- Props day-before test (improvement #2), 2026-12-12: props-asof sat run still got 429 "exceeded your request limit of 250
  requests" from OddsPapi (plan cap not reset); it committed an EMPTY bt/props_asof_sat.json.gz (0 fixtures). Rerun when
  the plan resets (or a different free props source is found); nothing to test until then.
- Devy post rework (owner 2026-12-13: "worth targeting", more informative, why they're targets): scripts/ig/devy.js slides =
  pos · school · class · height/weight, this season's stat line, up to 3 stats where he ranks in the top 25% of college
  players at his position with 6+ games in cfb.json ("#1 of 321" / "top 4%"), breakout class, recruiting stars + national
  rank, starter odds last; appdata exports last season, m, bo, rec. Checks: current-season stats, a top-25% stat each, no
  NaN. x54 (backtest/x54_rookieslot.py -> x54_results.json): SF 12-team rookie drafts 2019-26 (bt/leagues.json.gz, 512
  drafts): rookie pick ~ log(NFL pick) per position, fit 2019-23, held out 2024-26 MAE 2.22 picks for the top 12 (class
  order by NFL pick 3.34), 3.70 vs 5.27 top 24; middle-half band 55%. NOT used: the app's projected NFL pick (build_cfb
  score x positional value rule) graded on e23 rows 2016-23: rank corr .30 with the real pick; projected top 10 went #104
  (median), projected 1st round 22 of 61 in round 1. The devy post no longer shows it; the app still does (Devy Lab
  "Proj. Rd", War Room / Scout tile order): flagged to the owner, not changed.
- v225 (owner 2026-12-13 "remove actual NFL draft projection ... keep dynasty draft projections ... wait for mock drafts"):
  the app shows NO projected NFL pick/round/landing slot (x54: the score-based projection missed badly). Prospects are
  ordered by the dynasty rookie key (`dv225Key` = devy score x position weight, SF QB 1.05 / 1QB .7, TE .8, RB/WR 1: the War
  Room's existing weights; the War Room's old projected-round multiplier 1.25/1.1/1/.85 removed) -> `dv225Cmp`, `dv225(p)`
  {all,pos,n} rank within his draft class (cached per CFB + format), `dv225Txt`. Changed: projLine (Devy Lab rows),
  Devy Lab + Top 10 sort and right column, prospect page tiles ("Dynasty rookie rank #N · 2027 class · Superflex"),
  Scout hub tiles (Devy Lab / War Room / Draft prep: "dynasty rookie rank"), GM/Home Scout tile, War Room board order and
  sub line, Devy Lab footnote ("NFL draft projections are paused until expert mock drafts are out"). build_cfb still
  writes p.proj (unused by the app). Revisit when free expert mock drafts exist (spring); x54 maps NFL pick -> SF rookie slot.
- IG redesign (owner 2026-12-13, canvas "Hashmark Instagram redesign"; branch igredesign, merge into main was stopped by the
  session's safety check, waiting for the owner): scripts/ig/series.js = one cover layout per series (dark weekly calls, light
  proof/research, graphite injuries/devy, orange pins), inside slides (list/steps/text, 9 rows max, compact from 8), reel =
  slides in a 9:16 frame + end card (ffmpeg xfade), cover.jpg = padded cover, story frames. Feed = one series post a day as a
  reel shared to the feed: Sun proj (The Call), Mon tested (follower takes first, else next research topic; research.js),
  Tue receipts, Wed breakout + histreel (Throwback cover on the animated reel), Thu startem (edges + matchups + best lineup;
  lineup still saved for Tuesday), Fri injuries (Who's playing), Sat devy. coverOnly = keep reels2 animation, swap cover.
  Pins: kinds pin-start / pin-record / pin-how (single images, post by hand). STORYK in make.js (news, sunday, early, recap,
  streamers, spotlight, playoffs, lgrade, edges, matchups, lineup, twins, redraft, reportcard) = 1080x1920 story frames
  (publish.js posts each frame); race + call reels go to the Reels tab only (REEL_FEED 0). verify.js knows startem and
  story:<kind>. scripts/ig/FEED_PAUSED (on main) stops feed posts; stories run; delete it to resume. Test builds 2026-12-13:
  every series kind passed in Actions (test=1) on live data.
- Fun series (owner 2026-12-14 "schedule that"; scripts/ig/fun.js, series.js covers guess/weird/league, all feed reels):
  `guess` Thu 6:47 pm ET (Guess the career: retired QB/RB/WR/TE, rookie 1999+, last season <= tm.json last-1, 6+ seasons,
  top 40 career PPR per position, position rotates by week, key guess-<tm.json P index>; seasons 6 per slide, clues rookie
  season / college / teams, answer last; nflverse totals can differ from official by a few yards, caption says so),
  `weird` Sat 1:47 pm (Weird but true: data/weird.json from scripts/build_weird.py on pbp 1999+ in /tmp/hm_dl, topics
  nopass/fgonly/outgained/turnovers/scoredlost/nonqb, key weird-<id>; fumbles counted on pass/run plays only; non-QB passers
  = ids.csv position != QB with < 60 career attempts; add topics by extending the script and rerunning it), `league` 4th
  Monday via kind monthly (themes managers/draftday/groupchat in fun.js). No auto replies to the comments these ask for.
- IG fun ideas, owner review 2026-12-14 (mockups in the session only): NOT wanted: story stickers (poll/bracket/slider),
  playoff survival kit, horoscopes. BOOKMARKED for the offseason: "Rules to steal" (owner wants better rule recommendations
  first). Liked so far: Name the team, Finish the five, Rank the pain, Would you rather, Draft it back, One stat, Blind
  resume, Hot take court (needs new wording, not guilty/not guilty), $10 lineup, Mount Rushmore, Tell me without telling me,
  The trade you regret. One stat and Blind resume must rotate players every week (generated from tm.json, no repeats).
- Primetime spotlight (owner 2026-12-14 "build it all", first manual post Steelers at Jaguars MNF wk 14,
  marketing/instagram/primetime/): kind `prime` (scripts/ig/prime.js, series cover `prime`), clock daily 11:30/17:15/18:00 ET:
  next unposted game TODAY kicking off later (Thu/Mon/other weekdays from 4 pm, Sunday from 7 pm, any Saturday), key
  prime-<season>-<wk>-<away>-<home>. Slides: cover (regular-season series since 1999 + playoffs), head to head (records, each
  team at home, streak, average score), last 5 meetings, craziest meeting (facts() score: playoffs, OT, 55+ points, upset by
  spread_line, 5+ turnovers, 400 pass / 150 rush / 150 rec / 35 PPR; "most points" only when it is the series max), series
  records (biggest win, most points, best passing/rushing/receiving game since 2006), then and now (best PPR game per team
  since 2006 + tonight's top Sleeper PPR projection, healthy, 8+; post.verify checks only those current names), your call.
  Data bt/nfl/h2h.json.gz from scripts/build_h2h.py (nflverse games.csv + stats_player_week; codes OAK->LV, SD->LAC,
  STL->LA; h2h.yml Tue+Fri 9:40 via clock). nflverse player lines miss yards in old seasons (Corey Dillon 2000: 251 vs
  official 278), hence player records only from 2006 and the caption note. No city names (franchises moved): "at home".
  Test: IG_PRIME_NOW='{"date":"2026-12-17","hm":"17:00"}' IG_TEST=1 IG_STATE=/dev/null node scripts/ig/make.js prime <dir>.
- Fan series set 2 (owner 2026-12-14 "build it all"; scripts/ig/fun2.js, covers via series.js C.gen; all feed reels):
  weekly nameteam Tue 8:15 pm ET (team-seasons 2006+ with 13+ wins / 30+ ppg / title / 2 or fewer wins, results from
  bt/nfl/h2h.json.gz, offense rows from tm.json), onestat Wed 1:30 pm (top-25 single-season marks 2006+, stat rotates by
  week), truth Fri 12:30 pm ("Truth or trash", 🔥/🗑️: previews the topic Monday's tested posts next (TAKES by asks.js /
  research.js id, keys ask-/research-), else TBANK), blind Sat 10:30 am (same-position pair, rookie 2006+, retired,
  first three seasons within 25%, careers 1.6x+ apart; yards rounded "about"; no player reused), five Sun 9 pm (LISTS
  2006+, one of #2-#4 hidden). Fan slot Tue 9:30 / Wed 7:30 / Sat 9 pm: FMT rotation wyr, whohad, pain, nameyear,
  rushmore (32 teams + positions), twotruths, confess, bestfive, sentence, budget, unpopular, draftback (players.csv
  draft picks, all first-round QB-TE, split slides when 10+), tellme (once); index = number of fan keys posted. Every
  prompt keyed (no repeats). make.js ONCE guard: guess/weird/nameteam/onestat/truth/blind/five/fan skip when a key of
  that series was posted in the last 12 h (retries would otherwise post the next item). Test a format directly:
  IG_TEST=1 IG_STATE=/dev/null node scripts/ig/make.js fan-<fmt> <dir>. Rate the trade (real archive trades) not built yet.
- Comment games (owner 2026-12-14: "I will handle replies on my own, you handle the rest. If someone wins a guess, notify me"):
  NO automatic replies, likes or DMs. Posts with a game (post.json `game`: guess/onestat/five {type name, ans}, nameteam
  {teamyear}, nameyear {year}, prime {score: a,h,day,time}, blind/whohad/twotruths/wyr {pick}, truth {vote}, pain {order})
  are registered by auto.sh in private state.games with the media id. scripts/ig/winners.js (ig-winners.yml, hourly :08 via
  clock.py; test=1 prints counts only; seed input registers a post made outside auto.sh, used for MNF PIT-JAX 2026-12-14):
  first correct comment for name/teamyear/year (full name, or last name alone/after a filler word), closest score posted
  before kickoff once sched.json is final (wrong winner last, then distance, a named right winner breaks ties), one vote
  per account for pick/vote/order (closed after 20 h, truth 48 h). Winner -> issue "Winner: <post>" (label ig-winner,
  assigned) with a MASKED handle, time and comment text (@mentions stripped); handles live only in private state
  (games[k].win, shout). Story story-winners daily 11:15 ET (story.js winners(): state.shout from the last 26 h, max 4;
  P.quiet: no STORYB64 in tests and no approval issue when a check fails). Truth tally (5+ votes) opens Monday's tested
  caption (make.js). Logs print counts only. Hand-approved posts (/post) are not registered.
- v226 (H-01, owner "fix h-01" from the UX audit 2026-12-16; branch h01, preview h01.hashmark-em1.pages.dev): the "numbers
  change after the screen loads" bug (audit: Roster -988.0 -> 23.1, Waivers -11.5 -> 34.1) was v99's count-up, not the
  model: m99Nums animated every .num/.tb/.hxlab/.hdh from 0 on first view and "ticked" from the last number stored under a
  key without the league, so rows painted 0.0 and climbed (caught at ~65% mid-count) or passed through other rows'
  values. H-02's award numbers (145.4 -> 155.2, each 93.7% of final) were the same count-up caught mid-way. Now
  (`NUM226`): no count-up from 0 anywhere; only .stbig/.hdsc/.hdwp tick between two real values of the same number in the
  same league, never across a sign change. Guard on hmProj (QB-TE): m < 0 -> 0, > 60 or not a number -> null; both file
  er183 "proj226". Real data 2026-12-16: hmProj 0.0-23.8, guard never fires. scripts/qa/h01_flicker.js (qa-script;
  NAMES=dump prints first/last text of Home): records #view at every redraw for 8 s; live before: Roster 21 lines
  changed + 4 impossible, Players 40 + 1; preview after: 0 / 0 (Home cards that appear when history loads are
  additions, not changes). qa-gate h01: 0 new issues.
- IG runners (2026-12-24): ubuntu-latest = ubuntu-26.04 has no ffmpeg; ig-auto/ig-story/ig-sunday/ig-launch install it
  when missing. Any new workflow that renders video needs the same step. Full open-items list: HANDOFF.md 2026-12-24
  (night) "Where everything stands".
- p233/v234/p235 (2026-12-29/30, branch fix233): Guillotine guess only before playoff_week_start (LS hm_gl233);
  playoff weeks: BR234 brackets settle rounds from points and fill missing matchup_ids via an sj wrapper; stage pill +
  Playoff bracket card (Matchup, League); playoff_round_type 0 one week, 1 two-week final, 2 two weeks every round;
  toilet bowl (playoff_type 0) losers-bracket w = LOWER score; second week carries the lead (carry234); unit test
  scripts/qa/br234_unit.js; game-clock entries carry ESPN's week (last week's finals no longer mark next
  week final). QA: scripts/qa/diag_playoffs.js, diag_clock.js, shots_full.js.
- v236 (owner 2026-12-30): charts = cxFig/cxBars/cxLine (.build/v236.js): every chart needs a title
  with units, sub line, readout; colours --cx1/--cx2. Small tables open in pop236, not a stacked sheet. Sheet drag: one
  touchmove handler (#psheet.drag236). College season explorer cfb236. QA scripts/qa/v236_test.js.
- v237 (owner 2026-12-30): awData returns {po,stage,team,player,szn} for a finished playoff week
  (po237Data from BR234; po237Paths tells title games from placement games) or a guillotine league (gl237Data); pvLines
  follows the bracket. awCardFull is now `let`. QA scripts/qa/v237_test.js, diag_aw237.js, aw237_verify.js (raw Sleeper).
- v238 (owner 2026-12-30): playoff Wire = wx238Stories (WX238 makes awWeek return the playoff week while
  the older stories run; H2H tags dropped), guillotine = wx238Gl; Locker: analyze wrapper swaps in the settled BR234 bracket and sets
  season.st238 / final (st238, fin238); gl238Weeks = weeks before leftover lineups. QA scripts/qa/v238_test.js, diag_w238.js.
- v239 (branch devy239, waiting for owner approval): devy score = 100 x starter odds^.2 (prep239; old production score kept in p.prod as
  the dvOdds input), board = odds x PW239 weights (x60), needs = need239 (long-term value vs league average), draft plan = plan239
  (reach for a need only within 5% / 15% of the best player's value). A player the user moved counts for the spot he was given (wv uses x.br). Never read p.score as production. QA v239_test.js, v239_edge.js, diag_wr239.js.
- v229 (x55b, owner approved 2026-12-27): live player/team projections use LV229 lead/trail slopes; win chances keep v123
  via W.d229 removed in nc216. v230: game clock loads when live mode first selects a league (gc230, unforced calls: v130
  drops forced loadGameClock(true) outside LV130.run / user events). New QA: scripts/qa/v229_check.js, gc_diag.js.
## Owner's leagues
Sleeper username `jackdixon`. One keeper league: 8 keepers (6 regular + 2 taxi); taxi keepers must have 0-1 years of
experience and not have started in a lineup that season; no keeper pick cost. Co-manages one team with another owner.
- v183: crash reports. App posts script errors, failed promises, unknown pages and unused edge copies (max 6 per visit,
  each message once, live mode only except unknown pages; page name + message + stack, no user/league data, emails
  masked) via sendBeacon to https://data.hashmarkff.com/_e; the Worker stores one JSON per report in R2 err/<day>/.
  Old address forwarder (inline script at the top of <head>): *.github.io -> https://hashmarkff.com/?u=<saved user>#route;
  the new site stores ?u as hm_user (if none) and strips it. cf-deploy writes a plain 404.html and smoke-tests hashmarkff.com.
- Phase 1 finished (2026-12-05): shared Sleeper/ESPN copies are read from https://cdn.hashmarkff.com (R2 bucket
  hashmark-data on a public custom domain, CORS GET/HEAD, scripts/cf/r2_setup.sh): no Worker runs per read, so the
  Workers free limit (100k requests/day) no longer caps users; v182 maps to CDN182 and ages copies by Last-Modified
  (x-fetched still honoured). data.hashmarkff.com (Worker) now only takes crash reports (private bucket hashmark-errors,
  binding ERR) and serves old clients. Data files stay on Pages (static requests are free and unlimited; Direct Upload
  deploys are not "builds", only API rate limited), so the planned move of data/*.json to R2 was dropped.
  Cache rule: cdn responses showed cf-cache-status DYNAMIC (every read = an R2 read, 10M/month free); the API token
  can't edit cache rules ("Authentication error"), so the owner adds one in the dashboard (host cdn.hashmarkff.com,
  eligible for cache, edge TTL from Cache-Control); domain_check.sh prints the cdn cache status.
  Load test (scripts/load/launch.mjs, manual loadtest.yml, 8 runners): first visits 1,600 launches at 205/s, 0 errors,
  4.5 MB raw per launch (index.html 1.3 MB raw / 443 KB gz); returning phones 24,000 launches at 559/s (~2M/hour),
  0.02% errors (client timeouts), per-file p50 104-146 ms, no 5xx/429; spike of 4,800 launches in the same second:
  45% failed with ETIMEDOUT/ECONNREFUSED on the test machines (each opened ~10,800 new HTTP/1.1 connections at once;
  Cloudflare returned no error codes). Pages answered "/" with 200 on every revalidation (no 304), so every launch
  re-downloads index.html: Phase 3 (cache-first app shell or smaller build).
  Cache rule added by the owner (2026-12-05): cdn second request = HIT. Cloudflare's zone Browser Cache TTL (4 h) rewrites
  every cdn max-age to 14400 for browsers, so v182 always fetches cdn copies with cache:"no-cache" (revalidates; the edge
  answers from its cache, honouring the Worker's per-object max-age). scripts/cf/cdn_check.sh (cf-domain.yml) prints it.
- Phase 2 (2026-12-05, owner): dark is the default theme (hm_theme default "dark"; System/Light stay in the drawer).
  v184 demo = the owner's dynasty league, anonymised (scripts/build_demo.py, demo.yml every 15 min -> R2 demo/demo.json on
  cdn; not in git). League found by a sha256 fingerprint of an 18-letter slice of its name (name not in the repo); ids
  replaced (demo-you / duNN users, hmd<season> leagues, hmddN drafts, hmdtN transactions), invented team names, no
  avatars/metadata/notes; asserts no real id appears. Seat = best record (DEMO_SEAT=mine for the owner's team, which
  was 1-11). App: "Preview with a demo league" loads demo.json and runs connectSleeper("demo") with a fetch hook
  answering /user|/league|/draft calls from the file (DEMO184); shared data loads normally; hm_user is restored after
  (demo never saved as the user); LS hm_demo184 resumes the demo on reload; Huddle line "Demo league ... Use my league"
  (data-dm184out -> dm184Exit); m99Snap skipped in demo. Fallback when Sleeper or the file fails: the old built-in demo.
  QA: manual demo.yml run prints "DEMOB64 <gz base64>" in the log (artifacts can't be downloaded from the sandbox);
  scratchpad au/t184d.js with the mock Sleeper (backtest/perf/mockgen.py needs backtest/dl/ids.csv from dynastyprocess/data).
- v185 (owner): headings in sentence case (v140's h1/h2/h3 lowercase rule removed; write new headings in sentence case,
  feature names keep capitals: Trade Lab, Devy Lab, War Room, The Wire, Time Machine Draft). The brand stays lowercase:
  wordmark, tab title "hashmark" / "<Page> | hashmark", home-screen name (manifest + apple title). Tagline (owner pick):
  "Win the week. Build the dynasty." under the sign-in wordmark (.gtag185), <title>, meta description, manifest.
- v186: the sign-in screen is the landing page: hero (form) + "See what it does" -> feature cards whose proof lines read
  report.json live (projections weeks beaten, win-odds calibration bin nearest 75%, waiver pts vs managers), how it works,
  CTA, footer (Privacy/Terms -> legal, "Not affiliated with Sleeper or the NFL"). Gate background glow now orange.
  v187: Legal page = "Privacy and terms" (privacy policy dated LG187_DATE, terms, data sources, "Erase my data on this
  device": clears localStorage/sessionStorage/IndexedDB/caches/service worker, two taps). Keep the policy TRUE when adding
  anything that sends data to Hashmark's servers (today: only anonymous crash reports, kept 90 days via an R2 lifecycle
  rule set in edge-deploy.yml). Fonts self-hosted (fonts/: Inter + Space Grotesk variable woff2, OFL, no Google request).
  og.png (1200x630, scripts/brand/og.js) + Open Graph / Twitter tags + canonical. cf-deploy ships og.png and fonts/.
- p188: Huddle greeting uses LIVE.u.display_name first (hd135Name used the team owner string, which reads "A & B" on a
  co-owned team; found on the demo seat). Demo rosters drop co_owners. Brand assets: manual brand-shots.yml captures the
  live demo (scripts/brand/shots.js, 390x844 @3x; player pages open as a sheet over the previous page) and composes
  marketing/instagram/*.png + captions.txt (scripts/brand/ig.js; proof numbers read hashmarkff.com/data/report.json).
  Matchup header: "Proj X" and "Y% win chance" wrap as two pieces (.mx188w), they were cut to "83% win ch..." at 390px.
- v189 (owner: desktop "doesn't show as a slimmed down mobile version"; tabs stay Huddle/Team/GM/Scout): the desktop
  sidebar is rebuilt from the current HUBS (`sb189`; it was built before v90 renamed the hubs, so it showed Home/Overview/
  Updates); footer Locker + Privacy and terms. From 1180px (`DK189`) `dk189()` lays out #view (and any child div holding
  2+ cards, e.g. roster's .r160) as CSS columns: 2 columns, 3 from 1760px with 5+ cards; full width (column-span: all) for
  page titles, hero/move cards, tiles, chips/segments, kpis, .grid2, headings, paragraphs, rows, tables with 6+ columns or
  >560px, cards taller than 1.6 screens, and a card alone between full-width blocks. Cards never split (break-inside:
  avoid). Re-run after every render (+350 ms), on resize and when #view's children change. #view max 1320px.
- Contact address legal@hashmarkff.com (Cloudflare Email Routing -> owner's inbox): Privacy and terms page (Questions,
  Contact) and the landing footer.
- v190 (owner: framework for email sign-in, keep Sleeper-username login only): edge/auth.js (magic link + 6-digit code,
  hashed single-use codes, rate limits, HMAC session tokens, /auth/me GET/PUT/DELETE) routed by edge/worker.js but 404
  unless AUTH_ENABLED="1" with USERS KV + AUTH_SECRET + MAIL_KEY; tests `node edge/auth.test.mjs`; app client `AUTH190`
  (on:false) / `au190`. How to switch on + required privacy-policy changes: docs/email-signin.md.
- v191 (owner: sign-in screen lost the logo): brandMarks() ran only on render/shellPost, so a gate drawn later showed plain
  "Hashmark"; gateShow wrapper now calls brandMarks(gate); gate wordmark 46px (mark + lowercase hashmark).


## Security audit 2026-12-24 (owner: "full end to end security audit ... as if submitted to the App Store this week")
Findings + owner steps were given in chat. Code fixes (p227, edge, workflows, headers):
- Security headers: scripts/cf/csp.py (run by cf-deploy after dist/ is built) adds to `/*`: Content-Security-Policy with
  script-src = 'self' + SHA-256 hashes of the inline scripts in dist/index.html (computed after the __HM_BUILD__ stamp;
  the app has 2 inline scripts and NO inline event handlers - keep it that way: onclick=/onerror= attributes would be
  blocked), style-src 'unsafe-inline', img data:/blob:, connect-src self + api.sleeper.app + data./cdn.hashmarkff.com +
  site.api.espn.com + cloudflareinsights.com; frame-ancestors 'none', object-src 'none', base-uri 'self';
  X-Frame-Options DENY; HSTS 1 year + subdomains; COOP same-origin. A NEW HOST THE APP FETCHES MUST BE ADDED TO CONNECT
  in csp.py. Cloudflare Web Analytics is injected at the edge for browsers (static.cloudflareinsights.com beacon, not in
  the privacy policy): allowed in the CSP so nothing changed; owner to disable it or disclose it. Tested: built dist +
  local server with these headers: live-mode crawl of 37 routes (fake Sleeper, payloads in every user string) 0 errors,
  0 payloads ran; direct injection probe (img onerror, svg onload, appended <script>) blocked; demo + service worker +
  blob share images fine; crawl_live 40 pages, same 2 flags as before (#moves empty card, #wire big number).
- Worker: /_e and /_p limited per IP (10 / 60 a minute) and per instance (300 / 3000), in memory (approximate; the
  dashboard rate-limit rule is the hard limit); malformed %-paths -> 404 (was a crash); ?week= digits only.
- Dormant sign-in (edge/auth.js): session version in tokens + POST /auth/signout-all; malformed tokens -> 401; /auth/verify
  30 per IP per hour; Turnstile required on /auth/start when TURNSTILE_SECRET is set; magic-link nonce is hex (base64url
  could contain "-" and break the #signin-<email>-<nonce> link; the test failed ~40% of runs). docs/email-signin.md notes.
- App (p227): ESPN team codes escaped in gameday- links; news links open only if http(s) (build_news.py also drops
  others); Erase deletes the "hm" IndexedDB by name (Firefox). XSS test kit: scratchpad au/mkmock.py + xss*.js.
- Workflows: workflow_dispatch inputs / workflow_run branch names reach shell only through env vars (14 run lines in 12
  files); qa-gate and qa-script validate branch/script names. errors.yml step env merged (a second env: key would have
  silently dropped the Cloudflare credentials).
- QA under the CSP: Playwright 1.47/1.49 (pinned in workflows) implement waitForFunction with eval, which the CSP blocks
  ("Refused to evaluate a string as JavaScript"). crawl_live.js and dup_scan.js poll with page.evaluate instead
  (`waitFn`) so the gate still tests the real policy; the other diagnostic scripts open contexts with bypassCSP:true.
  New QA scripts against the live site: do the same (never waitForFunction). page.evaluate, addInitScript, route are
  fine (CDP, not subject to CSP). IG appdata.js checked against the CSP preview: works. scripts/qa/csp_diag.js prints
  console errors / violations / failed requests / mode for a site. gate_diff.py now FAILS when a scan printed no summary
  line (crashed): before, a crashed preview crawl counted as zero problems and the gate passed.
- Follow-ups (same day, owner "do everything that doesn't compromise the UI"): Worker RL_E/RL_P rate-limit bindings
  (wrangler.toml); data/secret workflows' push triggers main-only; cf-deploy never deploys production from a non-main
  ref (manual runs from a branch become previews named after it); qa-gate maps branch names to Cloudflare aliases
  (lowercase, non-alphanumerics -> "-", 28 chars); p228 forwarder carries the username in #hmu=<user>|<route>; privacy
  policy names Cloudflare Web Analytics (if it is turned off, remove that paragraph and the two csp.py entries).
- Repo: my old branch claude/festive-planck-liolqe reset to main (it carried the pre-Dec-13 history). 24 other branches
  still carry it (fix205-224p, cal216, dup216, hist-ctx, ig-v2, igreels, news217, perf202, probe221), incl. 11 commits
  authored with the owner's personal email: owner step to delete. Old GitHub Pages (jsdixon2.github.io/Hashmark) serves
  the WHOLE repo (CLAUDE.md, HANDOFF.md, bt/leagues.json.gz...): owner step to turn Pages off / make the repo private.
