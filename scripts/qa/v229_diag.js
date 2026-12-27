// v229 diag: why live projections don't move in the demo during games. Numbers/teams only.
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ serviceWorkers: "block", bypassCSP: true }); const page = await ctx.newPage();
  await page.goto(process.env.SITE, { waitUntil: "domcontentloaded" });
  try { await page.click("text=Preview with a demo league", { timeout: 15000 }); } catch (e) {}
  for (let i = 0; i < 60; i++) { if (await page.evaluate(() => typeof S !== "undefined" && S.leagues && S.leagues.length > 0)) break; await page.waitForTimeout(1000); }
  await page.waitForTimeout(12000);
  const r = await page.evaluate(() => {
    const L = S.leagues[0], M = myMatchup(L), lp = livePtsMap(), o = { mode: S.mode, lpSize: lp.size, gclk: typeof GCLK !== "undefined" ? Object.keys(GCLK.m || {}).length : -1, rows: [] };
    for (const side of [M.A, M.B]) for (const r of side.rows || []) if (r.p && ["QB", "RB", "WR", "TE"].includes(r.p.pos)) {
      const gs = gameState(r.p.team) || {};
      o.rows.push([r.p.pos, r.p.team, gs.st, gs.pf, gs.pa, lp.has(r.p.id) ? lp.get(r.p.id) : "no-lp", Math.round(wkProj(r.p) * 10) / 10]);
    }
    return o;
  });
  console.log(JSON.stringify({ mode: r.mode, lpSize: r.lpSize, gclk: r.gclk }));
  const sb = await page.evaluate(async () => { const o = [];
    for (const u of ["https://cdn.hashmarkff.com/espn/scoreboard", "https://cdn.hashmarkff.com/espn/scoreboard/week/17", "https://data.hashmarkff.com/espn/scoreboard", "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard"]) {
      try { const r = await fetch(u, { cache: "no-cache" }); let n = -1, live = 0, wk = null; try { const j = await r.json(); n = (j.events || []).length; wk = j.week && j.week.number; live = (j.events || []).filter(e => e.status && e.status.type && e.status.type.state === "in").length; } catch (e) {}
        o.push([u, r.status, r.headers.get("last-modified"), r.headers.get("x-fetched"), "events", n, "week", wk, "in progress", live]); } catch (e) { o.push([u, "ERR", String(e).slice(0, 80)]); } }
    return o; });
  for (const x of sb) console.log("SB", JSON.stringify(x));
  const gc = await page.evaluate(async () => { const before = { t: GCLK.t, n: Object.keys(GCLK.m || {}).length, age_s: GCLK.t ? Math.round((Date.now() - GCLK.t) / 1000) : null };
    let err = null; try { await loadGameClock(true); } catch (e) { err = String(e).slice(0, 120); }
    const m = GCLK.m || {}; return { before, after_n: Object.keys(m).length, err, CAR: m.CAR || null, gsCAR: gameState("CAR") }; });
  console.log("GCLK", JSON.stringify(gc));
  await page.waitForTimeout(40000);
  console.log("GCLK40", await page.evaluate(() => JSON.stringify({ t_age: GCLK.t ? Math.round((Date.now() - GCLK.t) / 1000) : null, n: Object.keys(GCLK.m || {}).length })));
  console.log("ED182", await page.evaluate(() => typeof ED182 !== "undefined" ? JSON.stringify(ED182) : "none")); for (const x of r.rows) console.log("ROW", JSON.stringify(x));
  await b.close();
})();
