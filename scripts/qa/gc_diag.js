// game clock diag: how long after launch the ESPN game clock (GCLK) fills, and what the first requests return.
const { chromium } = require("playwright");
(async () => {
  const b = await chromium.launch(); const ctx = await b.newContext({ serviceWorkers: "block" }); const page = await ctx.newPage();
  const t0 = Date.now(); const reqs = [];
  page.on("requestfinished", async r => { if (/scoreboard/.test(r.url())) { const s = await r.response(); reqs.push([Math.round((Date.now() - t0) / 1000), r.url().replace(/^https:\/\//, "").slice(0, 90), s && s.status()]); } });
  page.on("requestfailed", r => { if (/scoreboard/.test(r.url())) reqs.push([Math.round((Date.now() - t0) / 1000), r.url().replace(/^https:\/\//, "").slice(0, 90), "FAILED " + (r.failure() || {}).errorText]); });
  await page.goto(process.env.SITE, { waitUntil: "domcontentloaded" });
  try { await page.click("text=Preview with a demo league", { timeout: 15000 }); } catch (e) {}
  let tl = null, tg = null, tlive = null;
  for (let i = 0; i < 120; i++) {
    const st = await page.evaluate(() => ({ live: typeof S !== "undefined" && S.mode === "live", L: typeof S !== "undefined" && S.leagues && S.leagues.length > 0, n: typeof GCLK !== "undefined" ? Object.keys(GCLK.m || {}).length : 0 }));
    const t = Math.round((Date.now() - t0) / 1000); if (st.L && tl == null) tl = t; if (st.live && tlive == null) tlive = t; if (st.n > 0 && tg == null) { tg = t; break; }
    await page.waitForTimeout(1000);
  }
  console.log("RESULT live_mode_s", tlive, "gap_from_live_s", tg != null && tlive != null ? tg - tlive : null, "leagues_loaded_s", tl, "game_clock_filled_s", tg, "gap_s", tg != null && tl != null ? tg - tl : null);
  for (const r of reqs) console.log("REQ", JSON.stringify(r));
  await b.close();
})();
