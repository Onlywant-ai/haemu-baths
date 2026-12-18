import test from 'node:test';
import assert from 'node:assert/strict';
import {PerspectiveCamera,Matrix4} from 'three';
import {Bodycam, BODY, angleDelta, mountedPose} from '../src/engine/bodycam.mjs';
import {Walker,STOPS,floorAt,validFooting,EYE} from '../src/engine/navigation.mjs';
import {recordTake,resumeTake,takeAt,takeDuration,takeRate} from '../src/engine/walk-take.mjs';
import {tourAt,resumeTour,FOOTFALLS,SHOTS,duration} from '../src/engine/tour.mjs';
import {buildWorld} from '../src/scene/world.mjs';
import {inundated} from '../src/scene/bedding.mjs';
import {LENS,overscan,exposureTiming,sensorUV,insideGate} from '../src/engine/lens.mjs';

const near=(a,b,tolerance=1e-7)=>assert.ok(Math.abs(a-b)<=tolerance,a+' != '+b);
const fixed={p:[0,EYE,13.4],look:[0,1,0]};
function replay(fps,weight=1,runMix=BODY.runMix){
  const player=new Walker([]),camera=new PerspectiveCamera(),steps=[],frames=[];
  player.place(fixed);
  for(let i=0;i<fps*6;i++){
    const t=(i+1)/fps;
    player.turn(i>=fps&&i<fps*2?-.7/fps:0,0);
    player.update(1/fps,i<fps*3?1:0,0,i>=fps*2,i>=fps*4&&i<fps*5,weight,
      (x,y,z,hit)=>steps.push({x,y,z,t:t-hit.age,side:hit.side}));
    player.apply(camera,weight,BODY.lateral,player,runMix);
    frames.push({p:camera.position.clone(),r:camera.rotation.clone(),base:[player.x,player.eyeY,player.z],
      yaw:player.yaw,pitch:player.pitch});
  }
  return {steps,frames};
}
test('Walking, turning, sprint and crouch are stable at 30, 60 and 120 Hz',()=>{
  const high=replay(120);
  for(const fps of [30,60]){
    const {steps,frames}=replay(fps);
    assert.equal(steps.length,high.steps.length);
    for(let j=0;j<steps.length;j++){
      near(steps[j].t,high.steps[j].t);
      near(steps[j].x,high.steps[j].x);
      assert.equal(steps[j].side,j%2?-1:1);
    }
    for(let j=0;j<frames.length;j++){
      const a=frames[j],b=high.frames[(j+1)*120/fps-1];
      near(a.p.distanceTo(b.p),0);
      for(const k of ['x','y','z'])near(a.r[k],b.r[k]);
    }
  }
});
test('Disabling movement preserves base input, footfall times and collisions',()=>{
  const still=replay(60,0),normal=replay(60,1);
  assert.deepEqual(still.steps,normal.steps);
  still.frames.forEach(({p,r,yaw,pitch,base},i)=>{
    assert.deepEqual(p.toArray(),base);
    assert.deepEqual(normal.frames[i].base,base);
    near(r.x,pitch);near(r.y,yaw);near(r.z,0);
  });
});
test('The original B stays on axis at every speed when the sprint mix is off',()=>{
  assert.equal(BODY.lateral,0);
  const {frames}=replay(120,1,0);
  let lift=0;
  for(const {p,r,yaw,pitch,base} of frames){
    assert.equal(p.x,base[0]);assert.equal(p.z,base[2]);
    assert.equal(r.x,pitch);assert.equal(r.y,yaw);assert.equal(r.z,0);
    lift=Math.max(lift,Math.abs(p.y-base[1]));
  }
  assert.ok(lift>.02);
});
test('The optional mount scales all rotational and horizontal offsets but keeps lift',()=>{
  const m={right:.035,forward:.024,up:-.042,yaw:.03,pitch:-.02,roll:.084};
  for(const yaw of [0,1.2,Math.PI/2,-2.96,Math.PI]){
    for(const s of [0,.35,1]){
      for(const side of [0,.2,.65,1]){
        const pose=mountedPose(3,1.4,-7,yaw,.168,m,s,side);
        const x=pose.x-3,z=pose.z+7,c=Math.cos(yaw),d=Math.sin(yaw);
        near(x*c-z*d,s*side*m.right);
        near(-x*d-z*c,s*side*m.forward);
        near(pose.y,1.4+s*m.up);
        near(pose.yaw-yaw,s*side*m.yaw);
        near(pose.pitch,.168+s*side*m.pitch);
        near(pose.roll,s*side*m.roll);
      }
    }
  }
});
test('The same steps can be watched level or with the optional 1.2.0 mount',()=>{
  const w=new Walker([]),take=recordTake([],Walker);
  let high=0,normal=0;
  const steps=structuredClone(take.steps);
  for(let j=0;j<=takeRate*takeDuration;j++){
    const t=j/takeRate,base=takeAt(take,t,0),a=takeAt(take,t,1,1),b=takeAt(take,t),zero=takeAt(take,t,1,0);
    near(b.roll,0);
    near(zero.roll,0);
    near(a.p[1],b.p[1]);near(a.p[1],zero.p[1]);
    near(zero.look[1]-zero.p[1],base.look[1]-base.p[1]);
    const old=takeAt(take,t,1,0,false,0);
    near(old.p[0],base.p[0]);near(old.p[2],base.p[2]);
    near(b.p[0],zero.p[0]);near(b.p[2],zero.p[2]);
    const bearing=s=>Math.atan2(s.p[0]-s.look[0],s.p[2]-s.look[2]);
    near(angleDelta(bearing(zero),bearing(base)),0);
    near(angleDelta(bearing(b),bearing(base)),0);
    near(b.effort,a.effort);near(a.air,zero.air);
    high=Math.max(high,Math.abs(a.roll));
    normal=Math.max(normal,Math.abs(b.roll));
  }
  near(high*180/Math.PI,6.518,.001);
  assert.equal(normal,0);
  assert.deepEqual(take.steps,steps);
  for(const t of [.5,2.95,6,9.6,11,12.15,14.1]){
    resumeTake(w,t);
    for(const side of [0,.2,.65,1])checkTransfer(w,takeAt(take,t,.8,side),.8,1e-7,side);
  }
});
test('Changing the lateral control mid-step leaves footsteps and vertical movement intact',()=>{
  const a=new Walker([]),b=new Walker([]),ca=new PerspectiveCamera(),cb=new PerspectiveCamera();
  const left=[],right=[];
  for(let j=0;j<720;j++){
    const args=[1/120,1,j>400?.28:0,j>280,j<120,1];
    a.update(...args,(...k)=>left.push(k));
    b.update(...args,(...k)=>right.push(k));
    const amount=[0,1,.2,.55][Math.floor(j/37)%4];
    a.apply(ca,1,amount);b.apply(cb,1,1);
    near(ca.position.y,cb.position.y);near(ca.rotation.x-a.pitch,amount*(cb.rotation.x-b.pitch));
    near(ca.rotation.z,amount*cb.rotation.z);
    near(a.roll,ca.rotation.z);
    assert.equal(a.x,b.x);assert.equal(a.z,b.z);
  }
  assert.ok(left.length>8);
  assert.deepEqual(left,right);
});
test('The six-shot tour uses the same lateral gain through all cuts and takeovers',()=>{
  const w=new Walker([]);
  for(let j=0;j<=duration*60;j++){
    const t=j/60,a=tourAt(t,1,false,1),b=tourAt(t),z=tourAt(t,1,false,0);
    near(b.roll,0);near(z.roll,0);
    near(a.p[1],b.p[1]);near(b.p[1],z.p[1]);near(b.look[1],z.look[1]);
    assert.equal(b.roll,0);
    if(j%191===0){
      resumeTour(w,t);
      for(const side of [0,.2,.6,1])checkTransfer(w,tourAt(t,1,false,side),1,1e-7,side);
    }
  }
});
test('No automatic side checks, banking or zoom within a shot. Locked tours keep a fixed bearing',()=>{
  const take=recordTake([],Walker);
  const bearing=s=>Math.atan2(s.p[0]-s.look[0],s.p[2]-s.look[2]);
  const elevation=s=>Math.atan2(s.look[1]-s.p[1],Math.hypot(s.look[0]-s.p[0],s.look[2]-s.p[2]));
  assert.equal(FOOTFALLS.length,53);
  assert.equal(FOOTFALLS.filter(s=>s.wet).length,13);
  for(const locked of [true,false])for(const single of [true,false]){
    const count=(single?takeDuration:duration)*takeRate;
    let previous,sign=0,total=0;
    for(let j=0;j<=count;j++){
      const t=j/takeRate,s=single?takeAt(take,t,1,0,locked):tourAt(t,1,locked);
      assert.equal(s.roll,0);
      assert.equal(s.fov,64);
      if(s.idx===previous?.idx){
        const dx=angleDelta(bearing(s),bearing(previous))*180/Math.PI;
        const dy=(elevation(s)-elevation(previous))*180/Math.PI;
        assert.ok(Math.abs(dx)*takeRate<=16&&Math.abs(dy)*takeRate<=6);
        if(locked||single&&t<=10.9)near(dx,0);
        if(locked)near(dy,0);
        if(Math.abs(dx)>1e-8){
          if(sign)assert.equal(Math.sign(dx),sign);
          sign=Math.sign(dx);
        }
        total+=Math.abs(dx);
      }else sign=0;
      previous=s;
    }
    if(locked)near(total,0);
    else if(single)near(total,58);
    else assert.ok(total<165);
  }
});
test('A blocked capsule cannot make a fresh step, work up a sweat or drift',()=>{
  const walker=new Walker([]);
  walker.place({p:[0,EYE,14.88],look:[0,EYE,16]});
  let count=0;
  for(let i=0;i<240;i++)walker.update(1/60,1,0,true,false,1,()=>count++);
  assert.equal(count,0);
  assert.equal(walker.speed,0);
  assert.equal(walker.rig.effort,0);
  near(walker.roll,0);
});
test('The foot crossing launches an impulse, then a sprint recovers to exact rest',()=>{
  const rig=new Bodycam(),dt=1/120,events=[];
  for(let i=0;i<360;i++){
    const step=rig.advance(dt,0,-BODY.run*dt,0,0,0,0);
    if(step)events.push({time:(i+1)*dt-step.age,step});
    const off=rig.sample();
    assert.ok(Math.abs(off.up)<.082&&Math.abs(off.roll)<.16);
  }
  assert.ok(events.length>=9&&events.length<=11);
  for(let j=1;j<events.length;j++){
    assert.ok(events[j].time-events[j-1].time>.23);
    assert.ok(events[j].step.age<dt);
  }
  const heights=[],loads=[],breaths=[];
  for(let i=0;i<1560;i++){
    assert.equal(rig.advance(dt,0,0,0,0,0,0),undefined);
    heights.push(rig.sample().up);loads.push(rig.effort);breaths.push(rig.breath);
  }
  assert.ok(loads[0]>.8&&loads[120]<loads[0]&&loads[360]<loads[120]);
  assert.ok(breaths[120]-breaths[0]>breaths[480]-breaths[360]);
  assert.ok(Math.max(...heights.slice(60,240).map(Math.abs))>.004);
  assert.ok(Object.values(rig.offset).every(v=>v===0));
});
test('A direct turn stays responsive, and a new location clears all inertia',()=>{
  const w=new Walker([]),cam=new PerspectiveCamera();
  w.place(fixed);
  w.turn(1.4,9);w.update(1/30,1,0,true,false,1);w.apply(cam);
  near(cam.rotation.y,-1.4,BODY.turnLag+.001);
  assert.ok(Math.abs(cam.rotation.x)<Math.PI/2);
  near(angleDelta(-Math.PI+.001,Math.PI-.002),.003);
  w.place(STOPS[4]);w.apply(cam);
  assert.deepEqual(cam.position.toArray(),STOPS[4].p);
  near(cam.rotation.z,0);
  assert.equal(w.rig.effort,0);
});
test('A take is walkable, clock-independent and splashes on real wet contacts only',()=>{
  const world=buildWorld(true);
  const take=recordTake(world.colliders,Walker);
  assert.equal(take.frames.length,takeDuration*takeRate+1);
  const seen=takeAt(take,9.5689);
  takeAt(take,14.784);takeAt(take,1.107);
  assert.deepEqual(takeAt(take,9.5689),seen);
  assert.equal(take.steps.length,24);
  assert.equal(take.steps.filter(s=>s.wet).length,10);
  assert.ok(!take.steps.some(s=>s.time>11.5));
  for(const {x,y,z,time,wet} of take.steps){
    assert.ok(validFooting(x,z,y,world.colliders));
    assert.equal(wet,inundated(x,y,z));
    const {p}=takeAt(take,time,0);
    assert.ok(Math.hypot(x-p[0],z-p[2])<.11);
  }
  for(let j=0;j<=duration*takeRate;j++){
    const t=j/takeRate;
    const poses=[tourAt(t),tourAt(t,0,true)];
    if(t<=takeDuration)poses.push(takeAt(take,t));
    for(const {p:[x,y,z],roll} of poses){
      const floor=floorAt(x,z,y-EYE);
      assert.ok(validFooting(x,z,floor,world.colliders),'unreachable at '+t);
      assert.ok(y>floor+.8&&y<floor+1.99);
      assert.ok(Math.abs(roll)<=.158);
    }
  }
});
test('Cuts start clean and scrubbing cannot trigger or move an old impact',()=>{
  for(const {start} of SHOTS)near(tourAt(start).roll,0);
  for(const step of FOOTFALLS){
    const a=tourAt(step.time);
    tourAt(0);tourAt(duration);
    assert.deepEqual(a,tourAt(step.time));
    near(tourAt(step.time,0).roll,0);
    assert.equal(a.idx,step.idx);
  }
});
// The integrator is exact on its 120 Hz ticks. Between two ticks playback
// linearly interpolates the sampled shock, while a live mount integrates it.
const transferError=t=>Math.abs(t*120-Math.round(t*120))<1e-8?1e-7:.0021;
function checkTransfer(player,s,weight=1,delta=1e-7,side=BODY.lateral){
  const c=new PerspectiveCamera();
  player.apply(c,weight,side);
  const at=c.position.clone().toArray();
  const v=c.getWorldDirection(c.position.clone());
  const goal=c.position.clone().fromArray(s.look).sub(c.position.clone().fromArray(s.p)).normalize();
  for(let i=0;i<3;i++)near(at[i],s.p[i],delta);
  near(v.angleTo(goal),0,delta);
  near(c.rotation.z,s.roll,delta);
  near(player.rig.effort,s.effort,delta);
  near(player.rig.air,s.air,delta);
}

test('Taking control keeps the base position, breath, foot phase and next contact',()=>{
  const w=new Walker([]),take=recordTake(w.blocks,Walker);
  for(const t of [0,.5,2.97,5.2625,5.97,789.5/120,8.611,9.2375,9.6,10.721,12.15,14.12,17.999,18]){
    resumeTake(w,t);
    for(const weight of [0,.4,1])checkTransfer(w,takeAt(take,t,weight),weight,transferError(t));
    resumeTake(w,t,true);
    checkTransfer(w,takeAt(take,t,0,0,true),0,transferError(t));
    near(w.yaw,w.lastYaw);near(w.pitch,w.lastPitch);
  }
  const start=9.6;
  resumeTake(w,start);
  const events=[];
  for(let j=0;j<48;j++)w.update(1/120,1,0,true,false,1,(x,y,z,s)=>events.push({side:s.side,t:start+(j+1)/120-s.age}));
  const target=take.steps.find(s=>s.time>start);
  assert.equal(events.length,1);
  assert.equal(events[0].side,target.side);
  near(events[0].t,target.time,.004);
});

test('Entering any of the six shots keeps the horizon and focal length',()=>{
  const w=new Walker([]);
  for(const t of [...SHOTS.map(s=>s.start),.355,2.1125,2.999,6.88,8.841,12.652,17.5,19.13,24.71,26.301,29.888,32]){
    const fov=resumeTour(w,t);
    const pose=tourAt(t);
    near(fov,pose.fov);
    checkTransfer(w,pose,1,transferError(t));
    assert.ok(w.speed<=BODY.run+.000001);
    resumeTour(w,t,true);
    checkTransfer(w,tourAt(t,0,true),0,transferError(t));
  }
});
test('Sensor preserves centre and straight axes, with bounded motion and no frame-time bias',()=>{
  for(const [w,h] of [[1920,1080],[390,844],[900,900]]){
    assert.ok(!insideGate(.004,.005,w,h)&&insideGate(.5,.5,w,h));
    assert.deepEqual(sensorUV(.5,.5,w,h,true),[.5,.5]);
    assert.deepEqual(sensorUV(.375,.25,w,h,false),[.375,.75]);
    const corner=sensorUV(1,0,w,h,true);
    near(corner[0],1);near(corner[1],1);
    const [x]=sensorUV(.75,.5,w,h,true);
    assert.ok(x<.75&&x>.5+.25*overscan);
    for(const fps of [30,60,120]){
      const [readout,exposure]=exposureTiming(1/fps,false,1);
      near(exposure/fps,LENS.shutter);near(readout/fps,LENS.readout);
      const turn=new Matrix4().makeTranslation(.72/fps,0,0);
      const upper=sensorUV(.5,.1,w,h,false,turn,readout);
      const lower=sensorUV(.5,.9,w,h,false,turn,readout);
      near(lower[0]-upper[0],.8*.36*LENS.readout);
    }
    const spin=new Matrix4().makeTranslation(10,10,0);
    const a=sensorUV(.5,0,w,h,false,spin,10);
    near(Math.hypot((a[0]-.5)*w,(a[1]-1)*h),.5*LENS.maxReadout*Math.min(w,h));
  }
  for(const gap of [0,-1,.2])assert.deepEqual(exposureTiming(gap,false,1),[0,0]);
  assert.deepEqual(exposureTiming(.02,true,1),[0,0]);
  assert.deepEqual(exposureTiming(.02,false,0),[0,0]);
});
