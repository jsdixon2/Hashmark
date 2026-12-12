// Offseason dry run for v193: do real Sleeper objects carry the fields the renewal logic reads? Numbers/fields only.
// state: league_season / league_create_season; last season's leagues: status (expect "complete"); this season's leagues:
// previous_league_id pointing at last season's league ids (the link rn193Check matches on), status values.
const API='https://api.sleeper.app/v1',U=process.env.HM_USER||'jackdixon';
const j=async u=>{const r=await fetch(u);return r.ok?r.json():null;};
(async()=>{const st=await j(API+'/state/nfl');console.log('STATE',JSON.stringify({season:st.season,league_season:st.league_season,league_create_season:st.league_create_season,season_type:st.season_type,week:st.week,display_week:st.display_week}));
 const u=await j(API+'/user/'+U);const cur=+st.league_season;
 for(const y of [cur-1,cur,cur+1]){const L=await j(`${API}/user/${u.user_id}/leagues/nfl/${y}`)||[];
  console.log('SEASON',y,'leagues',L.length,'status',JSON.stringify(L.reduce((a,l)=>(a[l.status]=(a[l.status]||0)+1,a),{})),'types',JSON.stringify(L.reduce((a,l)=>{const t=(l.settings||{}).type;a[t]=(a[t]||0)+1;return a;},{})),'with previous_league_id',L.filter(l=>l.previous_league_id&&l.previous_league_id!=='0').length);
  if(y===cur){const prev=await j(`${API}/user/${u.user_id}/leagues/nfl/${cur-1}`)||[];const ids=new Set(prev.map(l=>l.league_id));
   console.log('LINK this season -> last season ids matched',L.filter(l=>ids.has(l.previous_league_id)).length,'of',L.length);
   for(const l of L.filter(l=>l.previous_league_id&&l.previous_league_id!=='0')){const p=await j(API+'/league/'+l.previous_league_id);console.log('  prev league status',p&&p.status,'season',p&&p.season,'type',(l.settings||{}).type,'trade_deadline',(l.settings||{}).trade_deadline,'disable_trades',(l.settings||{}).disable_trades);}}}})();
