// Probe (not shipped; owner 2026-12-12, rerun Monday 2026-12-14 for Sunday's changes): can reporter posts be read legally, and do they beat Sleeper's injury status?
// 1) X API reachability without a key. 2) Bluesky public API (open AT Protocol). 3) For each status change in our injury
// feed (last 72 h, QB-TE), the earliest Bluesky post naming the player with injury wording vs the time our 30-min poll saw
// Sleeper change. Prints counts and minutes only.
const CDN = "https://cdn.hashmarkff.com/sleeper/injuries.json";
const W = /\b(ruled out|won'?t play|will not play|not expected to play|out (for|vs|against|sunday|monday|thursday|this week)|inactive|doubtful|questionable|injured reserve|placed on ir|to ir|limited|did not practice|dnp|didn'?t practice|full participant|is out|are out|expected to play|will play|active)\b/i;
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function get(u) { try { const r = await fetch(u, { headers: { "user-agent": "hashmark-probe" } }); let j = null; try { j = await r.json(); } catch (e) {} return { s: r.status, j }; } catch (e) { return { s: "ERR " + e.message }; } }
(async () => {
  const x = await get("https://api.x.com/2/tweets/search/recent?query=from:nfl");
  console.log("X api, no key:", x.s, x.j && (x.j.title || x.j.detail || ""));
  let base = null;
  for (const h of ["https://public.api.bsky.app", "https://api.bsky.app"]) {
    const r = await get(h + "/xrpc/app.bsky.feed.searchPosts?q=%22ruled%20out%22%20nfl&sort=latest&limit=5");
    console.log("Bluesky search", h, r.s, r.j && r.j.posts ? r.j.posts.length + " posts" : JSON.stringify(r.j || "").slice(0, 120));
    if (r.s === 200 && !base) base = h;
  }
  if (!base) { console.log("RESULT no open Bluesky search"); return; }
  const f = (await get(CDN)).j; const chg = (f && f.chg || []).filter(c => c[7] === "s" && /^(QB|RB|WR|TE)$/.test(c[3]));
  const seen = new Set(), rows = [];
  for (const c of chg.slice().reverse()) { const k = c[1] + c[6]; if (seen.has(k)) continue; seen.add(k); rows.push(c); }
  console.log("feed status changes QB-TE last 72h:", chg.length, "unique", rows.length, "built", new Date(f.built * 1000).toISOString());
  const res = []; const authors = new Set();
  const sun = c => new Date(c[0]*1000).toLocaleString("en-US",{timeZone:"America/New_York",weekday:"short"}) === "Sun";
  rows.sort((a, b) => sun(b) - sun(a));
  for (const c of rows.slice(0, +(process.env.MAXN || 220))) {
    const [t, , name, , , from, to] = c;
    const since = new Date((t - 36 * 3600) * 1000).toISOString(), until = new Date((t + 3 * 3600) * 1000).toISOString();
    const r = await get(`${base}/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent('"' + name + '"')}&sort=latest&limit=100&since=${since}&until=${until}`);
    await sleep(400);
    const RX = /^Out/.test(to) ? /\b(ruled out|won'?t play|will not play|not expected to play|out (for|vs\.?|against|sunday|monday|thursday|saturday|this week|tonight)|inactive|is out|will be out|has been ruled out)\b/i
      : /^IR|Injured/.test(to) ? /\b(injured reserve|placed on ir|to ir|on ir)\b/i : /^Doubt/.test(to) ? /\bdoubtful\b/i : /^Quest/.test(to) ? /\bquestionable\b/i
      : /\b(will play|expected to play|is active|cleared|good to go|no (injury )?designation|full participant|off the injury report|set to play|will suit up)\b/i;
    const ps = (r.j && r.j.posts || []).filter(p => RX.test(p.record && p.record.text || "") && new RegExp(name.split(" ").slice(-1)[0], "i").test(p.record.text || ""));
    let first = null; for (const p of ps) { const pt = Date.parse(p.record.createdAt || p.indexedAt) / 1000; if (!first || pt < first.t) first = { t: pt, a: p.author && p.author.handle }; }
    ps.forEach(p => authors.add(p.author && p.author.handle));
    res.push({ sun: sun(c), hr: new Date(t*1000).toLocaleString("en-US",{timeZone:"America/New_York",hour:"numeric",hour12:false}), wd: new Date(t*1000).toLocaleString("en-US",{timeZone:"America/New_York",weekday:"short"}), to, from, any: (r.j && r.j.posts || []).length, kw: ps.length, lead: first ? (t - first.t) / 60 : null, st: r.s });
  }
  const has = res.filter(r => r.lead != null), lead = has.map(r => r.lead).sort((a, b) => a - b), med = lead.length ? lead[lead.length >> 1] : null;
  const b = (lo, hi) => lead.filter(m => m >= lo && m < hi).length;
  console.log("RESULT checked", res.length, "errors", res.filter(r => r.st !== 200).length, "| any Bluesky post naming him", res.filter(r => r.any).length,
    "| with injury wording", has.length, "| distinct posting accounts", authors.size);
  console.log("RESULT earliest worded post vs our feed seeing Sleeper change (minutes; + = Bluesky first): median", med && med.toFixed(0),
    "| after Sleeper", b(-1e9, 0), "| 0-30 (within our poll gap)", b(0, 30), "| 30-120", b(30, 120), "| 2-6h", b(120, 360), "| 6h+", b(360, 1e9));
  // Sunday: the injury feed polls every 5 min in the game-day windows, so leads of 5+ min are real there.
  const S = has.filter(r => r.sun), sl = S.map(r => r.lead).sort((a, b) => a - b), sb = (lo, hi) => sl.filter(m => m >= lo && m < hi).length;
  console.log("RESULT SUNDAY checked", res.filter(r => r.sun).length, "| with matching post", S.length, "| median lead", sl.length ? sl[sl.length >> 1].toFixed(0) : "-",
    "| after Sleeper", sb(-1e9, 0), "| 0-5", sb(0, 5), "| 5-15", sb(5, 15), "| 15-60", sb(15, 60), "| 1-6h", sb(60, 360), "| 6h+", sb(360, 1e9));
  const SW = S.filter(r => +r.hr >= 11 && +r.hr <= 13), wl = SW.map(r => r.lead).sort((a, b) => a - b);
  console.log("RESULT SUNDAY 11am-1pm ET (inactives window) n", SW.length, "| median lead", wl.length ? wl[wl.length >> 1].toFixed(0) : "-", "| 15+ min ahead", wl.filter(m => m >= 15).length, "| leads", JSON.stringify(wl.map(Math.round)));
  const byTo = {}; for (const r of has) { const k = /^Out/.test(r.to) ? "Out" : r.to; (byTo[k] = byTo[k] || []).push(r.lead); }
  const hrs={};for(const r of has){const k=r.wd+" "+r.hr;(hrs[k]=hrs[k]||[]).push(Math.round(r.lead));}console.log("RESULT feed change time (ET) : leads in min",JSON.stringify(hrs));
  for (const k in byTo) { const a = byTo[k].sort((x, y) => x - y); console.log("RESULT to", k, "n", a.length, "median lead", a[a.length >> 1].toFixed(0), "| 30+ min ahead", a.filter(m => m >= 30).length); }
})();
