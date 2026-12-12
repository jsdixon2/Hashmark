// Which tested adjustments the live site is running (numbers/flags only).
const {chromium}=require('playwright');const SITE=process.env.SITE||'https://hashmarkff.com/';
(async()=>{const b=await chromium.launch();const p=await b.newPage();await p.goto(SITE,{waitUntil:'domcontentloaded'});await p.waitForTimeout(4000);
 const o=await p.evaluate(()=>{const t=k=>{try{return eval('typeof '+k)!=='undefined';}catch(e){return false;}};
  return {p217_OUT217:t('OUT217'),v217_edge:String(typeof exploits==='function'&&exploits).length>0&&document.documentElement.innerHTML.includes('Hashmark projects'),
   p218_IR218:t('IR218'),p218_OW218:t('OW218'),p218_labels:document.documentElement.innerHTML.includes('Running hot, partly real'),
   p219_Q219:t('Q219'),p219_V219:t('V219'),p219_offseasonOnNow:t('inj219On')?inj219On():null,lgcal_nc216:t('nc216'),v213_MH213:t('MH213')};});
 console.log('LIVE',JSON.stringify(o));await b.close();})();
