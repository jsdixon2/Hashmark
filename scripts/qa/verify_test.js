// Checks scripts/ig/verify.js's post.verify mode against live Sleeper: only the listed names are checked (a retired player
// elsewhere in the caption is ignored), healthy projected players pass, an IR player fails. Usage: node scripts/qa/verify_test.js
const fs=require('fs'),os=require('os'),path=require('path'),{execFileSync}=require('child_process');
const run=(names,caption)=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'vt'));fs.writeFileSync(path.join(d,'post.json'),JSON.stringify({ok:true,checks:[],caption,verify:names,verifyMode:'week'}));
  const out=execFileSync('node',[path.join(__dirname,'..','ig','verify.js'),'histreel',d]).toString().trim();const p=JSON.parse(fs.readFileSync(path.join(d,'post.json')));return [p.ok,out];};
const cap='Clinton Portis (RB, DEN) vs KC: 254 yards from scrimmage. Also Priest Holmes.';
console.log('healthy :',JSON.stringify(run(['Jaxon Smith-Njigba','Amon-Ra St. Brown','Justin Jefferson'],cap)));
console.log('with IR :',JSON.stringify(run(['Jaxon Smith-Njigba','Malik Willis'],cap)));
console.log('no list (old behaviour, histreel = past tense):',JSON.stringify((()=>{const d=fs.mkdtempSync(path.join(os.tmpdir(),'vt'));fs.writeFileSync(path.join(d,'post.json'),JSON.stringify({ok:true,checks:[],caption:cap}));return execFileSync('node',[path.join(__dirname,'..','ig','verify.js'),'histreel',d]).toString().trim();})()));
