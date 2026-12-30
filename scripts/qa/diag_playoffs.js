// Playoff-week shape of a Sleeper user's leagues (numbers only): matchup_id coverage, brackets, settings.
// Usage: HM_USER=<username> node scripts/qa/diag_playoffs.js
const U=process.env.HM_USER||'jackdixon',A='https://api.sleeper.app/v1';
const j=async u=>{const r=await fetch(A+u);return r.ok?r.json():null;};
(async()=>{const st=await j('/state/nfl');const user=await j('/user/'+U);const lg=await j(`/user/${user.user_id}/leagues/nfl/${st.league_season}`);
 console.log('state week',st.week,'display',st.display_week,'season_type',st.season_type);
 for(const [i,l] of (lg||[]).entries()){const s=l.settings||{};const rs=await j(`/league/${l.league_id}/rosters`);const me=(rs||[]).find(r=>r.owner_id===user.user_id||(r.co_owners||[]).includes(user.user_id));
  const out={i,type:s.type,status:l.status,teams:l.total_rosters,pws:s.playoff_week_start,pteams:s.playoff_teams,rtype:s.playoff_round_type,ptype:s.playoff_type,last:s.last_scored_leg,leg:s.leg,me:me&&me.roster_id};
  for(const w of [st.week-1,st.week]){const mu=await j(`/league/${l.league_id}/matchups/${w}`)||[];out['w'+w]={n:mu.length,withId:mu.filter(m=>m.matchup_id!=null).length,mine:me?(mu.find(m=>m.roster_id===me.roster_id)||{}).matchup_id:null,pts:mu.filter(m=>m.points>0).length};}
  for(const b of ['winners_bracket','losers_bracket']){const br=await j(`/league/${l.league_id}/${b}`)||[];out[b]=br.map(x=>[x.r,x.m,x.t1,x.t2,x.w,x.l,x.p,x.t1_from?Object.keys(x.t1_from).join('')+Object.values(x.t1_from).join(''):'',x.t2_from?Object.keys(x.t2_from).join('')+Object.values(x.t2_from).join(''):''].join(':'));}
  console.log(JSON.stringify(out));}
})();
