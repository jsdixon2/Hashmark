// Instagram publisher (Instagram API with Instagram Login, graph.instagram.com).
//   node publish.js draft <post dir> <public base url>   -> prints the issue body for an approval issue
//   node publish.js post  <issue body file>             -> publishes the images + caption in that body (IG_TOKEN, IG_USER_ID)
//   node publish.js refresh                             -> prints a refreshed long-lived token (IG_TOKEN)
//   node publish.js check                               -> prints the account the token belongs to
// The caption is whatever sits between the CAPTION markers in the issue, so editing the issue edits the post.
const fs=require('fs');const path=require('path');
// Instagram-login tokens (IG...) use graph.instagram.com; Facebook/unified-login tokens (EAA...) use graph.facebook.com.
const FB=()=>/^EA/.test((process.env.IG_TOKEN||'').trim());const API_=()=>FB()?'https://graph.facebook.com/v23.0':'https://graph.instagram.com/v23.0';
const [CMD,A,B]=process.argv.slice(2);
const TOK=()=>{const t=(process.env.IG_TOKEN||'').trim();if(!t)throw new Error('IG_TOKEN is not set');return t;};
async function call(method,url,params={}){const u=new URL(url.startsWith('http')?url:API_()+url);let body;
  if(method==='GET')for(const [k,v] of Object.entries(params))u.searchParams.set(k,v);else body=new URLSearchParams(params);
  const r=await fetch(u,{method,body,headers:{authorization:'Bearer '+TOK()}});const j=await r.json().catch(()=>({}));
  if(!r.ok||j.error)throw new Error(`${method} ${u.pathname}: ${r.status} ${(j.error&&j.error.message)||JSON.stringify(j).slice(0,300)}`);return j;}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
/* Instagram sometimes answers "Media ID is not available" right after a container reports FINISHED (a story failed this way
   2026-12-08): publishing is retried up to 4 times, 6 s apart, for that error only. */
async function publish(uid,creation){for(let i=0;;i++){try{return await call('POST',`/${uid}/media_publish`,{creation_id:creation});}
  catch(e){if(i>=4||!/not available|9007|not ready/i.test(String(e&&e.message)))throw e;await sleep(6000);}}}
async function ready(id,n=30,ms=4000){for(let i=0;i<n;i++){const s=await call('GET','/'+id,{fields:'status_code,status'});if(s.status_code==='FINISHED')return;
  if(s.status_code==='ERROR'||s.status_code==='EXPIRED')throw new Error('media '+id+' '+s.status_code+' '+(s.status||''));await sleep(ms);}throw new Error('media '+id+' not ready');}
function parse(body){const m=body.match(/<!--\s*ig:(\{.*?\})\s*-->/s);if(!m)throw new Error('no ig data in issue');const meta=JSON.parse(m[1]);
  const c=body.match(/<!--\s*CAPTION\s*-->\s*```(?:text)?\n([\s\S]*?)\n```\s*<!--\s*\/CAPTION\s*-->/);if(!c)throw new Error('no caption block in issue');
  return {...meta,caption:c[1].trim()};}
(async()=>{
  if(CMD==='draft'){const post=JSON.parse(fs.readFileSync(path.join(A,'post.json'),'utf8'));const urls=post.images.map(f=>B.replace(/\/$/,'')+'/'+f);
    const meta={kind:post.kind,key:post.key||'',images:urls,story:!!post.story};
    process.stdout.write(`**${post.title}** · ${post.kind} post for @hashmark_ff\n\n${urls.map((u,i)=>`<img src="${u}" width="360" alt="image ${i+1}">`).join(' ')}\n\n`+
      `To post it, comment **/post**. To drop it, comment **/skip** (or just close the issue). Edit the caption below first if you want: the post uses whatever is in the box when you comment.\n\n`+
      `<!-- CAPTION -->\n\`\`\`text\n${post.caption}\n\`\`\`\n<!-- /CAPTION -->\n\n<!-- ig:${JSON.stringify(meta)} -->\n`);return;}
  if(CMD==='post'){const P=parse(fs.readFileSync(A,'utf8'));let uid=(process.env.IG_USER_ID||'').trim();if(!uid){if(FB())throw new Error('IG_USER_ID is required with a Facebook-type token');uid=String((await call('GET','/me',{fields:'user_id'})).user_id);}
    if(P.caption.length>2200)throw new Error('caption is over 2,200 characters');let creation;
    if(P.story){for(const u of P.images.slice(0,-1)){const c0=(await call('POST',`/${uid}/media`,{image_url:u,media_type:'STORIES'})).id;await ready(c0);await publish(uid,c0);}   // multi-frame stories (owner 2026-12-13)
      creation=(await call('POST',`/${uid}/media`,{image_url:P.images[P.images.length-1],media_type:'STORIES'})).id;}
    else if(P.images.length===1){creation=(await call('POST',`/${uid}/media`,{image_url:P.images[0],caption:P.caption})).id;}
    else{const kids=[];for(const u of P.images.slice(0,10)){const k=(await call('POST',`/${uid}/media`,{image_url:u,is_carousel_item:'true'})).id;await ready(k);kids.push(k);}
      creation=(await call('POST',`/${uid}/media`,{media_type:'CAROUSEL',children:kids.join(','),caption:P.caption})).id;}
    await ready(creation);const pub=await publish(uid,creation);
    let link='';try{link=(await call('GET','/'+pub.id,{fields:'permalink'})).permalink||'';}catch(e){}
    console.log(JSON.stringify({id:pub.id,permalink:link}));return;}
  // node publish.js reel <video url> <caption file>: Reels tab only (share_to_feed false), so the grid keeps the carousel
  if(CMD==='reel'){let uid=(process.env.IG_USER_ID||'').trim();if(!uid){if(FB())throw new Error('IG_USER_ID is required with a Facebook-type token');uid=String((await call('GET','/me',{fields:'user_id'})).user_id);}
    const cap=fs.readFileSync(B,'utf8').trim();if(cap.length>2200)throw new Error('caption is over 2,200 characters');
    const cov=process.argv[5];const c=(await call('POST',`/${uid}/media`,{media_type:'REELS',video_url:A,caption:cap,share_to_feed:process.env.REEL_FEED==='1'?'true':'false',...(cov?{cover_url:cov}:{})})).id;await ready(c,80,6000);
    const pub=await publish(uid,c);let link='';try{link=(await call('GET','/'+pub.id,{fields:'permalink'})).permalink||'';}catch(e){}
    console.log(JSON.stringify({id:pub.id,permalink:link}));return;}
  // node publish.js comments [days]: comments on our posts from the last N days (text + time + post link; no usernames kept)
  if(CMD==='comments'){const id=(process.env.IG_USER_ID||'').trim()||String((await call('GET','/me',{fields:'user_id'})).user_id);const days=+(A||14),since=Date.now()-days*864e5;
    const M=(await call('GET',`/${id}/media`,{fields:'id,caption,timestamp,permalink,comments_count',limit:'40'})).data||[];const out=[];
    for(const m of M){if(new Date(m.timestamp).getTime()<since||!m.comments_count)continue;let C=[];try{C=(await call('GET',`/${m.id}/comments`,{fields:'text,timestamp,like_count',limit:'100'})).data||[];}catch(e){out.push({err:e.message,post:m.permalink});continue;}
      for(const c of C)out.push({text:c.text,t:c.timestamp,likes:c.like_count||0,post:m.permalink,postcap:(m.caption||'').split('\n')[0].slice(0,80)});}
    console.log(JSON.stringify(out));return;}
  if(CMD==='refresh'){if(FB()){console.log(JSON.stringify({skip:'facebook-type token: no Instagram refresh needed'}));return;}const j=await call('GET','https://graph.instagram.com/refresh_access_token',{grant_type:'ig_refresh_token',access_token:TOK()});
    console.log(JSON.stringify({access_token:j.access_token,expires_in:j.expires_in,refreshed:new Date().toISOString()}));return;}
  if(CMD==='check'){if(FB()){const id=(process.env.IG_USER_ID||'').trim();if(!id)throw new Error('IG_USER_ID is required with a Facebook-type token');const j=await call('GET','/'+id,{fields:'username,id'});console.log(`token works for @${j.username}, user id ${j.id} (Facebook-type token)`);try{const d=(await call('GET','/debug_token',{input_token:TOK()})).data||{};const f=x=>!x?'never':new Date(x*1000).toISOString().slice(0,10);console.log(`token type ${d.type||'?'}, expires ${f(d.expires_at)}, data access expires ${f(d.data_access_expires_at)}, scopes ${(d.scopes||[]).join(' ')}`);}catch(e){console.log('debug_token: '+e.message);}return;}const j=await call('GET','/me',{fields:'user_id,username,account_type'});console.log(`token works for @${j.username} (${j.account_type}), user id ${j.user_id}`);
    if(process.env.IG_USER_ID&&String(j.user_id)!==String(process.env.IG_USER_ID).trim())console.log('WARNING: the IG_USER_ID secret differs from the token\'s user id ('+j.user_id+'); fix the secret or delete it (the poster then uses the token\'s id)');return;}
  throw new Error('usage: draft|post|refresh|check');
})().catch(e=>{console.error('ERROR',e.message);process.exit(1);});
