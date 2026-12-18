import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {buildWorld} from '../src/scene/world.mjs';
import {atlasWidth} from '../src/scene/mesh.mjs';
import {SUN,SUN_COLOR} from '../src/scene/palette.mjs';
import {Walker,validFooting,STOPS} from '../src/engine/navigation.mjs';
import {tourAt,duration,FOOTFALLS} from '../src/engine/tour.mjs';

const world=buildWorld(true);
const walker=new Walker(world.colliders);

test('Offline irradiance was baked from the current scene',()=>{
  const bake=JSON.parse(readFileSync('assets/bake.json','utf8'));
  assert.equal(world.height,bake.height);
  assert.equal(world.samples,bake.samples);
  assert.equal(world.charts.length,bake.charts*31);
  const header=Buffer.alloc(36);
  [atlasWidth,world.height,world.charts.length/31].forEach((k,i)=>header.writeUInt32LE(k,i*4));
  [...SUN,...SUN_COLOR].forEach((v,i)=>header.writeFloatLE(v,12+4*i));
  const hash=createHash('sha256').update(header).update(Buffer.from(world.charts.buffer)).digest('hex');
  assert.equal(hash,bake.sha256,'Lighting out of date. Run npm run bake');
  const irradiance=gunzipSync(readFileSync('assets/irradiance.bin'));
  assert.equal(irradiance.length,atlasWidth*world.height*4);
  assert.ok(irradiance.some(v=>v>120));
});
test('Charts fit the atlas and never overlap',()=>{
  const used=new Uint8Array(atlasWidth*world.height);
  let pixels=0;
  for(let j=0;j<world.charts.length;j+=31){
    const [x,y,w,h]=world.charts.subarray(j,j+4);
    assert.ok(x>=0&&y>=1&&w>=1&&h>=1&&x+w<=atlasWidth&&y+h<=world.height);
    for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++){
      assert.equal(used[v*atlasWidth+u]++,0);pixels++;
    }
  }
  assert.equal(world.samples,pixels);
});
test('All vertices have normals, chart coordinates and valid indices',()=>{
  for(const b of Object.values(world.batches)){
    assert.ok(b.position.every(Number.isFinite)&&b.normal.every(Number.isFinite)&&b.uv.every(Number.isFinite));
    assert.equal(b.position.length,b.normal.length);
    assert.equal(b.uv.length,b.color.length);
    assert.ok(b.index.every(i=>i<b.position.length/3));
    for(let i=0;i<b.normal.length;i+=3){
      const len=Math.hypot(b.normal[i],b.normal[i+1],b.normal[i+2]);
      assert.ok(Math.abs(len-1)<.004,b.name+' degenerate normal at '+i);
    }
  }
});
test('Every spawn and every 1/30 second of the tour is reachable',()=>{
  assert.equal(duration,32);
  for(const s of [...STOPS,...Array.from({length:duration*30},(_,i)=>tourAt(i/30))]){
    walker.place(s);
    assert.ok(validFooting(walker.x,walker.z,walker.floor,world.colliders),s.name||s.p);
  }
});
test('Tour footfalls keep pace with the camera and water surface',()=>{
  let last=0,wet=0;
  for(const {x,y,z,time,idx,wet:damp} of FOOTFALLS){
    assert.ok(time>last&&time<duration);
    last=time;
    const s=tourAt(time);
    assert.equal(idx,s.idx);
    assert.ok(Math.hypot(x-s.p[0],z-s.p[2])<.14);
    assert.ok(validFooting(x,z,y,world.colliders));
    if(damp){
      assert.ok(y===-1.62||x>11.7);
      wet++;
    }
  }
  assert.ok(wet>6&&wet<FOOTFALLS.length/2);
});
test('Stair flights, annex entrances, walls and pool edges',()=>{
  walker.place(STOPS[0]);
  walker.walk(0,-11);assert.equal(walker.floor,-1.62);
  walker.walk(0,11);assert.equal(walker.floor,0);
  function place(x,z){walker.place({p:[x,1.63,z],look:[x,1.63,z-1]});}
  place(9,14);
  walker.walk(0,-19);assert.equal(walker.floor,3.75);
  walker.walk(0,19);assert.equal(walker.floor,0);
  for(const z of [-4.32,-10.81]){
    place(9,z);walker.walk(5,0);assert.ok(walker.x>13.98);
    walker.walk(-5,0);assert.ok(walker.x<9.02);
  }
  place(9,-7.382);walker.walk(12,0);assert.ok(walker.x<11.4);
  place(6.14,0);walker.walk(-5,0);assert.ok(walker.x>5.4);
  place(8.19,13.81);walker.walk(0,18);assert.ok(walker.z<15);
});
