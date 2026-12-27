import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {resolve,dirname} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {performance} from 'node:perf_hooks';
import {runInNewContext} from 'node:vm';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const read=p=>readFileSync(resolve(root,p),'utf8');
const engine=read('_build/js/release/build/cmd/web/web.js');
const sandbox={};
runInNewContext(engine,sandbox);
const audit=(text,start=1,end=0,min=0,repeat=20,short=false)=>JSON.parse(sandbox.MoonDraftCheck.audit(text,start,end,min,repeat,short));
for(const [p,end,short] of [['examples/clean.txt',0,false],['examples/problems.txt',5,false],['examples/short.txt',2,true]]){
  const expected=spawnSync('moon',['run','--target','js','cmd/main','--',p,'--start=1','--end='+end,'--short='+(short?1:0)],{cwd:root,encoding:'utf8',maxBuffer:1024*1024});
  assert.equal(expected.status,0,expected.stderr);
  assert.deepEqual(audit(read(p),1,end,0,20,short),JSON.parse(expected.stdout),'browser bridge must match CLI exactly');
}
const chunks=[],paragraphs=8,chapters=400;
const phrase='这是一个完全虚构的回归测试段落。测试用的每个章节和段落都具有单独的索引，检查时不需要任何私人稿件。';
let han=0,nonspace=0;
for(let i=1;i<=chapters;i++){
  chunks.push('第'+i+'章 测试章节');
  for(let j=1;j<=paragraphs;j++){
    const body=phrase+'编号'+i+'-'+j+'。';
    chunks.push('　　'+body);
    han += [...body].filter(c=>/\p{Script=Han}/u.test(c)).length;
    nonspace += [...body].length;
  }
}
chunks.push('（全文完）');
const synthetic=chunks.join('\n');
assert.ok(Buffer.byteLength(synthetic)<2*1024*1024);
const start=performance.now(),report=audit(synthetic,1,chapters),elapsed=performance.now()-start;
assert.equal(report.chapters.length,chapters);assert.equal(report.findings.length,0);
assert.equal(report.han,han);assert.equal(report.nonspace,nonspace);
assert.equal(report.end_marker_line,chunks.length);
assert.equal(report.chapters.reduce((sum,c)=>sum+c.paragraphs,0),chapters*paragraphs);
console.log('Browser bridge matches CLI for 3 fixtures; 400 chapters, '+han+' Han characters, '+Buffer.byteLength(synthetic)+' UTF-8 bytes in '+elapsed.toFixed(1)+' ms (synthetic, one measured run).');

const idx=process.argv.indexOf('--browser');
if(idx!==-1){
  const exe=process.argv[idx+1];assert.ok(exe,'provide installed Chrome/Edge executable path');
  const dir=resolve(root,'_build/web');mkdirSync(dir,{recursive:true});
  const injected=String.raw`
<script>
(async()=>{
const g=id=>document.getElementById(id), assert=(ok,msg)=>{if(!ok)throw Error(msg)}, wait=ms=>new Promise(r=>setTimeout(r,ms));
async function ready(){for(let i=0;i<100;i++){if(g('status').classList.contains('ok'))return;await wait(30);}throw Error('audit did not finish: '+g('status').textContent)}
const check=(id,val)=>assert(g(id).textContent===val,id+' expected '+val+' got '+g(id).textContent);
try{
assert(!document.querySelector('script[src],link[href],img[src]'),'unexpected external asset');
assert(document.querySelector('meta[http-equiv="Content-Security-Policy"]').content.includes("connect-src 'none'"),'network blocked');
g('demoClean').click();await ready();check('chapterCount','2');check('issueCount','0');
assert(g('completion').textContent.includes('6'),'completion line');
assert(!g('download').disabled,'download enabled');
let exported=null; const origCreate=URL.createObjectURL,origClick=HTMLAnchorElement.prototype.click;
URL.createObjectURL=b=>{exported=b;return origCreate.call(URL,b)};
HTMLAnchorElement.prototype.click=function(){assert(this.download==='moondraft-report.json','report filename')};
g('download').click();URL.createObjectURL=origCreate;HTMLAnchorElement.prototype.click=origClick;
assert(exported&&JSON.parse(await exported.text()).schema==='moondraft-audit/v1','export JSON');
assert(!(await exported.text()).includes(g('manuscript').value),'export does not contain raw manuscript');
g('demoIssues').click();await ready();check('chapterCount','4');check('issueCount','9');
g('filter').value='MISSING_CHAPTER';g('filter').dispatchEvent(new Event('change'));
assert(g('issues').querySelectorAll('.issue').length===2,'filter missing chapters');
g('filter').value='all';g('filter').dispatchEvent(new Event('change'));
const first=g('issues').querySelector('button:not(:disabled)');assert(first,'line button');first.click();
assert(g('manuscript').selectionEnd>g('manuscript').selectionStart,'line selection');
g('start').value='9';g('end').value='1';g('audit').click();
assert(g('status').classList.contains('error'),'invalid bounds blocked');
const raw='　　导语。\n1\n　　甲。\n（完）';
const dt=new DataTransfer();dt.items.add(new File([raw],'synthetic.txt',{type:'text/plain'}));
g('file').files=dt.files;g('file').dispatchEvent(new Event('change'));
for(let i=0;i<100&&g('manuscript').value!==raw;i++)await wait(20);
assert(g('manuscript').value===raw,'file reading');g('format').value='short';g('start').value='1';g('end').value='1';g('audit').click();await ready();check('chapterCount','1');check('issueCount','0');
const bad=new DataTransfer();bad.items.add(new File([new Uint8Array([255,254])],'bad.txt'));g('file').files=bad.files;g('file').dispatchEvent(new Event('change'));
for(let i=0;i<100&&!g('status').classList.contains('error');i++)await wait(20);
assert(g('status').classList.contains('error')&&g('manuscript').value===raw,'invalid UTF-8 no replacement');
g('manuscript').value='A'.repeat(2*1024*1024+1);g('audit').click();assert(g('status').classList.contains('error'),'size limit');
g('clear').click();assert(g('download').disabled,'clear invalidates report');check('chapterCount','—');
g('demoIssues').click();await ready();
document.body.dataset.webSmoke='passed';
}catch(err){document.body.dataset.webSmoke='failed';document.body.dataset.webSmokeReason=err.message;}
})();
</script>`;
  const testfile=resolve(dir,'browser-test.html');writeFileSync(testfile,read('_build/web/index.html').replace('</body>',injected+'</body>'),'utf8');
  const screenshot=resolve(dir,'browser-test.png');
  const profile=resolve(dir,'isolated-profile-'+Date.now());
  const response=spawnSync(exe,['--headless=new','--disable-gpu','--disable-background-networking','--disable-component-update','--disable-sync','--disable-extensions','--no-first-run','--no-default-browser-check','--user-data-dir='+profile,'--virtual-time-budget=12000','--window-size=1440,1100','--screenshot='+screenshot,'--dump-dom',pathToFileURL(testfile).href],{encoding:'utf8',timeout:45000,maxBuffer:8*1024*1024});
  if(response.error)throw response.error;
  assert.equal(response.status,0,response.stderr?.slice(-1000));
  assert.ok(/data-web-smoke="passed"/.test(response.stdout),response.stdout.match(/data-web-smoke-reason="[^"]*"/)?.[0]||'Browser smoke did not complete');
  console.log('Real Chromium file:// UI smoke passed: examples, filter, line navigation, bounds, local UTF-8 input, malformed UTF-8, size guard, report export, clear and CSP. Screenshot: '+screenshot);
}
