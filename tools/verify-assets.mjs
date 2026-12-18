// No network requests. Pass a directory of original Poly Haven maps to
// additionally check all 42 inputs named in docs/source-maps.sha256.
import { strict as assert } from 'node:assert';
import {readFileSync, readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
function verify(manifest,root,count){
  const lines=readFileSync(manifest,'utf8').trim().split(/\r?\n/);
  const names=new Set();
  for(const line of lines){
    const [sha,file]=line.split('  ');
    assert.ok(/^[a-f0-9]{64}$/.test(sha)&&/^(?:(?:floors|walls)\/)?[a-zA-Z0-9_]+\.(?:jpg|webp)$/.test(file));
    const digest=createHash('sha256').update(readFileSync(join(root,file))).digest('hex');
    assert.equal(digest,sha,file);
    names.add(file);
  }
  assert.equal(names.size,count);
  console.log(count+' maps match '+manifest);
  return names;
}
const maps=verify('docs/runtime-maps.sha256','assets',30);
for(const name of readdirSync('assets',{recursive:true})){
  if(/\.(?:jpg|webp|png|avif|jpeg|ttf|woff2?|otf|wav|ogg|mp3)$/i.test(name)){
    const file=name.replaceAll('\\','/');
    assert.ok(maps.has(file)||file==='art/freestyle.png','Unlisted media '+name);
  }
}
if(process.argv[2])verify('docs/source-maps.sha256',process.argv[2],42);
const licence=readFileSync('node_modules/three/LICENSE','utf8').replaceAll('\r','').trim();
const html=readFileSync(process.env.HAEMU_FILE||'index.html','utf8').replaceAll('\r','');
assert.ok(html.includes(licence),'Three.js notice missing');
console.log('Three.js licence included in HTML');
