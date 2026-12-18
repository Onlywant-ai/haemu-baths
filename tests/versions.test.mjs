import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {PerspectiveCamera,Vector3} from 'three';
import {ClassicWalker,Walker,switchWalker} from '../src/engine/navigation.mjs';
import {tourAt,classicTourAt,CLASSIC_STEPS,FOOTFALLS} from '../src/engine/tour.mjs';
import {recordTake,resumeTake,takeAt} from '../src/engine/walk-take.mjs';
import {buildWorld} from '../src/scene/world.mjs';
import {World} from '../src/scene/mesh.mjs';
import {garden} from '../src/scene/garden.mjs';

// Round well below any visible change so a platform-dependent final bit in
// the trigonometric functions does not invalidate the archived camera poses.
const archive=rows=>createHash('sha256').update(JSON.stringify(
  rows.map(row=>row.map(v=>Math.round(v*1e7))))).digest('hex');

test('the initial hall tour and its v1.1.1 contact schedule are preserved',()=>{
  const path=Array.from({length:3841},(_,i)=>{
    const s=classicTourAt(i/120);
    return [...s.p,...s.look,s.roll,s.fov,s.idx,s.stop];
  });
  assert.equal(archive(path),'fa890387d6c10b157adbbc44e2c625fd88e7c714ec6be64476fbcb75df392d8c');
  const steady=Array.from({length:3841},(_,i)=>{
    const s=tourAt(i/120);
    return [...s.p,...s.look,s.roll,s.fov,s.idx,s.stop];
  });
  assert.equal(archive(steady),'4508220794b4c1ee58079192849e94593f2084013716556c55367b80239b57f2');
  assert.equal(CLASSIC_STEPS.length,60);
  assert.equal(FOOTFALLS.length,53);
  const contacts=CLASSIC_STEPS.map(s=>[s.time,s.x,s.y,s.z,s.idx,+s.wet]);
  assert.equal(archive(contacts),'2273c9f5983f55ef51fd354e8ba266e1c81564e57edcb0f5b8f658997afa9c02');
});

test('both cameras use the same 18 second input and can resume the first gait after seeking',()=>{
  const blocks=buildWorld(true).colliders;
  const first=recordTake(blocks),body=recordTake(blocks,Walker);
  assert.equal(first.runRate,1);
  assert.equal(new ClassicWalker(blocks).runRate,1);
  const positions=t=>archive(t.frames.map(f=>[...f.p,f.yaw,f.pitch,f.roll]));
  assert.equal(positions(first),'bd5a037c0652f7053f62393b4298d3edec4b5171866b611949d2332bd100e175');
  assert.equal(positions(recordTake(blocks,Walker,0)),'0604eb7a7ecb6701e6f72137887e5e6aaa40a5f366d3b9583a39cb15a842dfdf');
  assert.equal(archive(body.steps.map(s=>[s.time,s.x,s.y,s.z,+s.wet])),
    '0dd40f6fab3919c6cfbb859b763a4da10f0786de2d356b600687be8595dec8db');
  assert.deepEqual([first.steps.length,body.steps.length],[29,24]);
  assert.equal(first.frames.length,2161);
  first.frames.forEach((frame,i)=>{
    const b=body.frames[i];
    assert.equal(frame.rawYaw,b.rawYaw);
    assert.equal(frame.rawPitch,b.rawPitch);
    // The original integrates end-of-tick velocity, the later walker
    // integrates over the interval. Measured path separation peaks at 17.2 mm.
    assert.ok(Math.hypot(frame.base[0]-b.base[0],frame.base[2]-b.base[2])<.018);
  });
  const walker=new ClassicWalker(blocks),cam=new PerspectiveCamera();
  for(const t of [18,2.275,11.2,6,9.6,0,14.125]){
    const frame=takeAt(first,t);
    resumeTake(walker,t);
    walker.apply(cam);
    assert.ok(cam.position.distanceTo(new Vector3(...frame.p))<1e-8);
    assert.ok(cam.getWorldDirection(new Vector3()).angleTo(
      new Vector3(...frame.look).sub(cam.position))<1e-6);
    assert.ok(Math.abs(cam.rotation.z-frame.roll)<1e-8);
  }
});

test('switching cameras preserves position, input, velocity and the next step',()=>{
  const first=new ClassicWalker([]);
  resumeTake(first,9.6);
  const body=switchWalker(first,false),again=switchWalker(body,true);
  assert.equal(switchWalker(first,true),first);
  assert.equal(switchWalker(body,false),body);
  for(const k of ['x','z','eyeY','floor','yaw','pitch','vx','vz','speed','blocks']){
    assert.equal(first[k],body[k]);
    assert.equal(first[k],again[k]);
  }
  assert.equal(first.step,again.step);
  assert.ok(Math.abs(first.phase-again.phase)<1e-9);
  const cam=new PerspectiveCamera();
  first.apply(cam,0,0);
  assert.deepEqual(cam.position.toArray(),[first.x,first.eyeY,first.z]);
  assert.equal(Math.abs(cam.rotation.z),0);
});

test('the early canopy and ivy reconstruct the v1.0 garden and lightmap UVs',()=>{
  const world=buildWorld(),outside=new World();
  Object.assign(outside,structuredClone(world.gardenAtlas));
  garden(outside,true);
  const mesh=outside.finish().batches.garden;
  const hash=createHash('sha256');
  for(const k of ['position','normal','uv','index','color'])hash.update(mesh[k]);
  assert.equal(hash.digest('hex'),'ab4f796664287c71b5d9f6ab836bafbe61ac3db526e815a6e084d18bd00549a5');
});
