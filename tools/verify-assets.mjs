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
const mural=readFileSync('assets/art/freestyle.png');
const checksum=createHash('sha256').update(mural).digest('hex');
assert.ok(readFileSync('assets/art/README.md','utf8').includes(checksum),'Mural differs from its provenance note');
console.log('Mural matches assets/art/README.md');
for(const name of readdirSync('assets',{recursive:true})){
  if(/\.(?:jpg|webp|png|avif|jpeg|gif|bmp|svg|ttf|woff2?|otf|wav|ogg|mp3|flac|mp4|m4a|glb|gltf|fbx|hdr|exr)$/i.test(name)){
    const file=name.replaceAll('\\','/');
    assert.ok(maps.has(file)||file==='art/freestyle.png','Unlisted media '+name);
  }
}
if(process.argv[2])verify('docs/source-maps.sha256',process.argv[2],42);
const licence=readFileSync('node_modules/three/LICENSE','utf8').replaceAll('\r','').trim();
const html=readFileSync(process.env.HAEMU_FILE||'index.html','utf8').replaceAll('\r','');
assert.ok(readFileSync('THIRD_PARTY.md','utf8').replaceAll('\r','').includes(licence),'Three.js terms missing from notices');
assert.ok(html.includes(licence),'Three.js notice missing');
const assets=[...maps,'art/freestyle.png','irradiance.bin','first-light.bin'];
assert.equal(createHash('sha256').update(readFileSync('assets/first-light.bin')).digest('hex'),
  'be539b3cd7173cace7873af4b5e7175a77d11f321ae5411b6e013536a0dd0a08','Initial lightmap must match v1.0.0');
const web=html.includes('property="og:image"');
for(const name of assets){
  const path='assets/'+name;
  const bytes=readFileSync(path);
  const payload=web?'./'+path+'?v='+createHash('sha256').update(bytes).digest('hex').slice(0,12):bytes.toString('base64');
  assert.ok(html.includes(payload),'Build does not contain the current '+name);
}
console.log(assets.length+' texture, mural and lightmap references verified');
console.log('Three.js licence included in HTML');
