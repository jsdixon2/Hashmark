// v229 check: the demo league on the live site and on a preview at the same moment. During games the preview's player and
// team projections should differ (players in progress, lead/trail rule) while every win chance stays the same as live.
// SITE = preview, LIVE = live site (default hashmarkff.com). Prints numbers only.
const { chromium } = require("playwright");
const LIVE = process.env.LIVE || "https://hashmarkff.com/", SITE = process.env.SITE;
async function grab(browser, url) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", bypassCSP: true });
  const page = await ctx.newPage(); await page.goto(url, { waitUntil: "domcontentloaded" });
  try { await page.click("text=Preview with a demo league", { timeout: 15000 }); } catch (e) {}
  for (let i = 0; i < 60; i++) { const ok = await page.evaluate(() => typeof S !== "undefined" && S.leagues && S.leagues.length > 0 && typeof myMatchup === "function"); if (ok) break; await page.waitForTimeout(1000); }
  await page.waitForTimeout(70000);
  return page.evaluate(() => {
    const out = { mode: S.mode, has229: typeof LV229 !== "undefined", leagues: [] };
    for (const L of S.leagues) {
      let M = null; try { M = withLeague ? withLeague(L, () => myMatchup(L)) : myMatchup(L); } catch (e) { try { M = myMatchup(L); } catch (e2) {} }
      if (!M) continue;
      const pl = {}; for (const side of [M.A, M.B]) for (const r of side.rows || []) if (r.p) pl[r.p.name] = Math.round(wkProj(r.p) * 10) / 10;
      out.leagues.push({ id: String(L.id).slice(-4), wpA: Math.round(M.wpA * 1e4) / 1e4, projA: Math.round(M.A.proj * 10) / 10, projB: Math.round(M.B.proj * 10) / 10,
        d229A: Math.round((M.A.d229 || 0) * 10) / 10, d229B: Math.round((M.B.d229 || 0) * 10) / 10, left: M.left, players: pl });
    }
    return out;
  });
}
(async () => {
  const b = await chromium.launch();
  const [a, c] = await Promise.all([grab(b, LIVE), grab(b, SITE)]);
  console.log("live mode", a.mode, "v229", a.has229, "| preview mode", c.mode, "v229", c.has229);
  let bad = 0, moved = 0;
  for (const x of c.leagues) {
    const y = a.leagues.find(z => z.id === x.id); if (!y) continue;
    const dwp = Math.abs(x.wpA - y.wpA);
    console.log(`league ..${x.id} win% live ${y.wpA} preview ${x.wpA} (diff ${dwp.toFixed(4)}) | proj live ${y.projA}-${y.projB} preview ${x.projA}-${x.projB} | d229 ${x.d229A}/${x.d229B} | left ${JSON.stringify(x.left)}`);
    if (dwp > .01) bad++;
    for (const [n, v] of Object.entries(x.players)) { const w = y.players[n]; if (w != null && Math.abs(w - v) >= .1) { moved++; console.log(`   ${n}: live ${w} -> preview ${v}`); } }
  }
  console.log(`SUMMARY leagues ${c.leagues.length} winpct_mismatch ${bad} players_moved ${moved}`);
  await b.close(); process.exit(bad ? 1 : 0);
})();
