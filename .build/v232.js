/* ===== v232: box-score redesign (owner 2026-12-28: v231 "doesn't look any different. Do better"; PREVIEW, not merged) =====
   v231 changed fonts and labels only; the AI look is the layout. v232: pure black + one grey surface; scores and stats in
   Barlow Condensed (scoreboard numerals, self-hosted OFL); hub tile grids -> one grouped list (title left, number right,
   chevron); top pill tabs -> plain text tabs with an underline; Huddle move = plain block (no glowing border); roster
   glance boxes -> box-score strip; floating dock -> flat tab bar; orange bars -> grey (orange = yours / live / action).
   Display only: no numbers or routes change. */
(function () {
  const css = `
@font-face{font-family:"Barlow Condensed";font-style:normal;font-weight:600;font-display:swap;src:url(fonts/barlow-condensed-latin-600-normal.woff2) format("woff2")}
@font-face{font-family:"Barlow Condensed";font-style:normal;font-weight:700;font-display:swap;src:url(fonts/barlow-condensed-latin-700-normal.woff2) format("woff2")}
:root{--fn:"Barlow Condensed",-apple-system,system-ui,sans-serif;--r:14px;--accg:var(--acc)!important}
:root[data-theme="dark"],:root:not([data-theme="light"]){--bg:#000!important;--panel:#161616!important;--panel2:#222!important;--line:#2B2B2B!important;--ink:#F2F2F2!important;--muted:#8E8E8E!important;--glass:rgba(0,0,0,.86)!important}
:root[data-theme="light"]{--bg:#F2F2F2!important;--panel:#fff!important;--panel2:#EAEAEA!important;--line:#E2E2E2!important;--ink:#0A0A0A!important;--muted:#6B6B6B!important}
#view .pgtitle h1{color:var(--ink)!important;font-size:32px!important;font-weight:700!important;letter-spacing:-.02em!important}
#view h2{font-size:20px!important;font-weight:700!important;letter-spacing:-.01em!important}
h2.hdmore{margin:30px 0 10px!important}
/* numbers */
.num,.tb,.hdsc,.hdsc b,.hdwp,.stbig,.kpis b,.hrow b.num,.mv,.hxlab{font-family:var(--fn)!important;font-weight:600!important;letter-spacing:0!important;font-variant-numeric:tabular-nums}
.hdsc{font-size:26px!important}.hdsc i{font-family:var(--fb);font-size:13px;color:var(--muted);font-style:normal;margin:0 4px}
.hdwp{font-size:24px!important;color:var(--ink)!important;white-space:nowrap}
.hdwp::before{display:none!important}
.hdm .hdrow{grid-template-columns:minmax(0,1fr) auto 62px!important}
/* cards: one surface, no borders or shadows */
section.pan,.tile,.rtile{border:0!important;box-shadow:none!important}
section.pan{background:var(--panel)!important;border-radius:14px!important}
/* hub tiles -> grouped list */
#view .tiles{display:block!important;background:var(--panel);border-radius:14px;overflow:hidden;padding:0!important}
#view .tiles>.tile,#view .tiles>.rtile{display:grid!important;grid-template-columns:minmax(0,1fr) auto 14px;grid-template-areas:"n b c" "s b c" "d d d";align-items:center;column-gap:12px;row-gap:2px;
 width:100%!important;box-sizing:border-box!important;min-height:0!important;padding:13px 16px!important;border-radius:0!important;background:none!important;border-top:1px solid var(--line)!important;transform:none!important}
#view .tiles>:first-child{border-top:0!important}
#view .tiles>*::after{content:"";grid-area:c;width:7px;height:7px;border-right:2px solid var(--muted);border-top:2px solid var(--muted);transform:rotate(45deg);opacity:.7}
#view .tiles .tn{grid-area:n;font-size:16px!important;font-weight:600!important;color:var(--ink)!important;text-transform:none!important;letter-spacing:0!important}
#view .tiles .tn svg,#view .tiles .tn>svg{display:none!important}
#view .tiles .tb{grid-area:b;font-size:24px!important;text-align:right;max-width:46vw;color:var(--ink)}
#view .tiles .tsb{grid-area:s;font-size:13px!important;color:var(--muted)!important}
#view .tiles .tbd{grid-area:d;margin-top:8px;border-top:1px solid var(--line);padding-top:6px}
#view .tiles .mrow{padding:5px 0}
/* top tabs: text + underline */
.htabs{gap:22px!important;padding-bottom:0!important;border-bottom:1px solid var(--line);flex-wrap:nowrap!important;overflow-x:auto;scrollbar-width:none}
#chrome .htabs button,#chrome .htabs button.on,#chrome .htabs button:not(.on),.htabs button,.htabs button.on{cursor:pointer;flex:0 0 auto!important;white-space:nowrap!important;padding:10px 0 9px!important;min-height:0!important;font-size:15px!important;font-weight:600!important;color:var(--muted)!important;border:0!important;border-bottom:2px solid transparent!important;background:none!important;box-shadow:none!important;border-radius:0!important;outline:0}
#chrome .htabs button.on,.htabs button.on{color:var(--ink)!important;border-bottom-color:var(--ink)!important}
.htabs button::before,.htabs button::after{display:none!important}
/* Huddle move: plain block, orange only on the action */
.hdmove{border:0!important;background:none!important;padding:6px 0 16px!important;border-bottom:1px solid var(--line)!important;border-radius:0!important}
.hdmove b{font-size:22px!important;letter-spacing:-.01em}
.hdmove .hdk{color:var(--acc)!important}
/* roster glance boxes -> box-score strip */
.kpis{background:none!important;border:0!important;gap:0!important;grid-template-columns:repeat(3,1fr)!important}
.kpis>div{background:none!important;border:0!important;border-top:1px solid var(--line)!important;border-radius:0!important;padding:12px 8px 12px 0!important;box-shadow:none!important}
.kpis>div::before,.kpis>div::after{display:none!important}
#view .kpis>div{background:none!important}
.kpis b{font-size:28px!important;line-height:1.05}
.kpis span{font-size:12px!important;color:var(--muted)!important}
/* bars: grey, orange stays for win chance (v142) */
.hvb i,.mb i,.m99bar{background:color-mix(in srgb,var(--ink) 38%,transparent)!important}
/* status pills -> coloured text */
.pill.sm.hot,.pill.sm.soft,.tt.sell,.tt.buy{background:none!important;border:0!important;padding:0 6px 0 0!important;box-shadow:none!important}
.pill.sm.hot,.tt.sell{color:var(--bad)!important}.pill.sm.soft{color:var(--muted)!important}
/* player tiles: flat team colour */
.mono{background:var(--c1)!important;box-shadow:none!important}
.mono::before,.mono::after{display:none!important}
.tbg,.jt{box-shadow:none!important}
/* dock: flat tab bar */
.dock{left:0!important;right:0!important;bottom:0!important;width:auto!important;max-width:none!important;transform:none;border-radius:0!important;border:0!important;border-top:1px solid var(--line)!important;
 box-shadow:none!important;background:var(--glass)!important;padding-bottom:max(6px,env(safe-area-inset-bottom))!important;margin:0!important}
`;
  const st = document.createElement("style"); st.id = "us232"; st.textContent = css; document.head.appendChild(st);
})();
/* /v232 */
