import { handleAuth } from "./auth.js";
// Hashmark edge: keeps one shared copy of the Sleeper and ESPN data every user needs, so a million phones
// read Cloudflare's copy instead of each calling Sleeper/ESPN. Scheduled job writes to R2; GET serves from R2.
// Bodies are streamed into R2 without parsing (the free plan allows 10 ms of CPU per run).
const SL = "https://api.sleeper.app/v1";
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard";
// max-age phones and Cloudflare's cache may reuse each object for (seconds)
const TTL = { state: 300, players: 21600, trending: 600, stats_live: 45, stats_old: 86400, proj: 900, espn: 20, season: 3600 };

async function copy(env, url, key, ttl, type = "application/json") {
  const r = await fetch(url, { headers: { "User-Agent": "hashmark-edge" }, cf: { cacheTtl: 0 } });
  if (!r.ok) return { key, ok: false, status: r.status };
  await env.DATA.put(key, await r.arrayBuffer(), {  // R2 needs a known length; copying bytes costs almost no CPU (no parsing)
    httpMetadata: { contentType: type, cacheControl: `public, max-age=${ttl}, stale-while-revalidate=${ttl * 4}` },
    customMetadata: { fetched: new Date().toISOString() } });
  return { key, ok: true };
}
async function meta(env, key) { const o = await env.DATA.head(key); return o ? Date.parse(o.customMetadata?.fetched || o.uploaded) : 0; }
const stale = async (env, key, sec) => Date.now() - (await meta(env, key)) > sec * 1000;

// A game window = Thu/Sun/Mon (and Sat late season) 12:00-04:59 ET; outside it scores barely change.
function gameWindow(now) {
  const et = new Date(now.toLocaleString("en-US", { timeZone: "America/New_York" }));
  const d = et.getDay(), h = et.getHours();
  const dayOk = [0, 1, 4, 6].includes(d) || ([1, 2, 5].includes(d) && h < 2);
  return dayOk && (h >= 12 || h < 2);
}

async function run(env) {
  const out = [], now = new Date(), live = gameWindow(now);
  // Sleeper state (small: parsed for season/week)
  const sr = await fetch(SL + "/state/nfl", { headers: { "User-Agent": "hashmark-edge" } });
  if (!sr.ok) { const t = (await sr.text()).slice(0, 300); await env.DATA.put("_status.json", JSON.stringify({ at: now.toISOString(), error: "state " + sr.status, body: t }), { httpMetadata: { contentType: "application/json", cacheControl: "no-cache" } }); return []; }
  const stTxt = await sr.text(); const st = JSON.parse(stTxt);
  await env.DATA.put("sleeper/state/nfl", stTxt, { httpMetadata: { contentType: "application/json", cacheControl: `public, max-age=${TTL.state}` }, customMetadata: { fetched: now.toISOString() } });
  // same rule as the app (connectSleeper): display_week first, league_season first
  const season = String(st.league_season || st.season), week = Math.max(1, Math.min(18, +(st.display_week || st.week || 1))), stype = "regular";
  const jobs = [];
  if (await stale(env, "sleeper/players/nfl", 6 * 3600)) jobs.push([SL + "/players/nfl", "sleeper/players/nfl", TTL.players]);
  if (await stale(env, "sleeper/players/nfl/trending/add", 600)) jobs.push([SL + "/players/nfl/trending/add?lookback_hours=24&limit=100", "sleeper/players/nfl/trending/add", TTL.trending]);
  // this week's stats: every minute in game windows, else every 30 min; last week every 30 min (corrections)
  if (live || await stale(env, `sleeper/stats/nfl/${stype}/${season}/${week}`, 1800)) jobs.push([`${SL}/stats/nfl/${stype}/${season}/${week}`, `sleeper/stats/nfl/${stype}/${season}/${week}`, live ? TTL.stats_live : 600]);
  if (week > 1 && await stale(env, `sleeper/stats/nfl/${stype}/${season}/${week - 1}`, 1800)) jobs.push([`${SL}/stats/nfl/${stype}/${season}/${week - 1}`, `sleeper/stats/nfl/${stype}/${season}/${week - 1}`, TTL.stats_old]);
  if (await stale(env, `sleeper/stats/nfl/${stype}/${season}`, 3600)) jobs.push([`${SL}/stats/nfl/${stype}/${season}`, `sleeper/stats/nfl/${stype}/${season}`, TTL.season]);
  // projections: this week + the next 3 (the roster planner looks ahead), every 15 min
  for (let w = week; w <= Math.min(18, week + 3); w++) if (await stale(env, `sleeper/projections/nfl/${stype}/${season}/${w}`, 900)) jobs.push([`${SL}/projections/nfl/${stype}/${season}/${w}`, `sleeper/projections/nfl/${stype}/${season}/${w}`, TTL.proj]);
  // older weeks of this season: filled once, never change much after
  for (let w = 1; w < week - 1 && jobs.length < 12; w++) if (!(await meta(env, `sleeper/stats/nfl/${stype}/${season}/${w}`))) jobs.push([`${SL}/stats/nfl/${stype}/${season}/${w}`, `sleeper/stats/nfl/${stype}/${season}/${w}`, TTL.stats_old]);
  // past seasons' season totals (history pages, values): filled once (p201: phones fell back to Sleeper for these)
  for (let y = +season - 7; y < +season && jobs.length < 14; y++) if (!(await meta(env, `sleeper/stats/nfl/${stype}/${y}`))) jobs.push([`${SL}/stats/nfl/${stype}/${y}`, `sleeper/stats/nfl/${stype}/${y}`, TTL.stats_old]);
  // ESPN scoreboard: every minute in game windows, else every 15 min
  if (live || await stale(env, "espn/scoreboard", 900)) jobs.push([ESPN, "espn/scoreboard", live ? TTL.espn : 300]);
  if (live || await stale(env, `espn/scoreboard/week/${week}`, 900)) jobs.push([`${ESPN}?seasontype=2&week=${week}`, `espn/scoreboard/week/${week}`, live ? TTL.espn : 300]);
  // the app moves to next week once the shown week's games are over (v200, Tuesdays): keep next week's copies too
  if (week < 18) {
    if (await stale(env, `espn/scoreboard/week/${week + 1}`, 900)) jobs.push([`${ESPN}?seasontype=2&week=${week + 1}`, `espn/scoreboard/week/${week + 1}`, 300]);
    if (await stale(env, `sleeper/stats/nfl/${stype}/${season}/${week + 1}`, 1800)) jobs.push([`${SL}/stats/nfl/${stype}/${season}/${week + 1}`, `sleeper/stats/nfl/${stype}/${season}/${week + 1}`, 600]);
  }
  for (const j of jobs) { try { out.push(await copy(env, ...j)); } catch (e) { out.push({ key: j[1], ok: false, err: String(e) }); } }
  await env.DATA.put("_status.json", JSON.stringify({ at: now.toISOString(), season, week, live, results: out }), { httpMetadata: { contentType: "application/json", cacheControl: "no-cache" } });
  return out;
}

// PostHog project key: public by design (it can only send events, never read them)
const PH_KEY = "phc_yNKjJUoPMf2TMrkBkFGjUECeKbqnj9T7EGRcrvSuSNGi";
const PH_EVENTS = new Set(["$pageview", "app_open", "leagues_loaded", "leagues_failed", "signin_view", "demo_open", "sheet_open", "share", "update_prompt", "analytics_off"]);
const PH_PROPS = new Set(["distinct_id", "$session_id", "$current_url", "$pathname", "$host", "$screen_width", "$lib", "$referring_domain", "route", "mode", "standalone", "device", "theme", "build",
  "returning", "ms", "leagues", "dynasty", "keeper", "redraft", "other", "superflex", "idp", "sizes", "kind", "action", "first", "qa", "live_games", "launch_ms", "error"]);
// Abuse limits for the two write endpoints (audit 2026-12-24): per visitor IP and per Worker instance, per minute.
// The app sends at most 6 crash reports a visit and an analytics batch every ~8 s, so real users never reach these.
// In-memory and per instance (approximate, free plan); the Cloudflare dashboard rate-limit rule is the hard limit.
const LIM = { "/_e": { ip: 10, all: 300 }, "/_p": { ip: 60, all: 3000 } };
const HITS = new Map();
function overLimit(path, ip) {
  const L = LIM[path], m = Math.floor(Date.now() / 60000);
  if (HITS.size > 20000) HITS.clear();
  const bump = (k) => { const h = HITS.get(k); const n = h && h.m === m ? h.n + 1 : 1; HITS.set(k, { m, n }); return n; };
  return bump(path + "|" + ip) > L.ip || bump(path + "|*") > L.all;
}
const CORS = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, HEAD, OPTIONS", "Access-Control-Max-Age": "86400", "Access-Control-Expose-Headers": "x-fetched" };
export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(run(env).catch(e => env.DATA.put("_status.json", JSON.stringify({ at: new Date().toISOString(), error: String(e && e.stack || e) }), { httpMetadata: { contentType: "application/json", cacheControl: "no-cache" } })));
  },
  async fetch(req, env, ctx) {
    if (req.method === "OPTIONS") return new Response(null, { headers: { ...CORS, "Access-Control-Allow-Methods": "GET, HEAD, POST, PUT, DELETE, OPTIONS", "Access-Control-Allow-Headers": "content-type, authorization" } });
    const u = new URL(req.url);
    // email sign-in: built but off (edge/auth.js answers 404 unless AUTH_ENABLED="1" with its bindings)
    const auth = await handleAuth(req, env, CORS); if (auth) return auth;
    // crash reports from the app: small JSON, no user or league identifiers; one object per report in R2 (err/<day>/...)
    if (req.method === "POST" && (u.pathname === "/_e" || u.pathname === "/_p")) {
      const ip = req.headers.get("cf-connecting-ip") || "?";
      // Shared limiter (wrangler.toml RL_E / RL_P, Workers Rate Limiting): one count per Cloudflare location, unlike the
      // in-memory counter, which each instance keeps separately (12 rapid test posts all passed it on 2026-12-24).
      // A limiter error never blocks a report.
      const rl = u.pathname === "/_e" ? env.RL_E : env.RL_P;
      let shared = true; if (rl) { try { shared = (await rl.limit({ key: ip })).success; } catch (e) { shared = true; } }
      if (!shared || overLimit(u.pathname, ip)) return new Response(null, { status: 429, headers: { ...CORS, "retry-after": "60" } });
    }
    if (req.method === "POST" && u.pathname === "/_e") {
      const body = (await req.text()).slice(0, 4000);
      let d; try { d = JSON.parse(body); } catch (e) { return new Response("bad", { status: 400, headers: CORS }); }
      const now = new Date(), day = now.toISOString().slice(0, 10);
      const rec = { t: now.toISOString(), v: String(d.v || "").slice(0, 20), r: String(d.r || "").slice(0, 60), k: String(d.k || "err").slice(0, 10),
        m: String(d.m || "").slice(0, 400), s: String(d.s || "").slice(0, 1500), ua: (req.headers.get("user-agent") || "").slice(0, 160), c: req.cf && req.cf.country || "" };
      ctx.waitUntil(env.ERR.put(`err/${day}/${now.getTime()}-${Math.random().toString(36).slice(2, 8)}.json`, JSON.stringify(rec)));
      return new Response(null, { status: 204, headers: CORS });
    }
    // anonymous usage events from the app (v212) -> PostHog. The app sends a random device id and page/feature names only;
    // this forwards just the allowed events and properties, adds the country, and keeps the visitor's IP away from PostHog.
    if (req.method === "POST" && u.pathname === "/_p") {
      const body = (await req.text()).slice(0, 60000);
      let d; try { d = JSON.parse(body); } catch (e) { return new Response("bad", { status: 400, headers: CORS }); }
      const c = req.cf && req.cf.country || "", out = [];
      for (const ev of (Array.isArray(d.b) ? d.b : []).slice(0, 60)) {
        if (!ev || !PH_EVENTS.has(ev.e)) continue;
        const p = {}, src = ev.p && typeof ev.p === "object" ? ev.p : {};
        for (const k of Object.keys(src)) if (PH_PROPS.has(k)) { const v = src[k]; if (typeof v === "number" || typeof v === "boolean") p[k] = v; else if (typeof v === "string") p[k] = v.slice(0, 160); }
        if (typeof p.distinct_id !== "string" || !/^[a-z0-9-]{16,40}$/.test(p.distinct_id)) continue;
        p.$process_person_profile = false; p.$geoip_disable = true; p.$ip = null; if (c) p.country = c;
        out.push({ event: ev.e, properties: p, timestamp: typeof ev.t === "string" ? ev.t.slice(0, 30) : undefined });
      }
      if (out.length) ctx.waitUntil(fetch("https://us.i.posthog.com/batch/", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ api_key: PH_KEY, batch: out }) }).catch(() => {}));
      return new Response(null, { status: 204, headers: CORS });
    }
    let key; try { key = decodeURIComponent(u.pathname.replace(/^\/+/, "")); } catch (e) { return new Response("not found", { status: 404, headers: CORS }); }
    if (key === "sleeper/players/nfl/trending/add") { /* query ignored: one shared list */ }
    if (key === "espn/scoreboard" && /^\d{1,2}$/.test(u.searchParams.get("week") || "")) key = `espn/scoreboard/week/${u.searchParams.get("week")}`;
    if (!/^(sleeper|espn)\/|^_status\.json$/.test(key)) return new Response("not found", { status: 404, headers: CORS });
    const cache = caches.default, ck = new Request(u.origin + "/" + key);
    let res = await cache.match(ck);
    if (!res) {
      const o = await env.DATA.get(key);
      if (!o) return new Response("not cached yet", { status: 404, headers: CORS });
      const h = new Headers(CORS); o.writeHttpMetadata(h); h.set("etag", o.httpEtag); h.set("x-fetched", o.customMetadata?.fetched || "");
      res = new Response(o.body, { headers: h });
      if (key !== "_status.json") ctx.waitUntil(cache.put(ck, res.clone()));
    }
    return res;
  },
};
