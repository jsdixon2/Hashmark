#!/usr/bin/env bash
# One automated Instagram slot: build the post, re-check it, then publish it (all checks pass and IG_AUTO is not "0")
# or hold it for the owner as an approval issue. Breaking news that fails a check is skipped quietly (it is retried
# next hour, e.g. once a second outlet confirms). State (what was posted, posts per day) lives in the private R2 bucket.
set -uo pipefail
reel_ready(){ command -v ffmpeg >/dev/null || sudo apt-get -qq install -y ffmpeg >/dev/null 2>&1; }
KIND="${1:-auto}"; OUT=/tmp/ig; mkdir -p $OUT; export IG_STATE=/tmp/ig-state.json
if [ "$KIND" = auto ]; then case $(date -u +%w) in 0) KIND=proj;; 1) KIND=playoffs;; 2) KIND=receipts;; 3) KIND=breakout;; 4) KIND=matchups;; 5) KIND=research;; 6) KIND=edges;; *) echo "no feed post today"; exit 0;; esac; fi
W="npx -y wrangler@3.114.0"
$W r2 object get hashmark-private/ig/state.json --file $IG_STATE >/dev/null 2>&1 || echo '{}' > $IG_STATE
# Feed pause (owner 2026-12-13, redesign): while scripts/ig/FEED_PAUSED exists, feed posts are not built; stories and
# Sunday snapshots keep running. Test runs ignore it.
if [ -f scripts/ig/FEED_PAUSED ] && [ "${IG_TEST:-}" != 1 ]; then case "$KIND" in story*|baseline|snap|takes) ;; *) echo "feed paused (scripts/ig/FEED_PAUSED): $KIND not built"; exit 0;; esac; fi
if [ "$KIND" = takes ]; then   # comments on recent posts -> "Takes to test" issue (text only, no usernames); the owner picks one to test
  bash scripts/ig/token.sh && source <(grep '^IG_TOKEN=' "$GITHUB_ENV" | tail -1 | sed 's/^/export /')
  node scripts/ig/publish.js comments 14 > /tmp/takes.json || { echo "could not read comments (the token may need the instagram_manage_comments permission)"; exit 1; }
  python3 - <<'PY' > /tmp/takes.md
import json;C=json.load(open('/tmp/takes.json'));E=[c for c in C if c.get('err')];C=[c for c in C if c.get('text')]
C.sort(key=lambda c:(-c['likes'],c['t']),reverse=False)
print(f"Comments on @hashmark_ff posts from the last 14 days ({len(C)}). Pick a take and ask Claude to test it; the result goes into scripts/ig/asks.js and posts on a Monday.\n")
for c in C:print(f"- {c['text'].replace(chr(10),' ')[:300]}  \n  <sub>{c['t'][:10]} · {c['likes']} likes · on [{c['postcap'] or 'post'}]({c['post']})</sub>")
if not C:print("_No comments yet._")
if E:print(f"\n{len(E)} posts could not be read: {E[0]['err'][:200]}")
PY
  gh label create ig-takes --color E85A0C --description "Follower takes to test" --force >/dev/null
  n=$(gh issue list --label ig-takes --state open --limit 1 --json number -q '.[0].number')
  if [ -n "$n" ]; then gh issue edit "$n" --body-file /tmp/takes.md >/dev/null; else gh issue create --title "Takes to test" --label ig-takes --assignee "$GITHUB_REPOSITORY_OWNER" --body-file /tmp/takes.md >/dev/null; fi
  cat /tmp/takes.md; exit 0
fi
case "$KIND" in sunday|early|recap|baseline|snap|story-late)   # Sunday kinds: cheap time/schedule gate before any browser work
  node scripts/ig/sunday.js gate "$KIND" || [ "${IG_FORCE:-}" = 1 ] || exit 0
  export IG_SNAPS=/tmp/ig-snaps.json; $W r2 object get hashmark-private/ig/snaps.json --file $IG_SNAPS >/dev/null 2>&1 || echo '{}' > $IG_SNAPS;;
esac
if [ "$KIND" = recap ]; then IG_DRY=1 node scripts/ig/make.js recap $OUT || exit 1; python3 -c "import json,sys;sys.exit(0 if json.load(open('$OUT/post.json')).get('dry') else 1)" || { echo "no recap due"; exit 0; }; fi
if [ "$KIND" = news ]; then   # cheap pass first: no browser unless there is a candidate
  IG_DRY=1 node scripts/ig/make.js news $OUT || exit 1
  python3 -c "import json,sys;d=json.load(open('$OUT/post.json'));sys.exit(0 if d.get('dry') else 1)" || { echo "no breaking news"; exit 0; }
  python3 -c "import json,sys;d=json.load(open('$OUT/post.json'));sys.exit(0 if d.get('ok') else 1)" || { echo "news candidate held back:"; cat $OUT/post.json; [ "${IG_TEST:-}" = 1 ] || exit 0; }
fi
npx playwright install --with-deps chromium >/dev/null 2>&1
case "$KIND" in sunday|early|baseline|snap|injuries|lineup|startem|story-lineup) export IG_FRESH=1;; esac
case "$KIND" in lineup|startem|story-lineup) export IG_KD=1;; esac
case "$KIND" in devy) export IG_DEVY=1;; esac
case "$KIND" in story-late|story-history|story-askprompt|story-winners) ;; proj|edges|breakout|matchups|streamers|playoffs|injuries|lineup|startem|spotlight|devy|sunday|early|baseline|snap|story*) export IG_APPDATA=/tmp/appdata.json IG_FRESH=1; node scripts/ig/appdata.js $IG_APPDATA || case "$KIND" in story*) echo "app numbers unavailable: story falls back";; *) exit 1;; esac;; esac
case "$KIND" in nameteam|onestat|truth|blind|five|fan|fan-*|prime|weird|league|monthly|race|histreel|call|research|ask|recordreel|proj|edges|breakout|matchups|playoffs|streamers|lineup|startem|tested|injuries|receipts|devy|auto) reel_ready;; esac
case "$KIND" in story*) node scripts/ig/story.js "$KIND" $OUT || exit 1;; *) node scripts/ig/make.js "$KIND" $OUT || exit 1;; esac
# Sunday snapshots: store this run's projections + statuses for the movers slide and the slate recaps
SNAP=$(python3 -c "import json;print(' '.join(json.load(open('$OUT/post.json')).get('snap') or []))")
save_snap(){ [ -n "$SNAP" ] && [ -f "${IG_APPDATA:-/x}" ] || return 0
  if [ "${IG_TEST:-}" = 1 ] && [ "${IG_SNAPWRITE:-}" != 1 ]; then echo "test: would save snapshot $SNAP"; return 0; fi
  $W r2 object get hashmark-private/ig/snaps.json --file $IG_SNAPS >/dev/null 2>&1 || true
  python3 - "$SNAP" <<'PY'
import json,sys,os,datetime;slots=sys.argv[1].split();p=os.environ['IG_SNAPS']
try:S=json.load(open(p))
except Exception:S={}
d=json.load(open(os.environ['IG_APPDATA']));k=f"{d['season']}-{d['week']}"
proj={x['id']:[x['hm'],x['sl'],x['lo'],x['hi'],int(x['out']),x['team'],x['pos'],x['name']] for x in d.get('projAll') or []}
snap={'t':d['built'],'proj':proj,'status':d.get('status') or {}}
if not proj: sys.exit('no projections to save')
for s in slots: S.setdefault(k,{})[s]=snap
for old in sorted(S)[:-2]: S.pop(old)
json.dump(S,open(p,'w'),separators=(',',':'));print('saved snapshot',k,slots,len(proj),'players')
PY
  $W r2 object put hashmark-private/ig/snaps.json --file $IG_SNAPS --content-type application/json >/dev/null 2>&1 && echo "snapshot stored"; }
python3 -c "import json,sys;d=json.load(open('$OUT/post.json'));sys.exit(1 if d.get('none') else 0)" || { save_snap; exit 0; }
python3 -c "import json,sys;d=json.load(open('$OUT/post.json'));s=json.load(open('$IG_STATE'));sys.exit(1 if d.get('key') in (s.get('posted') or {}) else 0)" 2>/dev/null || { echo "already posted: nothing to do"; [ "${IG_TEST:-}" = 1 ] || exit 0; }
# every player a forward-looking post names must be active and projected on Sleeper right now (owner 2026-12-08)
node scripts/ig/verify.js "$KIND" $OUT || echo "verify step failed to run"
if [ "${IG_TEST:-}" = 1 ]; then python3 -c "import json;d=json.load(open('$OUT/post.json'));print(d['title'],'| ok' if d['ok'] else '| REVIEW');[print(' ','OK ' if c['ok'] else 'NO ',c['msg']) for c in d['checks']];print(d['caption'])"; save_snap
  if [ "${IG_REELS:-0}" = 1 ] && [ -f $OUT/1.html ] && ! grep -q '"story": *true' $OUT/post.json; then reel_ready; node scripts/ig/reel.js $OUT || echo "reel build failed"; fi; exit 0; fi
# reel-only posts (race, histreel, call, research, ask): upload the video + cover, publish to the feed and Reels, record the key
if python3 -c "import json,sys;sys.exit(0 if json.load(open('$OUT/post.json')).get('reel') else 1)"; then
  RK=$(python3 -c "import json;d=json.load(open('$OUT/post.json'));print(d['key'] if d['ok'] else '')"); [ -z "$RK" ] && { echo "reel checks failed:"; python3 -c "import json;[print(' -',c['msg']) for c in json.load(open('$OUT/post.json'))['checks'] if not c['ok']]"; exit 1; }
  [ "${IG_AUTO:-1}" = 0 ] && { echo "IG_AUTO=0: reel not posted"; exit 0; }
  RID=$(date -u +%Y%m%d-%H%M)-reel
  $W r2 object put "hashmark-data/ig/$RID/reel.mp4" --file $OUT/reel.mp4 --content-type video/mp4 --cache-control "public, max-age=31536000, immutable" >/dev/null 2>&1
  $W r2 object put "hashmark-data/ig/$RID/cover.jpg" --file $OUT/cover.jpg --content-type image/jpeg --cache-control "public, max-age=31536000, immutable" >/dev/null 2>&1
  [ "$(curl -s -o /dev/null -w "%{http_code}" "https://cdn.hashmarkff.com/ig/$RID/reel.mp4")" = 200 ] || { echo "reel not served by the CDN"; exit 1; }
  python3 -c "import json;open('/tmp/reelcap.txt','w').write(json.load(open('$OUT/post.json'))['caption'])"
  bash scripts/ig/token.sh && source <(grep '^IG_TOKEN=' "$GITHUB_ENV" | tail -1 | sed 's/^/export /')
  cp $OUT/post.json /tmp/ig-reelpost.json
  rr=$(REEL_FEED=$(python3 -c "import json;print(0 if json.load(open('$OUT/post.json')).get('kind') in ('race','call') else 1)") node scripts/ig/publish.js reel "https://cdn.hashmarkff.com/ig/$RID/reel.mp4" /tmp/reelcap.txt "https://cdn.hashmarkff.com/ig/$RID/cover.jpg" 2>&1) || { echo "reel not posted: $rr"; exit 1; }
  link=$(echo "$rr" | tail -1 | python3 -c "import json,sys;print(json.load(sys.stdin).get('permalink',''))")
  $W r2 object get hashmark-private/ig/state.json --file $IG_STATE >/dev/null 2>&1 || true
  python3 - "$RK" "$link" "https://cdn.hashmarkff.com/ig/$RID/cover.jpg" "$(echo "$rr" | tail -1)" <<'PY'
import json,sys,time,datetime,zoneinfo;p='/tmp/ig-state.json'
try:s=json.load(open(p))
except Exception:s={}
try:mid=str(json.loads(sys.argv[4]).get('id',''))
except Exception:mid=''
s.setdefault('posted',{})[sys.argv[1]]={'t':int(time.time()),'url':sys.argv[2],'img':sys.argv[3],'id':mid};P=json.load(open('/tmp/ig-reelpost.json'))
# comment games (owner 2026-12-14): scripts/ig/winners.js reads the comments of posts with a game and picks winners
if P.get('game') and mid:s.setdefault('games',{})[sys.argv[1]]={**P['game'],'id':mid,'t':int(time.time()),'url':sys.argv[2],'title':P.get('title','')}
if P.get('hist'):s['hist']=(s.get('hist',[])+P['hist'])[-500:]
# list reels (owner 2026-12-11) replace carousels: keep what the Tuesday grades and no-repeat rules read
if P.get('names'):s['feednames']=(s.get('feednames',[])+[{'t':int(time.time()),'kind':P.get('kind'),'names':P['names']}])[-30:]
if P.get('devy'):s['devy']=(s.get('devy',[])+P['devy'])[-300:]
if P.get('picks'):s.setdefault('streamers',{})[sys.argv[1]]=P['picks']
if P.get('lineups'):lu=s.setdefault('lineups',{});lu[P['lineups']['key']]=P['lineups'];[lu.pop(x) for x in sorted(lu,key=lambda z:lu[z]['t'])[:-6]]
day=datetime.datetime.now(zoneinfo.ZoneInfo('America/New_York')).strftime('%Y-%m-%d');d=s.setdefault('day',{}).setdefault(day,{});d['posts']=d.get('posts',0)+1
json.dump(s,open(p,'w'))
PY
  $W r2 object put hashmark-private/ig/state.json --file $IG_STATE --content-type application/json >/dev/null 2>&1
  n=$(printf 'Reel posted automatically: %s\n\n![cover](https://cdn.hashmarkff.com/ig/%s/cover.jpg)\n' "$link" "$RID" | gh issue create --title "Posted: $(python3 -c "import json;print(json.load(open('$OUT/post.json'))['title'])")" --label ig-posted --body-file - | grep -o '[0-9]*$'); gh issue close "$n" >/dev/null
  echo "posted reel $RK $link"; exit 0
fi
read -r KEY KINDR OK NEWS <<<"$(python3 -c "import json;d=json.load(open('$OUT/post.json'));print(d['key'],d['kind'],int(d['ok']),int(d['news']))")"
ID=$(date -u +%Y%m%d-%H%M)-$KINDR; CHK=""
for f in $OUT/*.png; do
  $W r2 object put "hashmark-data/ig/$ID/$(basename $f)" --file "$f" --content-type image/png --cache-control "public, max-age=31536000, immutable" >/dev/null 2>&1
  got=$(curl -s -o /tmp/chk.png -w "%{http_code} %{content_type}" "https://cdn.hashmarkff.com/ig/$ID/$(basename $f)"); sz=$(stat -c %s /tmp/chk.png 2>/dev/null || echo 0)
  [ "$got" = "200 image/png" ] && [ "$sz" -gt 20000 ] || CHK="image $(basename $f) not served by the CDN ($got, $sz bytes)"
done
[ -n "$CHK" ] && OK=0 && python3 -c "import json;d=json.load(open('$OUT/post.json'));d['checks'].append({'ok':False,'msg':'''$CHK'''});d['ok']=False;json.dump(d,open('$OUT/post.json','w'))"
node scripts/ig/publish.js draft $OUT "https://cdn.hashmarkff.com/ig/$ID" > /tmp/body.md
CHECKS=$(python3 -c "import json;d=json.load(open('$OUT/post.json'));print('\n'.join(('- ✅ ' if c['ok'] else '- ❌ ')+c['msg'] for c in d['checks']))")
gh label create ig-draft --color E85A0C --description "Instagram post waiting for approval" --force >/dev/null
gh label create ig-posted --color 2DA44E --description "Posted to Instagram" --force >/dev/null
TITLE=$(python3 -c "import json;print(json.load(open('$OUT/post.json'))['title'])")
if [ "$OK" = 1 ] && [ "${IG_AUTO:-1}" != 0 ]; then
  bash scripts/ig/token.sh && source <(grep '^IG_TOKEN=' "$GITHUB_ENV" | tail -1 | sed 's/^/export /')
  if res=$(node scripts/ig/publish.js post /tmp/body.md 2>&1); then
    link=$(echo "$res" | tail -1 | python3 -c "import json,sys;print(json.load(sys.stdin).get('permalink',''))")
    $W r2 object get hashmark-private/ig/state.json --file $IG_STATE >/dev/null 2>&1 || true   # re-read: another run may have written since
    python3 - "$KEY" "$NEWS" "$link" "https://cdn.hashmarkff.com/ig/$ID/1.png" "$OUT/post.json" "$(echo "$res" | tail -1)" <<'PY'
import json,sys,time,datetime,zoneinfo;k,news,link,img,pj=sys.argv[1],sys.argv[2]=='1',sys.argv[3],sys.argv[4],sys.argv[5];p='/tmp/ig-state.json'
try:s=json.load(open(p))
except Exception:s={}
try:mid=str(json.loads(sys.argv[6]).get('id',''))
except Exception:mid=''
post=json.load(open(pj));day=datetime.datetime.now(zoneinfo.ZoneInfo('America/New_York')).strftime('%Y-%m-%d')
s.setdefault('posted',{})[k]={'t':int(time.time()),'url':link,'img':img,'story':bool(post.get('story')),'id':mid};
if post.get('game') and mid and not post.get('story'):s.setdefault('games',{})[k]={**post['game'],'id':mid,'t':int(time.time()),'url':link,'title':post.get('title','')}
d=s.setdefault('day',{}).setdefault(day,{});d['posts']=d.get('posts',0)+1
if news:d['news']=d.get('news',0)+1
if post.get('story'):d['stories']=d.get('stories',0)+1
if post.get('story') and post.get('type'):d.setdefault('types',[]).append(post['type'])
if post.get('story') and post.get('names'):s['storynames']=(s.get('storynames',[])+[{'t':int(time.time()),'type':post['type'],'names':post['names']}])[-60:]
if not post.get('story') and post.get('names'):s['feednames']=(s.get('feednames',[])+[{'t':int(time.time()),'kind':post.get('kind'),'names':post['names']}])[-30:]
if post.get('spot'):s['spot']=post['spot']
if post.get('picks'):s.setdefault('streamers',{})[k]=post['picks']
if post.get('devy'):s['devy']=(s.get('devy',[])+post['devy'])[-300:]
if post.get('calls'):
  import datetime as _d,zoneinfo as _z;_k=_d.datetime.now(_z.ZoneInfo('America/New_York')).strftime('%Y-%m-%d');_c=s.setdefault('calls',{});_c[_k]=(_c.get(_k,[])+post['calls'])[-40:]
  for _o in sorted(_c)[:-4]:_c.pop(_o,None)
if post.get('twins'):s['twins']=(s.get('twins',[])+post['twins'])[-100:]
if post.get('hist'):s['hist']=(s.get('hist',[])+post['hist'])[-500:]
if post.get('nflpicks'):np_=s.setdefault('nflpicks',{});np_[k]=post['nflpicks'];[np_.pop(x) for x in sorted(np_,key=lambda z:np_[z]['t'])[:-20]]
if post.get('lineups'):lu=s.setdefault('lineups',{});lu[post['lineups']['key']]=post['lineups'];[lu.pop(x) for x in sorted(lu,key=lambda z:lu[z]['t'])[:-6]]
if post.get('lrecord'):s['lrecord']=post['lrecord']
if post.get('lswap'):lu=s.setdefault('lineups',{});lk=post['lswap']['key'];lu[lk]=lu.get(lk) or {};lu[lk].setdefault('swaps',{});[lu[lk]['swaps'].setdefault(w,{}).update(v) for w,v in post['lswap']['swaps'].items()];lu[lk].setdefault('proj',{}).update(post['lswap'].get('proj',{}))
if post.get('announced'):a=s.setdefault('announced',{});a[day]=sorted(set(a.get(day,[]))|set(post['announced']));[a.pop(x) for x in sorted(a)[:-3]]
json.dump(s,open(p,'w'))
PY
    $W r2 object put hashmark-private/ig/state.json --file $IG_STATE --content-type application/json >/dev/null 2>&1
    STORY=$(python3 -c "import json;print(int(bool(json.load(open('$OUT/post.json')).get('story'))))")
    if [ "$KINDR" != story ] && [ "$STORY" != 1 ]; then n=$(printf '%s\n\n**Checks**\n%s\n\nPosted automatically: %s\n' "$(sed '/^To post it/d' /tmp/body.md)" "$CHECKS" "$link" | gh issue create --title "Posted: $TITLE" --label ig-posted --body-file - | grep -o '[0-9]*$')
    gh issue close "$n" >/dev/null; fi; echo "posted $KEY $link"
    # Reel of the same carousel (Reels tab only); never blocks or undoes the post
    if [ "$KINDR" != story ] && [ -f $OUT/1.html ] && [ "${IG_REELS:-0}" = 1 ]; then
      reel_ready; if node scripts/ig/reel.js $OUT && $W r2 object put "hashmark-data/ig/$ID/reel.mp4" --file $OUT/reel.mp4 --content-type video/mp4 --cache-control "public, max-age=31536000, immutable" >/dev/null 2>&1; then
        python3 -c "import json;open('/tmp/reelcap.txt','w').write(json.load(open('$OUT/post.json'))['caption'])"
        code=$(curl -s -o /dev/null -w "%{http_code}" "https://cdn.hashmarkff.com/ig/$ID/reel.mp4"); COV=""
        if [ -f $OUT/cover.jpg ] && $W r2 object put "hashmark-data/ig/$ID/cover.jpg" --file $OUT/cover.jpg --content-type image/jpeg --cache-control "public, max-age=31536000, immutable" >/dev/null 2>&1 \
          && [ "$(curl -s -o /dev/null -w "%{http_code}" "https://cdn.hashmarkff.com/ig/$ID/cover.jpg")" = 200 ]; then COV="https://cdn.hashmarkff.com/ig/$ID/cover.jpg"; fi
        if [ "$code" = 200 ] && { rr=$(node scripts/ig/publish.js reel "https://cdn.hashmarkff.com/ig/$ID/reel.mp4" /tmp/reelcap.txt $COV 2>&1) || { [ -n "$COV" ] && echo "reel with cover failed ($rr), retrying without" && rr=$(node scripts/ig/publish.js reel "https://cdn.hashmarkff.com/ig/$ID/reel.mp4" /tmp/reelcap.txt 2>&1); }; }; then echo "reel posted: $rr"; else echo "reel not posted ($code): $rr"; fi
      else echo "reel build/upload failed"; fi
    fi
  else echo "$res"; OK=0; CHECKS="$CHECKS
- ❌ Instagram refused it: $(echo "$res" | grep -m1 ERROR | cut -c1-300)"; fi
fi
save_snap
if [ "$OK" != 1 ] || [ "${IG_AUTO:-1}" = 0 ]; then
  [ "$NEWS" = 1 ] && [ "$OK" != 1 ] && { echo "news held back"; exit 0; }
  grep -q '"quiet": *true' $OUT/post.json && { echo "comment-game story held back (no approval issue: it names commenters)"; exit 0; }
  gh issue list --label ig-draft --state open --limit 50 --json title -q '.[].title' | grep -qxF "Instagram: $TITLE" && { echo "approval issue already open: $TITLE"; exit 0; }
  printf '%s\n\n**Checks**\n%s\n' "$(cat /tmp/body.md)" "$CHECKS" | gh issue create --title "Instagram: $TITLE" --label ig-draft --assignee "$GITHUB_REPOSITORY_OWNER" --body-file - >/dev/null
  echo "held for review: $KEY"
fi
