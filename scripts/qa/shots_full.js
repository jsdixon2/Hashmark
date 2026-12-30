// Full-page phone screenshots of the main screens (live demo) + the landing page, for design review. Prints SHOTB64 <name> <jpeg>.
const { chromium } = require("playwright");
const SITE = process.env.SITE || "https://hashmarkff.com/", W = +(process.env.WIDTH || 390);
const ROUTES = (process.env.NAMES || "home,myteam,roster,matchup,gm,moves,waivers,players,trade,trade-calc,scout,devy,stats,wire,gameday,report,legal").split(",");
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: 844 }, deviceScaleFactor: 1, serviceWorkers: "block", colorScheme: "dark", bypassCSP: true });
  const p = await ctx.newPage();
  await p.goto(SITE, { waitUntil: "domcontentloaded" }); await p.waitForTimeout(3500);
  const land = await p.screenshot({ type: "jpeg", quality: 50, fullPage: true }); console.log("SHOTB64 landing " + land.toString("base64"));
  await p.click("text=Preview with a demo league", { timeout: 15000 }).catch(() => {});
  for (let i = 0; i < 60; i++) { if (await p.evaluate(() => typeof S !== "undefined" && S.leagues && S.leagues.length > 0 && !(typeof WARM202 !== "undefined" && WARM202))) break; await p.waitForTimeout(1000); }
  await p.waitForTimeout(12000);
  for (const r of ROUTES) {
    await p.evaluate(x => { location.hash = x; }, r); await p.waitForTimeout(3500);
    const buf = await p.screenshot({ type: "jpeg", quality: 50, fullPage: true }); console.log("SHOTB64 " + r + " " + buf.toString("base64"));
  }
  await b.close();
})();
