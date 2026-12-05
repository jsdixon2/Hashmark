// Load test: simulated app launches against the live site (Pages) and the shared-data copy (R2 public domain).
// Each launch requests what a phone downloads on open; ~5% also download the full player list (phones keep it 24 h).
// Usage: node launch.mjs <launches> <concurrency> <label> <first|repeat>
// repeat = a returning phone: sends If-None-Match / If-Modified-Since like the service worker, so unchanged files answer 304.
const [N = 1000, CONC = 100, LABEL = "run", MODE = "first"] = process.argv.slice(2);
const tags = {}, causes = {}, cache = {};
const SITE = "https://hashmarkff.com", CDN = "https://cdn.hashmarkff.com";
const st = await (await fetch(CDN + "/sleeper/state/nfl")).json().catch(() => ({}));
const season = String(st.league_season || st.season || 2026), week = Math.max(1, Math.min(18, +(st.display_week || st.week || 1)));
const PAGES = ["/", "/sw.js", "/manifest.webmanifest", "/data/values.json", "/data/news.json", "/data/sched.json", "/data/teams.json",
  "/data/odds.json", "/data/nfl.json", "/data/report.json", "/data/mgr_ref.json"].map(p => SITE + p);
const SHARED = ["/sleeper/state/nfl", "/sleeper/players/nfl/trending/add", `/sleeper/stats/nfl/regular/${season}/${week}`,
  `/sleeper/projections/nfl/regular/${season}/${week}`, "/espn/scoreboard", `/espn/scoreboard/week/${week}`].map(p => CDN + p);
const stats = {}; let bytes = 0;
const rec = (k, ms, ok, code) => { const s = stats[k] ||= { n: 0, err: 0, ms: [], codes: {} }; s.n++; if (!ok) s.err++; s.ms.push(ms); s.codes[code] = (s.codes[code] || 0) + 1; };
async function get(u, k) {
  const t = performance.now(); let code = "net";
  try { const c = new AbortController(), to = setTimeout(() => c.abort(), 30000);
    const h = { "accept-encoding": "gzip, br", origin: SITE }, tg = MODE === "repeat" && tags[u];
    if (tg) { if (tg.et) h["if-none-match"] = tg.et; else if (tg.lm) h["if-modified-since"] = tg.lm; }
    const r = await fetch(u, { signal: c.signal, headers: h }); code = r.status;
    if (!tags[u]) tags[u] = { et: r.headers.get("etag"), lm: r.headers.get("last-modified") };
    const cs = k + ":" + (r.headers.get("cf-cache-status") || "none"); cache[cs] = (cache[cs] || 0) + 1;
    const b = await r.arrayBuffer(); clearTimeout(to); bytes += b.byteLength; rec(k, performance.now() - t, r.ok || r.status === 304, code);
  } catch (e) { const why = (e.cause && (e.cause.code || e.cause.name)) || e.name; causes[why] = (causes[why] || 0) + 1; rec(k, performance.now() - t, false, code); }
}
async function launch(i) {
  const t = performance.now();
  await Promise.all([...PAGES.map(u => get(u, "site")), ...SHARED.map(u => get(u, "shared")), ...(i % 20 === 0 ? [get(CDN + "/sleeper/players/nfl", "players")] : [])]);
  rec("launch", performance.now() - t, true, 200);
}
if (MODE === "repeat") await Promise.all([...PAGES, ...SHARED].map(u => get(u, "prime")));
for (const k in stats) delete stats[k]; bytes = 0;
const t0 = performance.now(); let next = 0;
await Promise.all(Array.from({ length: +CONC }, async () => { while (next < +N) await launch(next++); }));
const secs = (performance.now() - t0) / 1000, q = (a, p) => a.sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))];
const out = { label: LABEL, launches: +N, concurrency: +CONC, seconds: +secs.toFixed(1), launches_per_s: +(N / secs).toFixed(1),
  mode: MODE, mb: +(bytes / 1e6).toFixed(1), kb_per_launch: Math.round(bytes / N / 1e3), error_causes: causes, cache, groups: {} };
for (const [k, s] of Object.entries(stats)) out.groups[k] = { n: s.n, errors: s.err, p50_ms: Math.round(q(s.ms, .5)), p95_ms: Math.round(q(s.ms, .95)), p99_ms: Math.round(q(s.ms, .99)), codes: s.codes };
console.log(JSON.stringify(out));
