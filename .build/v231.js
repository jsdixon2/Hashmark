/* ===== v231: "unslop" visual pass (owner 2026-12-27: make the app not read as AI-generated; PREVIEW, not merged) =====
   From the 18-screen audit: (1) system fonts (SF on Apple devices) instead of the Space Grotesk + Inter pairing, tabular
   numbers; wordmark keeps Exo 2. (2) orange only means "yours" / live / action: page titles, the tick before every h2 and
   small orange kickers go neutral. (3) one quiet label style: no spaced-out capitals. (4) grouped sections instead of
   bordered cards inside cards. (5) no self-grading badges (Report card) or trait chips (Locker). (6) empty placeholder
   tiles and "Depth only" waiver rows that would lose points are hidden. (7) names wrap to two lines instead of "...".
   (8) the 🎲 emoji goes; underlines under every name go (names stay tappable). Display-only: no numbers change. */
const US231 = { on: true };
const SKILLS_TRAITS231 = (function () { try { return new Set(Object.values(LBLS).flat()); } catch (e) { return new Set(); } })();
(function () {
  const css = `
:root{--fb:-apple-system,BlinkMacSystemFont,"SF Pro Text","Helvetica Neue",system-ui,"Segoe UI",Roboto,sans-serif!important;
 --fd:-apple-system,BlinkMacSystemFont,"SF Pro Display","Helvetica Neue",system-ui,"Segoe UI",Roboto,sans-serif!important}
body,button,input,select,textarea{font-family:var(--fb)!important}
h1,h2,h3,.hxlab,.stbig,.num,.hdsc,.hdwp,.tb{font-family:var(--fd)!important;letter-spacing:-.01em!important}
.num,.stbig,.hdsc,.hdwp,.tb,td,.rv,.vv{font-variant-numeric:tabular-nums}
#view .pgtitle h1{color:var(--text)!important;font-weight:700!important}
#view h2::before{display:none!important;content:none!important}
.eyebrow,.mk,.ctxl,.hxk span,.tbl th,.tag,.tn,.rtile .tn,.stk,.vk,.tt,.mcap,.lgall,.swdiv,.phteam,.phg span,.thc,.wrth,.palg,.sklgk,
.hdmove .hdk,.scbtn .sck,.awk,.wtag,.cf,.flag,.dvs em,.livep,.lv,.wmsub,.jt em,.nfth{
 text-transform:none!important;letter-spacing:0!important;font-weight:600!important}
.eyebrow,.mk,.ctxl,.awk,.wtag,.hdmove .hdk{color:var(--muted)!important;font-size:12px!important}
.tag{font-size:11.5px!important}
section.pan section.pan,.pan .pan{background:transparent!important;border:0!important;box-shadow:none!important;padding-left:0!important;padding-right:0!important}
section.pan,.tile{border-color:transparent!important;box-shadow:none!important}
.lnk,.lnk2,.sst b,.wrp [data-go],.wrlink,.pkf,.slotrow .lnk.mxc>b:first-child{text-decoration:none!important}
.ell,.mn,.lgt,.lm178n,.mhd h2,.mhd .sub,.psrow .tn,.lgs .tn,.rw180n b,.slotrow .lnk b,.tw .c-tm b,.phg b,.hb .hl,.db .dl{
 white-space:normal!important;overflow:hidden!important;text-overflow:clip!important;display:-webkit-box!important;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.us231hide{display:none!important}
.e8row>.cf,.tm177li{display:none!important}
`;
  const st = document.createElement("style"); st.id = "us231"; st.textContent = css; document.head.appendChild(st);
})();
const US231_EMPTY = /^(none right now|nothing to show yet|nothing worth adding|nothing pressing|no trade ideas right now|wire is thin|0 urgent across your leagues|0 trade ideas)$/i;
function us231() {
  try {
    if (!US231.on) return; const v = document.getElementById("view"); if (!v) return; const r = (location.hash || "").slice(1) || "home";
    // empty placeholder tiles
    for (const t of v.querySelectorAll(".tile,.rtile")) {
      const tx = (t.innerText || "").split("\n").map(x => x.trim()).filter(Boolean);
      if (tx.some(x => US231_EMPTY.test(x)) || tx.some(x => x === "–" || x === "-")) t.classList.add("us231hide");
    }
    // self-grading badges on the Report card
    // self-grading badges on the Report card: hidden by CSS (.e8row>.cf)
    // trait chips in the Locker (persona title kept)
    if (r === "stats") for (const e of v.querySelectorAll(".chip,.tag,.pill")) if (SKILLS_TRAITS231.has((e.textContent || "").trim())) e.classList.add("us231hide");
    // waiver rows that would lose points ("Depth only")
    for (const e of v.querySelectorAll("*")) if (e.children.length === 0 && (e.textContent || "").trim() === "Depth only") { const row = e.closest(".wrow,.row,.wcard,.wv,[class*=row]"); if (row && row !== v) row.classList.add("us231hide"); }
    // the lone emoji
    // the lone emoji (span.tm177li) is hidden by CSS
    // Home: the fourth "live" signal
    if (r === "home") for (const p of v.querySelectorAll("p")) if (/update every 30 seconds\.?$/.test((p.textContent || "").trim())) p.classList.add("us231hide");
  } catch (e) {}
}
render = (function (prev) { return function (...a) { const out = prev.apply(this, a); try { requestAnimationFrame(us231); setTimeout(us231, 400); } catch (e) {} return out; }; })(render);
/* /v231 */
