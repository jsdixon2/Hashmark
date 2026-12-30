// For each league in its playoffs: bracket rounds with each team's points in the round's weeks (numbers only).
const U=process.env.HM_USER||'jackdixon',A='https://api.sleeper.app/v1';
const j=async u=>{const r=await fetch(A+u);return r.ok?r.json():null;};
(async()=>{const st=await j('/state/nfl');const user=await j('/user/'+U);const lg=await j(`/user/${user.user_id}/leagues/nfl/${st.league_season}`);
 for(const [i,l] of (lg||[]).entries()){const s=l.settings||{};if(!s.playoff_week_start)continue;const pw=s.playoff_week_start;
  const P={};for(let w=pw;w<=17;w++){const mu=await j(`/league/${l.league_id}/matchups/${w}`)||[];P[w]={};for(const m of mu)P[w][m.roster_id]=[m.points||0,m.matchup_id];}
  console.log('L',i,'pws',pw,'rtype',s.playoff_round_type,'ptype',s.playoff_type,'pteams',s.playoff_teams);
  for(const b of ['winners_bracket','losers_bracket']){for(const x of (await j(`/league/${l.league_id}/${b}`))||[]){
    const row=[b[0],'r'+x.r,'m'+x.m,'p'+(x.p||''),'t1',x.t1,'t2',x.t2,'w',x.w,'l',x.l];
    for(let w=pw;w<=17;w++){const a=(P[w]||{})[x.t1],c=(P[w]||{})[x.t2];if(a||c)row.push(`w${w}:${a?a[0]:'-'}/${c?c[0]:'-'}(${a?a[1]:''},${c?c[1]:''})`);}
    console.log(row.join(' '));}}}
})();
