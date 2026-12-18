import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera} from 'three';
import {Bodycam,BODY} from '../src/engine/bodycam.mjs';
import {Walker} from '../src/engine/navigation.mjs';
import {recordTake,resumeTake,takeAt,takeRate} from '../src/engine/walk-take.mjs';

const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b);
const rms=s=>Math.sqrt(s.reduce((total,x)=>total+x*x,0)/s.length);
const speeds=s=>s.slice(1).map((v,i)=>(v-s[i])*takeRate);
const right=f=>(f.p[0]-f.base[0])*Math.cos(f.rawYaw)-(f.p[2]-f.base[2])*Math.sin(f.rawYaw);
const peak=values=>Math.max(...values.map(Math.abs));

test('B transfers weight only while sprinting and follows the supporting foot',()=>{
  const old=recordTake([],Walker,0),now=recordTake([],Walker);
  assert.deepEqual(now.steps,old.steps);
  const side=[],up=[];
  now.frames.forEach((f,i)=>{
    const before=old.frames[i],t=i/takeRate;
    for(const key of ['base','speed','yaw','pitch','roll','effort','air'])assert.deepEqual(f[key],before[key]);
    if(t<=8.6||t>=11.45)assert.deepEqual(f.p,before.p);
    const forward=(f.p[0]-f.base[0])*Math.sin(f.rawYaw)+(f.p[2]-f.base[2])*Math.cos(f.rawYaw);
    close(forward,0);
    assert.ok(Math.abs(right(f))<=.018001);
    if(t>=8.9&&t<10.5){
      side.push(right(f));up.push(f.p[1]-f.base[1]);
    }
  });
  for(const step of now.steps.filter(s=>s.time>8.9&&s.time<10.7)){
    const frame=now.frames[Math.round(step.time*takeRate)];
    assert.ok(right(frame)*step.side>.011,'camera weight must follow the planted foot');
  }
  // Compare displacements and their speed. The landing cycle occurs twice
  // as often as the lateral cycle, so amplitude alone misses rapid heave.
  assert.equal(side.length,192);
  assert.ok(rms(side)>.012&&rms(side)<.014);
  assert.ok(peak(up)<peak(side)&&peak(up)<.017);
  assert.ok(rms(up)>.006&&rms(up)<.008);
  assert.ok(rms(speeds(side))>rms(speeds(up)));
  assert.ok(peak(speeds(now.frames.map(right)))<.2);
});

test('run mix is continuous at any seek time and applies only once on takeover',()=>{
  const take=recordTake([],Walker),cam=new PerspectiveCamera(),walker=new Walker([]);
  for(const at of [8.5,8.75,9.6,9.875,10.5,11.25,12.25,9.25]){
    const a=takeAt(take,at,1,0,false,0),b=takeAt(take,at);
    resumeTake(walker,at);
    for(const mix of [1,.35,0,.8]){
      const pose=takeAt(take,at,1,0,false,mix);
      walker.apply(cam,1,0,walker,mix);
      for(const [i,x] of pose.p.entries()){
        close(x,a.p[i]+mix*(b.p[i]-a.p[i]));
        close(x,cam.position.getComponent(i));
        close(pose.look[i]-x,b.look[i]-b.p[i]);
      }
      close(cam.rotation.z,0);close(cam.rotation.x,walker.pitch);close(cam.rotation.y,walker.yaw);
      assert.deepEqual(takeAt(take,at,0,0,false,mix).p,takeAt(take,at,0).p);
    }
  }
});

test('holding sprint while blocked, crouching, or following a scripted tour adds no sway',()=>{
  for(const [speed,run,crouch] of [[0,true,false],[BODY.walk,true,false],[BODY.run,false,false],[BODY.crouch,true,true]]){
    const rig=new Bodycam(),dt=1/takeRate;
    for(let i=0;i<240;i++){
      rig.advance(dt,0,-speed*dt,0,0,0,0,crouch,run);
      const m=rig.sample();
      assert.equal(m.runSide,0);assert.equal(m.runLift,0);
    }
  }
  const rig=new Bodycam(),dt=1/takeRate;
  for(let i=0;i<240;i++)rig.advance(dt,0,-BODY.run*dt,0,0,0,0,false,true);
  assert.ok(Math.abs(rig.sample().runSide)>.001);
  for(let i=0;i<100;i++)rig.advance(dt,0,0,0,0,0,0,false,true);
  assert.equal(rig.sample().runSide,0);assert.equal(rig.sample().runLift,0);
  assert.ok(rig.effort>0);
});
