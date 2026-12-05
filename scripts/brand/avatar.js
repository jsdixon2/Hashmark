// Instagram profile picture (1080x1080): the pylon mark centred on black with a soft orange glow; safe inside the circle crop.
const {chromium}=require('playwright');const out=process.argv[2]||'marketing/instagram/profile/avatar.png';
const MARK=`<svg viewBox="10 10 80 80" width="560" height="560"><rect x="12" y="44.5" width="76" height="11" rx="5.5" fill="#F5F5F7"/><rect x="20" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="12.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="20" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/><rect x="66" y="60.5" width="14" height="27" rx="3" fill="#E85A0C"/></svg>`;
(async()=>{const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1080}});
await p.setContent(`<body style="margin:0;width:1080px;height:1080px;background:radial-gradient(50% 50% at 50% 50%,rgba(232,90,12,.28),transparent 70%),#06070A;display:flex;align-items:center;justify-content:center">${MARK}</body>`);
await p.screenshot({path:out});await b.close();console.log('wrote',out);})();
