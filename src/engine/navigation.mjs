import {BODY,Bodycam,angleDelta,mountedPose} from './bodycam.mjs';
import { POOL,UPSTAIRS } from '../scene/palette.mjs';

export const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const approach=(x,end,k,dt)=>x+(end-x)*(1-Math.exp(-k*dt));
export const EYE=1.63;
export const STOPS=[
  {name:'수조 입구',fov:61,p:[1.24,1.68,12.46],look:[-1.08,-.69,.4]},
  {name:'2층 탈의실',p:[8.76,5.392,4.661],look:[3.91,4.327,-3.993]},
  {name:'샤워실',p:[13.658,1.611,-4.379],look:[15.328,1.477,-12.81]},
  {name:'수조 바닥',p:[2.21,.023,-5.25],look:[-4.561,1.275,3.722]},
  {name:'햇살 회랑',p:[6.08,1.655,8.122],look:[-1.311,.395,-3.21]},
  {name:'수조 타일',p:[3.347,.015,2.313],look:[5.25,-.729,.164]},
  {name:'계단 회벽',p:[9.243,4.398,7.87],look:[11.4,4.563,8.22]},
  {name:'젖은 레인',fov:61,p:[1.263,-.207,-6.947],look:[-.131,-1.54,-5.896]},
  {name:'창가의 물결',fov:60,p:[-1.093,-.687,4.385],look:[-2.223,-1.437,3.71]},
  {name:'자유형 모자이크',fov:58,p:[3.75,.014,-7.68],look:[-.256,4.762,-15.18]},
  {name:'레인 안내문',p:[2.522,1.623,-14.36],look:[2.161,1.474,-15.26]},
  {name:'레인 바닥',fov:62,p:[.645,-.699,-2.251],look:[-.071,-1.62,-2.169]},
  {name:'레인 줄',fov:59,p:[-1.676,-.672,-1.16],look:[-2.76,-1.595,-1.79]},
  {name:'창가 통로',fov:63,p:[-6.828,1.674,1.77],look:[-6.574,.091,-1.097]},
  {name:'샤워실 벤치',fov:63,p:[15.253,.941,-6.367],look:[14.817,.104,-9.422]},
  {name:'수면의 아치창',fov:60,p:[.789,-.937,1.923],look:[-1.37,-1.67,3.893]},
  {name:'서쪽 창의 역광',fov:62,p:[-.4,.02,-10],look:[-9,1.84,-13.5]},
  {name:'계단 밑 햇살',fov:66,p:[6.3,1.627,11.85],look:[7.33,1.09,2.34]},
  {name:'구명환과 잔해',fov:57,p:[3.537,-.771,4.874],look:[2.71,-1.549,3.05]},
  {name:'입구 쪽 그늘',fov:61,p:[3.,-.82,-7.35],look:[-2.77,-.94,5.73]}
];

export function floorAt(x,z,from=0){
  const s=UPSTAIRS;
  if(x>=s.x-s.half && x<=s.x+s.half && z>=s.end && z<=s.start)
    return s.y*(s.start-z)/(s.start-s.end);
  if(from>2.85 && z<=s.end && x>=6.78 && x<11.4)return s.y;
  if(Math.abs(x)<POOL.wall&&Math.abs(z)<POOL.end){
    if(Math.abs(x)<=POOL.halfStair){
      const progress=clamp((POOL.end-z)/POOL.tread-.41,0,POOL.steps);
      return progress*POOL.bottom/POOL.steps;
    }
    return POOL.bottom;
  }
  return 0;
}
const probes=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI*.25)*.205,Math.sin(i*Math.PI*.25)*.205]);

// A vertical walking capsule follows the stairs, with a protective margin at drops.
export function validFooting(x,z,from,colliders) {
  if(x< -7.946||z< -14.944||z>14.884||x>17.889)return false;
  if(x>11.103){
    if(from>2.7||z> -2.566)return false;
    if(x<11.942 && !(z> -11.708 && z< -9.892 || z> -5.208 && z< -3.392))return false;
  }
  const y=floorAt(x,z,from);
  if(Math.abs(y-from)>.275)return false;
  for(const [dx,dz] of probes){
    if(Math.abs(floorAt(x+dx,z+dz,y)-y)>.256)return false;
  }
  for(const b of colliders) {
    if(b.top<y+.125||b.base>y+1.771)continue;
    const dx=Math.max(0,Math.abs(x-b.x)-b.w*.5);
    const dz=Math.max(0,Math.abs(z-b.z)-b.d*.5);
    if(dx*dx+dz*dz<.213*.213)return false;
  }
  return true;
}

class Capsule {
  constructor(blocks){this.blocks=blocks;}
  place({p,look}){
    const [x,y,z]=p;
    this.x=x;this.z=z;
    this.floor=floorAt(x,z,y-EYE);
    this.eyeY=y;
    this.yaw=Math.atan2(x-look[0],z-look[2]);
    this.pitch=Math.atan2(look[1]-y,Math.hypot(look[0]-x,look[2]-z));
    this.brake();
  }
  turn(dx,dy) {
    this.yaw-=dx;
    this.pitch=clamp(this.pitch-dy,-1.478,1.473);
  }
  walk(dx,dz){
    // sin(±π) is not exactly zero. A blocked walker must truly come to rest.
    if(Math.abs(dx)<1e-12)dx=0;
    if(Math.abs(dz)<1e-12)dz=0;
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.051));
    for(let j=0;j<n;j++){
      const X=this.x+dx/n,Z=this.z+dz/n;
      if(validFooting(X,this.z,this.floor,this.blocks)){
        this.x=X;this.floor=floorAt(X,this.z,this.floor);
      }
      if(validFooting(this.x,Z,this.floor,this.blocks)){
        this.z=Z;this.floor=floorAt(this.x,Z,this.floor);
      }
    }
  }
}

export class Walker extends Capsule {
  constructor(blocks){
    super(blocks);
    this.rig=new Bodycam();
    this.place(STOPS[0]);
  }
  brake(){
    this.vx=this.vz=this.speed=this.roll=0;
    this.rig.reset();
    this.lastYaw=this.yaw;this.lastPitch=this.pitch;
    this.height=this.eyeY-this.floor;
  }
  update(dt,fwd,strafe,running,crouch,sway,stepEvent) {
    if(!(dt>0))return;
    const speed=(crouch?BODY.crouch:running?BODY.run:BODY.walk)/Math.max(1,Math.hypot(fwd,strafe));
    const n=Math.ceil(dt*120),h=dt/n;
    const dyaw=angleDelta(this.yaw,this.lastYaw)/n,dpitch=(this.pitch-this.lastPitch)/n;
    const decay=Math.exp(-14*h);
    let distance=0;
    for(let i=0;i<n;i++){
      // Integrate a changing heading at mid-step. The displayed aim always
      // receives the entire mouse/touch movement on this frame.
      const yaw=this.lastYaw+(i+.5)*dyaw,c=Math.cos(yaw),s=Math.sin(yaw);
      const tx=(strafe*c-fwd*s)*speed,tz=(-strafe*s-fwd*c)*speed;
      const x=this.x,z=this.z,y=this.floor;
      this.walk(tx*h+(this.vx-tx)*(1-decay)/14,tz*h+(this.vz-tz)*(1-decay)/14);
      this.vx=tx+(this.vx-tx)*decay;
      this.vz=tz+(this.vz-tz)*decay;
      if(Math.abs(this.vx)<1e-7)this.vx=0;
      if(Math.abs(this.vz)<1e-7)this.vz=0;
      const dx=this.x-x,dz=this.z-z;
      distance+=Math.hypot(dx,dz);
      const hit=this.rig.advance(h,dx,dz,this.floor-y,yaw,dyaw,dpitch,crouch,running);
      if(hit&&stepEvent){
        const side=hit.side*.108;
        const fx=this.x-dx*hit.age/h+side*c,fz=this.z-dz*hit.age/h-side*s;
        const fy=floorAt(fx,fz,this.floor);
        hit.age+=(n-i-1)*h;
        if(Math.abs(fy-this.floor)<.14&&validFooting(fx,fz,fy,this.blocks))stepEvent(fx,fy,fz,hit);
        else stepEvent(this.x,this.floor,this.z,hit);
      }
      this.height=approach(this.height,crouch?1.01:EYE,14,h);
      this.eyeY=approach(this.eyeY,this.floor+this.height,16,h);
    }
    this.speed=distance/dt;
    this.lastYaw=this.yaw;this.lastPitch=this.pitch;
    this.roll=this.rig.sample().roll*sway*BODY.lateral;
  }
  apply(camera,sway=1,lateral=BODY.lateral,aim=this,runMix=BODY.runMix) {
    const p=mountedPose(this.x,this.eyeY,this.z,aim.yaw,aim.pitch,this.rig.offset,sway,lateral,runMix);
    this.roll=p.roll;
    camera.position.set(p.x,p.y,p.z);
    camera.rotation.set(p.pitch,p.yaw,p.roll,'YXZ');
  }
}

// A uses one vertical cycle per step. Only the film tools request the
// independent 110% timing from the v1.3.2 experiment.
export const CLASSIC_RUN_RATE=1;
export const ARCHIVE_RUN_RATE=1.10;
const smooth=x=>x*x*(3-2*x);
export class ClassicWalker extends Capsule {
  constructor(blocks,runRate=CLASSIC_RUN_RATE){
    super(blocks);
    this.runRate=runRate;
    this.step=this.phase=0;
    this.place(STOPS[0]);
  }
  brake(){
    this.vx=this.vz=this.speed=this.motion=this.roll=0;
    this.liftLead=this.settle=this.returnFrom=0;
  }
  advanceLift(distancePhase,running,dt){
    // Integrate the extra phase only over distance accepted after collision.
    // Multiplying the full phase by the rate would jump on every shift press.
    const sprint=running?smooth(clamp((this.speed-BODY.walk)/(BODY.run-BODY.walk),0,1)):0;
    const extra=clamp(this.runRate-1,0,.20);
    if(sprint>0&&extra>0){
      this.liftLead=(this.liftLead+2*distancePhase*sprint*extra)%(2*Math.PI);
      this.settle=0;
    }else if(this.liftLead!==0){
      // Ease the remaining fraction of a cycle back to the walking gait
      // along the short arc. This affects neither foot parity nor cadence.
      if(!this.settle)this.returnFrom=Math.atan2(Math.sin(this.liftLead),Math.cos(this.liftLead));
      this.settle=Math.min(1,this.settle+dt/.8);
      this.liftLead=this.returnFrom*(1-smooth(this.settle));
    }
  }
  update(dt,fwd,strafe,running,crouch,sway,stepEvent) {
    const speed=(crouch?1.47:running?4.07:2.34)/Math.max(1,Math.hypot(fwd,strafe));
    const c=Math.cos(this.yaw),s=Math.sin(this.yaw);
    this.vx=approach(this.vx,(strafe*c-fwd*s)*speed,14,dt);
    this.vz=approach(this.vz,(-strafe*s-fwd*c)*speed,14,dt);
    const x=this.x,z=this.z;
    this.walk(this.vx*dt,this.vz*dt);
    const moved=Math.hypot(this.x-x,this.z-z);
    this.speed=moved/Math.max(.001,dt);
    this.motion=approach(this.motion,Math.min(1.3,this.speed*.43),9,dt);
    const advance=moved*(running?3.4:4.08);
    this.phase+=advance;
    if(this.runRate!==CLASSIC_RUN_RATE||this.liftLead)this.advanceLift(advance,running&&!crouch,dt);
    if(this.phase>this.step*Math.PI+.64){
      this.step++;
      const side=(this.step%2===0?-.109:.109);
      stepEvent?.(this.x+side*c,this.floor,this.z-side*s,{age:0});
    }
    this.eyeY=approach(this.eyeY,this.floor+(crouch?1.01:EYE),crouch?9:13,dt);
    this.roll=approach(this.roll,(-.009*strafe+Math.sin(this.phase)*.008)*this.motion,9,dt);
  }
  mount(){
    const vertical=2*this.phase+this.liftLead;
    return {right:.018*Math.cos(this.phase)*this.motion,up:.024*this.motion*Math.sin(vertical),
      pitch:.0032*Math.cos(vertical)*this.motion,roll:this.roll,forward:0,yaw:0};
  }
  apply(camera,sway=1,lateral=1,aim=this){
    const p=mountedPose(this.x,this.eyeY,this.z,aim.yaw,aim.pitch,this.mount(),sway,lateral);
    camera.position.set(p.x,p.y,p.z);
    camera.rotation.set(p.pitch,p.yaw,p.roll,'YXZ');
  }
}

// Transfer the physical state, not the lens or the previous camera offset.
// At a footfall both phases coincide. Preserve velocity and the next foot
// when changing camera in the middle of a walk.
export function switchWalker(from,classic){
  if(classic===(from instanceof ClassicWalker))return from;
  const next=classic?new ClassicWalker(from.blocks):new Walker(from.blocks);
  for(const k of ['x','z','eyeY','floor','yaw','pitch','speed','vx','vz'])next[k]=from[k];
  if(classic){
    next.phase=Math.max(0,(from.rig.gait-1)*Math.PI+.64);
    next.step=Math.floor(from.rig.gait);
    next.motion=from.rig.gain;
  }else{
    next.height=next.eyeY-next.floor;
    next.lastYaw=next.yaw;
    next.lastPitch=next.pitch;
    next.rig.gait=from.phase>0?1+(from.phase-.64)/Math.PI:next.rig.gait;
    next.rig.gain=Math.min(1,from.motion);
    next.rig.pace=from.speed;
  }
  return next;
}
