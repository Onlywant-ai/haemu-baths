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

export class Walker {
  constructor(blocks) {
    this.blocks=blocks;
    this.speed=0;this.step=0;this.phase=0;this.motion=0;
    this.place(STOPS[0]);
  }
  place({p,look}){
    const [x,y,z]=p;
    this.x=x;this.z=z;
    this.floor=floorAt(x,z,y-EYE);
    this.eyeY=y;
    this.yaw=Math.atan2(x-look[0],z-look[2]);
    this.pitch=Math.atan2(look[1]-y,Math.hypot(look[0]-x,look[2]-z));
    this.roll=0;
    this.brake();
  }
  brake(){
    this.vx=0;this.vz=0;this.speed=0;this.motion=0;
  }
  turn(dx,dy) {
    this.yaw-=dx;
    this.pitch=clamp(this.pitch-dy,-1.478,1.473);
  }
  walk(dx,dz){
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
    this.phase+=moved*(running?3.4:4.08);
    if(this.phase>this.step*Math.PI+.64){
      this.step++;
      const side=(this.step%2===0?-.109:.109);
      stepEvent?.(this.x+side*c,this.floor,this.z-side*s);
    }
    this.eyeY=approach(this.eyeY,this.floor+(crouch?1.01:EYE),crouch?9:13,dt);
    this.roll=approach(this.roll,(-.009*strafe+Math.sin(this.phase)*.008)*this.motion*sway,9,dt);
  }
  apply(camera,sway=1) {
    const weight=sway*this.motion;
    const side=.018*Math.cos(this.phase)*weight;
    camera.position.set(this.x+side*Math.cos(this.yaw),this.eyeY+.024*weight*Math.sin(2*this.phase),this.z-side*Math.sin(this.yaw));
    camera.rotation.set(this.pitch+.0032*Math.cos(2*this.phase)*weight,this.yaw,this.roll,'YXZ');
  }
}
