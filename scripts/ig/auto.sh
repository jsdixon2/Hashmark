#!/usr/bin/env bash
# One automated Instagram slot: build the post, re-check it, then publish it (all checks pass and IG_AUTO is not "0")
# or hold it for the owner as an approval issue. Breaking news that fails a check is skipped quietly (it is retried
# next hour, e.g. once a second outlet confirms). State (what was posted, posts per day) lives in the private R2 bucket.
set -uo pipefail
KIND="${1:-auto}"; OUT=/tmp/ig; mkdir -p $OUT; export IG_STATE=/tmp/ig-state.json
if [ "$KIND" = auto ]; then case $(date -u +%w) in 0) KIND=proj;; 2) KIND=scorecard;; 3) KIND=breakout;; 4) KIND=matchups;; 6) KIND=edges;; *) echo "no feed post today"; exit 0;; esac; fi
W="npx -y wrangler@3.114.0"
$W r2 object get hashmark-private/ig/state.json --file $IG_STATE >/dev/null 2>&1 || echo '{}' > $IG_STATE
if [ "$KIND" = news ]; then   # cheap pass first: no browser unless there is a candidate
  IG_DRY=1 node scripts/ig/make.js news $OUT || exit 1
  python3 -c "import json,sys;d=json.load(open('$OUT/post.json'));sys.exit(0 if d.get('dry') else 1)" || { echo "no breaking news"; exit 0; }
  python3 -c "import json,sys;d=json.load(open('$OUT/post.json'));sys.exit(0 if d.get('ok') else 1)" || { echo "news candidate held back:"; cat $OUT/post.json; [ "${IG_TEST:-}" = 1 ] || exit 0; }
fi
npx playwright install --with-deps chromium >/dev/null 2>&1
case "$KIND" in proj|edges|breakout|matchups|streamers|story*) export IG_APPDATA=/tmp/appdata.json; node scripts/ig/appdata.js $IG_APPDATA || case "$KIND" in story*) echo "app numbers unavailable: story falls back";; *) exit 1;; esac;; esac
case "$KIND" in story*) node scripts/ig/story.js "$KIND" $OUT || exit 1;; *) node scripts/ig/make.js "$KIND" $OUT || exit 1;; esac
python3 -c "import json,sys;d=json.load(open('$OUT/post.json'));sys.exit(1 if d.get('none') else 0)" || exit 0
python3 -c "import json,sys;d=json.load(open('$OUT/post.json'));s=json.load(open('$IG_STATE'));sys.exit(1 if d.get('key') in (s.get('posted') or {}) else 0)" 2>/dev/null || { echo "already posted: nothing to do"; exit 0; }
if [ "${IG_TEST:-}" = 1 ]; then python3 -c "import json;d=json.load(open('$OUT/post.json'));print(d['title'],'| ok' if d['ok'] else '| REVIEW');[print(' ','OK ' if c['ok'] else 'NO ',c['msg']) for c in d['checks']];print(d['caption'])"; exit 0; fi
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
    python3 - "$KEY" "$NEWS" "$link" "https://cdn.hashmarkff.com/ig/$ID/1.png" "$OUT/post.json" <<'PY'
import json,sys,time,datetime,zoneinfo;k,news,link,img,pj=sys.argv[1],sys.argv[2]=='1',sys.argv[3],sys.argv[4],sys.argv[5];p='/tmp/ig-state.json'
try:s=json.load(open(p))
except Exception:s={}
post=json.load(open(pj));day=datetime.datetime.now(zoneinfo.ZoneInfo('America/New_York')).strftime('%Y-%m-%d')
s.setdefault('posted',{})[k]={'t':int(time.time()),'url':link,'img':img};d=s.setdefault('day',{}).setdefault(day,{});d['posts']=d.get('posts',0)+1
if news:d['news']=d.get('news',0)+1
if post.get('story'):d['stories']=d.get('stories',0)+1
if post.get('spot'):s['spot']=post['spot']
if post.get('picks'):s.setdefault('streamers',{})[k]=post['picks']
json.dump(s,open(p,'w'))
PY
    $W r2 object put hashmark-private/ig/state.json --file $IG_STATE --content-type application/json >/dev/null 2>&1
    if [ "$KINDR" != story ]; then n=$(printf '%s\n\n**Checks**\n%s\n\nPosted automatically: %s\n' "$(sed '/^To post it/d' /tmp/body.md)" "$CHECKS" "$link" | gh issue create --title "Posted: $TITLE" --label ig-posted --body-file - | grep -o '[0-9]*$')
    gh issue close "$n" >/dev/null; fi; echo "posted $KEY $link"
  else echo "$res"; OK=0; CHECKS="$CHECKS
- ❌ Instagram refused it: $(echo "$res" | grep -m1 ERROR | cut -c1-300)"; fi
fi
if [ "$OK" != 1 ] || [ "${IG_AUTO:-1}" = 0 ]; then
  [ "$NEWS" = 1 ] && [ "$OK" != 1 ] && { echo "news held back"; exit 0; }
  printf '%s\n\n**Checks**\n%s\n' "$(cat /tmp/body.md)" "$CHECKS" | gh issue create --title "Instagram: $TITLE" --label ig-draft --assignee "$GITHUB_REPOSITORY_OWNER" --body-file - >/dev/null
  echo "held for review: $KEY"
fi
