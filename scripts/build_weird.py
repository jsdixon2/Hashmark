"""Weird but true (owner 2026-12-14): oddities from nflverse play-by-play 1999+ (regular season) -> data/weird.json.
Numbers only from pbp; each topic = cover (top row) + up to 5 rows. Run locally or in Actions with pbp in /tmp/hm_dl
(pbp_<year>.csv.gz, ids.csv from dynastyprocess). python3 scripts/build_weird.py"""
import pandas as pd,glob,json,os,datetime
DL=os.environ.get('HM_DL','/tmp/hm_dl')
NICK={'ARI':'Cardinals','ATL':'Falcons','BAL':'Ravens','BUF':'Bills','CAR':'Panthers','CHI':'Bears','CIN':'Bengals','CLE':'Browns','DAL':'Cowboys','DEN':'Broncos',
 'DET':'Lions','GB':'Packers','HOU':'Texans','IND':'Colts','JAX':'Jaguars','JAC':'Jaguars','KC':'Chiefs','LA':'Rams','LAR':'Rams','STL':'Rams','LAC':'Chargers','SD':'Chargers',
 'LV':'Raiders','OAK':'Raiders','MIA':'Dolphins','MIN':'Vikings','NE':'Patriots','NO':'Saints','NYG':'Giants','NYJ':'Jets','PHI':'Eagles','PIT':'Steelers',
 'SF':'49ers','SEA':'Seahawks','TB':'Buccaneers','TEN':'Titans','WAS':'Washington'}
cols=['game_id','season','week','season_type','posteam','defteam','home_team','away_team','home_score','away_score','play_type','passing_yards','pass_touchdown',
 'passer_player_id','passer_player_name','yards_gained','pass_attempt','complete_pass','field_goal_result','interception','fumble_lost']
R=[pd.read_csv(f,usecols=lambda c:c in cols,low_memory=False) for f in sorted(glob.glob(f'{DL}/pbp_*.csv.gz'))]
d=pd.concat(R);d=d[(d.season_type=='REG')&d.posteam.notna()]
ply=d[d.play_type.isin(['pass','run'])]
g=d.groupby(['game_id','posteam']).agg(season=('season','first'),week=('week','first'),opp=('defteam','first'),home=('home_team','first'),hs=('home_score','first'),as_=('away_score','first'),
  py=('passing_yards','sum'),att=('pass_attempt','sum'),cmp=('complete_pass','sum'),fg=('field_goal_result',lambda s:(s=='made').sum())  
  ).reset_index()
g=g.merge(ply.groupby(['game_id','posteam']).agg(yds=('yards_gained','sum'),ints=('interception','sum'),fum=('fumble_lost','sum')).reset_index(),on=['game_id','posteam'],how='left')
g['pts']=g.apply(lambda r:r.hs if r.posteam==r.home else r.as_,axis=1);g['opts']=g.apply(lambda r:r.as_ if r.posteam==r.home else r.hs,axis=1)
g=g.merge(g[['game_id','posteam','yds']].rename(columns={'posteam':'opp','yds':'oyds'}),on=['game_id','opp'],how='left')
g['to']=g.ints+g.fum
def where(r):return f"{NICK[r.posteam]} {'vs' if r.posteam==r.home else 'at'} {NICK[r.opp]}, {int(r.season)}"
def sc(r):return f"{int(r.pts)}–{int(r.opts)}"
def n0(x):return f"{int(round(x)):,}"
T=[]
w=g[g.pts>g.opts]
x=w.sort_values(['py','att']).head(5)
T.append({'id':'nopass','lead':'{0} · Week {1}','big':n0(x.iloc[0].cmp),'bigLab':'completions.','h':'They won.','sub':f"{int(x.iloc[0].cmp)} of {int(x.iloc[0].att)} passing for {n0(x.iloc[0].py)} yards. Final: {sc(x.iloc[0])}.",
  'list':'Wins with almost no passing','colA':'PASS YDS','colB':'SCORE','rows':[{'n':where(r),'m':f"{int(r.cmp)} of {int(r.att)} passing",'a':n0(r.py),'b':sc(r)} for r in x.itertuples()],'r0':x.iloc[0]})
x=w[(w.pts==3*w.fg)&(w.pts>0)].sort_values(['fg','pts'],ascending=False).head(5)
T.append({'id':'fgonly','lead':'{0} · Week {1}','big':n0(x.iloc[0].fg),'bigLab':'field goals.<br>No touchdowns.','h':'They won.','sub':f"Every point came off the kicker’s foot. Final: {sc(x.iloc[0])}.",
  'list':'Won without a touchdown','colA':'FGS','colB':'SCORE','rows':[{'n':where(r),'m':'all points from field goals','a':n0(r.fg),'b':sc(r)} for r in x.itertuples()],'r0':x.iloc[0]})
w2=w.assign(diff=w.oyds-w.yds);x=w2.sort_values('diff',ascending=False).head(5)
T.append({'id':'outgained','lead':'{0} · Week {1}','big':n0(x.iloc[0]['diff']),'bigLab':'more yards<br>for the other team.','h':'They still won.','sub':f"{n0(x.iloc[0].yds)} yards to {n0(x.iloc[0].oyds)}. Final: {sc(x.iloc[0])}.",
  'list':'Most outgained winners','colA':'OUTGAINED','colB':'SCORE','rows':[{'n':where(r),'m':f"{n0(r.yds)} yards to {n0(r.oyds)}",'a':n0(r.diff),'b':sc(r)} for r in x.itertuples()],'r0':x.iloc[0]})
x=w.sort_values(['to','opts'],ascending=[False,False]).head(5)
T.append({'id':'turnovers','lead':'{0} · Week {1}','big':n0(x.iloc[0].to),'bigLab':'turnovers.','h':'They won anyway.','sub':f"{int(x.iloc[0].ints)} interceptions, {int(x.iloc[0].fum)} lost fumble{'s' if x.iloc[0].fum!=1 else ''}. Final: {sc(x.iloc[0])}.",
  'list':'Most giveaways in a win','colA':'TURNOVERS','colB':'SCORE','rows':[{'n':where(r),'m':f"{int(r.ints)} INT · {int(r.fum)} lost fumble{'s' if r.fum!=1 else ''}",'a':n0(r.to),'b':sc(r)} for r in x.itertuples()],'r0':x.iloc[0]})
l=g[g.pts<g.opts];x=l.sort_values('pts',ascending=False).head(5)
T.append({'id':'scoredlost','lead':'{0} · Week {1}','big':n0(x.iloc[0].pts),'bigLab':'points scored.','h':'They lost.','sub':f"Final: {sc(x.iloc[0])}.",
  'list':'Most points in a loss','colA':'POINTS','colB':'SCORE','rows':[{'n':where(r),'m':f"lost by {int(r.opts-r.pts)}",'a':n0(r.pts),'b':sc(r)} for r in x.itertuples()],'r0':x.iloc[0]})
ids=pd.read_csv(f'{DL}/ids.csv',usecols=['gsis_id','name','position'],dtype=str).dropna(subset=['gsis_id']).drop_duplicates('gsis_id')
p=d[(d.pass_touchdown==1)&d.passer_player_id.notna()].merge(ids,left_on='passer_player_id',right_on='gsis_id',how='left')
p=p[p.position.notna()&(p.position!='QB')]
c=p.groupby(['gsis_id','name','position']).agg(td=('pass_touchdown','size'),att=('pass_attempt','size')).reset_index()
at=d[d.passer_player_id.isin(c.gsis_id)&(d.pass_attempt==1)].groupby('passer_player_id').size()
c['att']=c.gsis_id.map(at);c=c[c.att<60].sort_values(['td','att'],ascending=[False,True]).head(5);c0=c.iloc[0]
POS={'RB':'running back','WR':'wide receiver','TE':'tight end','K':'kicker','P':'punter'}
T.append({'id':'nonqb','lead':'Trick plays since 1999','big':n0(c0.td),'bigLab':'touchdown<br>passes.','h':c0['name'],'sub':f"A {POS.get(c0.position,c0.position.lower())}, with {n0(c0.td)} touchdown passes.",
  'list':'Most TD passes by a non-quarterback','colA':'TD PASSES','rows':[{'n':r.name,'m':POS.get(r.position,r.position.lower()),'a':n0(r.td)} for r in c.itertuples()]})
out=[]
for t in T:
  r0=t.pop('r0',None)
  if r0 is not None:t['lead']=f"Week {int(r0.week)}, {int(r0.season)} · {where(r0).split(',')[0]}"
  out.append(t)
for t in out:print(t['id'],t['lead'],t['big'],t['sub']);[print('   ',r) for r in t['rows']]
json.dump({'built':datetime.datetime.now(datetime.UTC).strftime('%Y-%m-%dT%H:%MZ'),'src':'nflverse play-by-play, regular season 1999+','T':out},open('data/weird.json','w'),indent=0)
