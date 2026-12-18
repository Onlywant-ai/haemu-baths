import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {ClassicWalker,ARCHIVE_RUN_RATE} from '../src/engine/navigation.mjs';
import {recordTake,resumeTake,takeAt,takeRate} from '../src/engine/walk-take.mjs';
import {buildWorld} from '../src/scene/world.mjs';

const phase=m=>Math.atan2(m.up/.024,m.pitch/.0032);
const turn=d=>Math.atan2(Math.sin(d),Math.cos(d));
const near=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b);

test('the archived faster A shifts only vertical motion during the sprint and keeps all foot and water contacts',()=>{
  const blocks=buildWorld(true).colliders;
  const before=recordTake(blocks),after=recordTake(blocks,ClassicWalker,0,ARCHIVE_RUN_RATE);
  assert.equal(after.runRate,1.10);
  assert.deepEqual(before.steps,after.steps);
  assert.equal(after.steps.filter(s=>s.wet).length,10);
  let gain=0;
  for(let i=0;i<after.frames.length;i++){
    const a=before.frames[i],b=after.frames[i],t=i/takeRate;
    assert.deepEqual(a.base,b.base);
    for(const k of ['rawPitch','yaw','roll','speed'])assert.equal(a[k],b[k]);
    assert.equal(a.p[0],b.p[0]);assert.equal(a.p[2],b.p[2]);
    near(Math.hypot(a.mount.up/.024,a.mount.pitch/.0032),Math.hypot(b.mount.up/.024,b.mount.pitch/.0032));
    if(t<=8.6||t>=11.9)assert.deepEqual(a,b);
    if(t>8.6&&t<=10.95){
      const advance=frames=>turn(phase(frames[i].mount)-phase(frames[i-1].mount));
      gain+=advance(after.frames)-advance(before.frames);
    }
  }
  near(gain/(2*Math.PI),1,.04);
  for(const rate of [1,1.1,1.15,1.2]){
    const take=recordTake(blocks,ClassicWalker,0,rate),w=new ClassicWalker(blocks,rate),cam=new PerspectiveCamera();
    for(const t of [9.6,10.5,8.25,11.2,9.6]){
      resumeTake(w,t);
      w.apply(cam);
      const p=takeAt(take,t);
      cam.position.toArray().forEach((v,k)=>near(v,p.p[k]));
      near(cam.rotation.x,Math.asin(p.look[1]-p.p[1]));
      assert.deepEqual(takeAt(take,t,0),takeAt(before,t,0));
    }
  }
});

test('classic sprint frequency is independent of frame rate and never increases the amplitude',()=>{
  for(const hz of [30,60,120,144]){
    for(const rate of [1,ARCHIVE_RUN_RATE,1.15,1.2]){
      const w=new ClassicWalker([],rate);
      // A level, unbounded route isolates the controller from the pool stairs.
      w.walk=function(dx,dz){this.x+=dx;this.z+=dz;};
      const step=()=>w.update(1/hz,1,0,true,false,1);
      for(let i=0;i<hz*2;i++)step();
      let last=phase(w.mount()),angle=0;
      for(let i=0;i<hz*3;i++){
        step();
        const m=w.mount(),next=phase(m);
        angle+=turn(next-last);last=next;
        assert.ok(Math.abs(m.up)<=.0312+1e-9&&Math.abs(m.pitch)<=.00416+1e-9);
      }
      near(angle/(6*Math.PI),4.07*3.4*rate/Math.PI);
    }
  }
});

test('no extra cycles on a blocked route, walking, or crouching, and a smooth return to walking',()=>{
  const w=new ClassicWalker([],ARCHIVE_RUN_RATE);
  w.walk=function(dx,dz){this.x+=dx;this.z+=dz;};
  const step=(run,crouch=false)=>w.update(1/60,1,0,run,crouch,1);
  for(let i=0;i<120;i++)step(false);
  for(let i=0;i<120;i++)step(true,true);
  assert.equal(w.liftLead,0);
  for(let i=0;i<74;i++)step(true);
  assert.ok(Math.abs(w.liftLead)>1);
  let a=phase(w.mount());
  for(let i=0;i<60;i++){
    step(false);
    const b=phase(w.mount());
    assert.ok(Math.abs(turn(b-a))<.56);
    a=b;
  }
  near(w.liftLead,0);
  w.walk=()=>{};
  for(let i=0;i<120;i++)step(true);
  near(w.liftLead,0);near(w.mount().up,0);
  w.brake();
  assert.equal(w.motion,0);
});
