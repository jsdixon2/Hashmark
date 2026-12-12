const C="hashmark-v13",D="hashmark-data-v1",SHELL=["./","index.html","manifest.webmanifest","icon-192-p2.png","icon.svg"];
self.addEventListener("install",e=>{self.skipWaiting();e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)));});
self.addEventListener("activate",e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x!==D&&x!=="hashmark-push").map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
/* data files: conditional requests. The worker keeps each file with its ETag / Last-Modified and asks the server
   "changed since?"; a 304 answer costs a few hundred bytes and the saved copy is used. Works offline too. */
async function dataFetch(req){const u=new URL(req.url),key=u.origin+u.pathname,c=await caches.open(D),cached=await c.match(key);
  const h=new Headers();if(cached){const et=cached.headers.get("ETag"),lm=cached.headers.get("Last-Modified");if(et)h.set("If-None-Match",et);else if(lm)h.set("If-Modified-Since",lm);}
  try{const r=await fetch(key,{headers:h,cache:"no-store"});if(r.status===304&&cached)return cached;if(r.ok){await c.put(key,r.clone());}return r;}
  catch(err){if(cached)return cached;throw err;}}
self.addEventListener("fetch",e=>{const u=new URL(e.request.url);if(u.origin!==location.origin||e.request.method!=="GET")return;
  if(/\/(data|bt\/idp)\/[^/]+\.json$/.test(u.pathname)){e.respondWith(dataFetch(e.request));return;}
  e.respondWith(fetch(e.request).then(r=>{const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r;}).catch(()=>caches.match(e.request)));});
/* v224 injury push alerts: the server sends an empty push when a rostered player's status changes to Out/Doubtful/IR/PUP/
   Suspended; this reads the shared injury feed and names the player(s). State (player ids, last feed time shown) is kept
   by the app in the "hashmark-push" cache. Always shows a notification (empty pushes must). */
self.addEventListener("push",e=>{e.waitUntil((async()=>{let title="Injury news on your players",body="Open Hashmark to check your lineups.";
  try{const c=await caches.open("hashmark-push"),r=await c.match("/__push_state"),st=r?await r.json():{ids:[],seen:0};
    const f=await (await fetch("https://cdn.hashmarkff.com/sleeper/injuries.json",{cache:"no-store"})).json(),ids=new Set((st.ids||[]).map(String)),by={};
    for(const x of f.chg||[])if(x&&x[7]==="s"&&+x[0]>(+st.seen||0)&&ids.has(String(x[1]))&&/^(Out|Doubtful|IR|PUP|Sus|NFI)/i.test(String(x[6]||"")))by[x[1]]=x;
    const L=Object.values(by);
    if(L.length===1){const x=L[0];title=x[2]+": "+x[6];body=x[3]+" · "+x[4]+" · was "+(x[5]||"active")+". Check your lineup.";}
    else if(L.length>1){title=L.length+" of your players were ruled out or worse";body=L.slice(0,4).map(x=>x[2]+" "+x[6]).join(" · ");}
    st.seen=Math.max(+st.seen||0,+f.built||0);await c.put("/__push_state",new Response(JSON.stringify(st)));}catch(err){}
  await self.registration.showNotification(title,{body,tag:"hm-inj",renotify:true,icon:"icon-192-p2.png",badge:"icon-192-p2.png",data:{u:"./#gameday"}});})());});
self.addEventListener("notificationclick",e=>{e.notification.close();const u=(e.notification.data&&e.notification.data.u)||"./";
  e.waitUntil((async()=>{const cl=await clients.matchAll({type:"window",includeUncontrolled:true});for(const c of cl){if("focus" in c){try{if(c.navigate)await c.navigate(u);}catch(err){}return c.focus();}}return clients.openWindow(u);})());});
