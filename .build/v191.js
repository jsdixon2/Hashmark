/* ===== v191: sign-in wordmark (owner: "the login screen removed the logo"). brandMarks() only ran on render and
   shellPost, so a gate drawn later (boot, Sleeper retry, sign-out) kept the plain "Hashmark" text. The gate now
   converts its wordmark every time it is drawn: mark + lowercase "hashmark", sized for the sign-in hero. ===== */
gateShow=(function(prev){return function(){const o=prev.apply(this,arguments);try{const g=document.getElementById("gate");if(g)brandMarks(g);}catch(e){}return o;};})(gateShow);
document.head.insertAdjacentHTML("beforeend",`<style id="v191css">.gate .wm.v90{font-size:46px!important;gap:12px;justify-content:center;color:#fff}.gate .wm.v90 .hmk{width:46px;height:46px}</style>`);
try{const g=document.getElementById("gate");if(g)brandMarks(g);}catch(e){}
