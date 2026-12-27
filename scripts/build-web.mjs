import {spawnSync} from 'node:child_process';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const build=spawnSync('moon',['build','--target','js','--release','--frozen','cmd/web'],{cwd:root,stdio:'inherit'});
if(build.error) throw build.error;
if(build.status!==0) process.exit(build.status||1);
const read=p=>readFileSync(resolve(root,p),'utf8');
const engine=read('_build/js/release/build/cmd/web/web.js');
const app=read('web/app.js'),css=read('web/style.css');
if(/<\/script/i.test(engine)||/<\/script/i.test(app)||/<\/style/i.test(css)) throw Error('Unexpected closing inline element');
const examples=JSON.stringify({clean:read('examples/short.txt'),issues:read('examples/problems.txt')}).replace(/</g,'\\u003c');
const html=read('web/index.html')
.replace('<!--STYLE-->',()=>'<style>'+css+'</style>')
.replace('<!--ENGINE-->',()=>'<script>'+engine+'</script>')
.replace('<!--EXAMPLES-->',()=>'<script>globalThis.MoonDraftExamples='+examples+';</script>')
.replace('<!--APP-->',()=>'<script>'+app+'</script>');
const dir=resolve(root,'_build/web');mkdirSync(dir,{recursive:true});
const file=resolve(dir,'index.html');writeFileSync(file,html,'utf8');
console.log('Offline webpage: '+file+' ('+Buffer.byteLength(html)+' bytes)');
