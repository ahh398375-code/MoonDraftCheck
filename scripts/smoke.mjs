import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';
const hash = p => createHash('sha256').update(readFileSync(p)).digest('hex');
const run = (p, opts = []) => {
  const before = hash(p);
  const r = spawnSync('moon', ['run','--target','js','cmd/main','--',p,...opts],{encoding:'utf8',maxBuffer:1024*1024});
  assert.equal(r.status, 0, r.stderr || r.error?.message);
  const report = JSON.parse(r.stdout);
  assert.equal(hash(p),before,'input must remain unchanged');
  assert.equal(report.schema,'moondraft-audit/v1');
  return report;
};
const clean = run('examples/clean.txt');
assert.equal(clean.chapters.length,2);
assert.equal(clean.findings.length,0);
const broken = run('examples/problems.txt',['--end=5']);
for (const code of ['CHAPTER_SEQUENCE','DUPLICATE_NUMBER','DUPLICATE_PARAGRAPH','INDENT','UNCLOSED_QUOTE','EMPTY_CHAPTER','MISSING_CHAPTER']) {
  assert.ok(broken.findings.some(x=>x.code===code),code);
}
assert.deepEqual(broken.findings.filter(x=>x.code==='MISSING_CHAPTER').map(x=>x.chapter),[2,5]);
console.log('3 smoke assertions groups passed; source hashes unchanged');
