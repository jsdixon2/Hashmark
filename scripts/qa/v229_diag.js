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
  console.log(JSON.stringify({ mode: r.mode, lpSize: r.lpSize, gclk: r.gclk })); for (const x of r.rows) console.log("ROW", JSON.stringify(x));
  await b.close();
})();
