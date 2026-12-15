"""Head-to-head archive for the IG primetime spotlight (owner 2026-12-14) -> bt/nfl/h2h.json.gz (not deployed).
Every finished game since 1999 (nflverse games.csv, regular season + playoffs) grouped by franchise pair, with the top
passer / rusher / receiver / PPR line per team from nflverse stats_player_week (player lines can differ from official box
scores by a few yards in older seasons: the post says so). Codes normalised to today's franchise (OAK->LV, SD->LAC, STL->LA).
Run: python3 scripts/build_h2h.py (downloads to /tmp/hm_dl; HM_DL overrides)."""
import csv, gzip, io, json, os, urllib.request, datetime
DL = os.environ.get('HM_DL', '/tmp/hm_dl'); os.makedirs(DL, exist_ok=True)
GAMES = "https://raw.githubusercontent.com/nflverse/nfldata/master/data/games.csv"
WEEK = "https://github.com/nflverse/nflverse-data/releases/download/stats_player/stats_player_week_{}.csv"
FR = {'OAK': 'LV', 'SD': 'LAC', 'STL': 'LA', 'LAR': 'LA', 'JAC': 'JAX'}
fr = lambda t: FR.get(t, t)
def fetch(url, path, fresh=False):
    if fresh or not os.path.exists(path) or os.path.getsize(path) < 1000:
        with urllib.request.urlopen(url, timeout=120) as r: open(path, 'wb').write(r.read())
    return path
def num(x):
    try: return float(x)
    except: return 0.0
cur = datetime.date.today().year if datetime.date.today().month >= 8 else datetime.date.today().year - 1
G = {}
for r in csv.DictReader(open(fetch(GAMES, f'{DL}/games.csv', fresh=True))):
    if not r['home_score'] or int(r['season']) < 1999: continue
    G[r['game_id']] = r
L = {}  # game_id -> team -> lines
for y in range(1999, cur + 1):
    try: p = fetch(WEEK.format(y), f'{DL}/pw_{y}.csv', fresh=(y == cur))
    except Exception as e: print('skip', y, e); continue
    for r in csv.DictReader(open(p)):
        gid = r.get('game_id');
        if gid not in G: continue
        t = fr(r['team']); d = L.setdefault(gid, {}).setdefault(t, {'pa': None, 'ru': None, 're': None, 'fp': None, 'to': 0})
        nm = r['player_display_name']; pos = r['position']
        py, ry, wy, pp = num(r['passing_yards']), num(r['rushing_yards']), num(r['receiving_yards']), num(r['fantasy_points_ppr'])
        d['to'] += int(num(r['passing_interceptions']) + num(r.get('fumbles_lost_total') or 0))
        if pos == 'QB' or num(r['attempts']) >= 10:
            if d['pa'] is None or py > d['pa'][3]: d['pa'] = [nm, int(num(r['completions'])), int(num(r['attempts'])), int(py), int(num(r['passing_tds'])), int(num(r['passing_interceptions']))]
        if num(r['carries']) > 0 and (d['ru'] is None or ry > d['ru'][2]): d['ru'] = [nm, int(num(r['carries'])), int(ry), int(num(r['rushing_tds']))]
        if num(r['receptions']) > 0 and (d['re'] is None or wy > d['re'][2]): d['re'] = [nm, int(num(r['receptions'])), int(wy), int(num(r['receiving_tds']))]
        if pos in ('QB', 'RB', 'WR', 'TE', 'FB') and (d['fp'] is None or pp > d['fp'][2]): d['fp'] = [nm, pos, round(pp, 1)]
P = {}
for gid, r in G.items():
    a, h = fr(r['away_team']), fr(r['home_team'])
    k = '|'.join(sorted([a, h])); ln = L.get(gid, {})
    P.setdefault(k, []).append({'id': gid, 's': int(r['season']), 'w': int(r['week']), 't': r['game_type'], 'd': r['gameday'],
        'a': a, 'h': h, 'as': int(r['away_score']), 'hs': int(r['home_score']), 'ot': r['overtime'] == '1', 'loc': r['location'],
        'sp': num(r['spread_line']) if r['spread_line'] else None, 'wd': r['weekday'], 'gt': r['gametime'],
        'x': {t: ln[t] for t in (a, h) if t in ln}})
for k in P: P[k].sort(key=lambda g: g['d'])
json.dump({'built': datetime.datetime.now(datetime.UTC).strftime('%Y-%m-%dT%H:%MZ'), 'src': 'nflverse games + stats_player_week, 1999+',
           'P': P}, gzip.open('bt/nfl/h2h.json.gz', 'wt'), separators=(',', ':'))
print('pairs', len(P), 'games', sum(len(v) for v in P.values()), 'size', os.path.getsize('bt/nfl/h2h.json.gz'))
