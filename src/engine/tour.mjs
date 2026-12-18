import { clamp, floorAt, EYE } from './navigation.mjs';
import { BODY, Bodycam, angleDelta, mountedPose, sight } from './bodycam.mjs';
import { inundated } from '../scene/bedding.mjs';

// Original shot keys: path, subject position and framing. Both tours use this geometry.
export const SHOTS=[
  {start:0,stop:0,keys:[
    [1.22,1.71,12.78, -.94,-.67,.29, 62],
    [.802,1.49,10.31, -1.228,-.516,-1.12, 63],
    [.204,.572,8.495, -1.661,.51,-3, 63],
    [-.417,.03,6.528, -2.535,1.641,-4.89, 63]
  ]},
  {start:5.2,stop:1,keys:[
    [8.662,5.418,5.713, -2.986,2.351,-3.432, 65],
    [8.759,5.39,2.615, .328,2.876,-5.907, 63],
    [8.934,5.357,-.69, 7.974,4.95,-9.319, 64],
    [8.844,5.358,-3.51, 4.915,4.64,-12.234, 64]
  ]},
  {start:10.2,stop:2,keys:[
    [10.222,1.607,-4.323, 15.37,1.621,-4.651, 67],
    [12.547,1.675,-4.388, 15.64,1.265,-6.267, 67],
    [14.434,1.58,-5.135, 15.115,1.363,-11.257, 64],
    [14.836,1.54,-7.978, 16.148,1.563,-13.347, 61]
  ]},
  {start:15.4,stop:3,keys:[
    [2.61,-.491,-6.89, -6.125,.343,-8.791, 59],
    [1.637,-.348,-5.021, -7.495,.475,-2.866, 60],
    [.398,-.123,-3.698, -5.616,1.17,4.52, 62],
    [-.448,.064,-2.296, -.633,2.277,10.771, 63]
  ]},
  {start:20.7,stop:4,keys:[
    [6.048,1.615,10.627, -1.859,.09,-2.4, 64],
    [6.151,1.645,8.387, -.81,.61,-4.47, 63],
    [6.219,1.651,5.89, -3.002,.348,-6.11, 64],
    [6.041,1.63,3.562, -4.193,.118,-3.513, 65]
  ]},
  {start:26.3,stop:4,keys:[
    [6.076,1.421,-5.124, -1.071,.418,7.224, 62],
    [6.184,1.516,-6.895, -1.754,.641,5.959, 63],
    [6.219,1.613,-8.798, -1.081,1.371,4.416, 63],
    [5.945,1.69,-10.686, -.672,1.721,4.424, 61]
  ]}
];
export const duration=32;
const rate=120;
const radians=Math.PI/180;
// Recorded torso turns are part of foot placement, not the displayed line of sight.
const torso=[
  [[0,16,-8,0],[.27,5,-11,.78],[1.03,-5,-23,.66],[1.79,11,-18,.82],
   [2.54,66,6,.9],[3.5,57,1,.52],[4.09,9,5,.96]],
  [[0,13,-4,0],[.17,24,-8,.65],[.82,76,-6,1.04],[1.85,92,-20,.71],
   [2.61,81,-15,.55],[3.10,1,0,.84],[4.06,-11,-4,.74],[4.7,-7,-3,.42]],
  [[0,-82,-3,0],[.24,-104,-8,.77],[1.01,-91,-6,.60],[1.59,-16,-1,.94],
   [2.68,-2,-5,.82],[3.49,26,-20,.83],[4.39,-9,1,.8]],
  [[0,56,7,0],[.18,68,11,.81],[1.12,79,3,.71],[1.74,97,-18,.93],
   [2.66,114,-13,.56],[3.19,185,6,.99],[4.31,174,9,.84]],
  [[0,25,-5,0],[.18,38,-8,.86],[1.08,26,-4,.54],[1.61,-4,-19,.89],
   [2.62,-10,-11,.5],[3.16,58,9,.86],[4.12,70,12,.61],[4.74,43,-4,.86]],
  [[0,111,-18,0],[.17,95,-3,.97],[1.14,78,8,.66],[1.84,94,5,.73],
   [2.59,170,-5,1.03],[3.76,152,-3,.85],[4.64,156,-1,.90]]
];
const shotEnd=i=>SHOTS[i+1]?.start??duration;
function interpolate(keys,t){
  const at=clamp(t,0,.999999)*(keys.length-1);
  const k=Math.floor(at),f=at-k;
  const a=keys[Math.max(0,k-1)],b=keys[k],c=keys[k+1],d=keys[Math.min(k+2,keys.length-1)];
  return b.map((v,i)=>{
    const m=k===0?c[i]-b[i]:(c[i]-a[i])*.5;
    const n=k===keys.length-2?c[i]-b[i]:(d[i]-b[i])*.5;
    return v+f*(m+f*(3*(c[i]-v)-2*m-n+f*(2*(v-c[i])+m+n)));
  });
}
function heading(idx,t){
  let [,yaw,pitch]=torso[idx][0];
  for(let j=1;j<torso[idx].length;j++){
    const [start,x,y,seconds]=torso[idx][j];
    if(t<start)break;
    const f=clamp((t-start)/seconds,0,1),w=f*f*f*(10+f*(-15+6*f));
    yaw+=(x-yaw)*w;
    pitch+=(y-pitch)*w;
  }
  return [yaw*radians,pitch*radians];
}
// Frame the same subjects as the original tour, easing once per shot. Use
// elapsed time, not the varying walking speed, and take the short arc.
function direction([x,y,z,tx,ty,tz]){
  return {yaw:Math.atan2(x-tx,z-tz),pitch:Math.atan2(ty-y,Math.hypot(x-tx,z-tz))};
}
const framing=SHOTS.map(({keys})=>{
  const a=direction(keys[0]),b=direction(keys.at(-1));
  const turn=angleDelta(b.yaw,a.yaw);
  return {yaw:a.yaw+turn*.5,pitch:(a.pitch+b.pitch)*.5,
    pan:clamp(turn,-52*radians,52*radians),tilt:b.pitch-a.pitch};
});
function path(idx,t){
  const {start,keys}=SHOTS[idx];
  const progress=clamp(t/(shotEnd(idx)-start),0,1);
  const phase=progress*2*Math.PI;
  const pace=[.7,.54,.5,.41,.62,.87][idx];
  const p=interpolate(keys,progress-(pace*Math.sin(phase)+.065*Math.sin(phase*2))/(2*Math.PI));
  const [x,y,z]=p;
  const [yaw,pitch]=heading(idx,t);
  const view=framing[idx],ease=progress*progress*(3-2*progress)-.5;
  const viewYaw=view.yaw+view.pan*ease,viewPitch=view.pitch+view.tilt*ease;
  return {x,y,z,yaw,pitch,viewYaw,viewPitch,floor:floorAt(x,z,y-EYE)};
}
function advanceRig(rig,prev,p,dt){
  return rig.advance(dt,p.x-prev.x,p.z-prev.z,p.floor-prev.floor,p.yaw,
    angleDelta(p.yaw,prev.yaw),p.pitch-prev.pitch);
}
// First release: evaluate the same spline for position, target and lens.
// A fixed foot count per shot sets both the original bob and contact times.
const strides=[10,12,10,8,11,9];
export function classicTourAt(t,motion=1,locked=false,side=1) {
  const idx=SHOTS.findLastIndex(s=>s.start<=Math.max(0,t));
  const shot=SHOTS[idx];
  const progress=clamp((t-shot.start)/(shotEnd(idx)-shot.start),0,1);
  const pose=interpolate(shot.keys,progress);
  const p=pose.slice(0,3);
  let look=pose.slice(3,6);
  const fov=pose[6];
  const gait=Math.PI*(progress*strides[idx]-.46);
  const yaw=Math.atan2(p[0]-look[0],p[2]-look[2]);
  const lateral=.016*motion*side*Math.cos(gait);
  p[0]+=lateral*Math.cos(yaw);
  p[2]-=lateral*Math.sin(yaw);
  p[1]-=.017*motion*Math.cos(gait*2-.55);
  const roll=(.009*Math.sin(t*1.836)+.006*Math.cos(gait))*motion*side;
  if(locked)look=sight({x:p[0],y:p[1],z:p[2],...framing[idx]});
  return {p,look,fov:locked?64:fov,roll,idx,stop:shot.stop};
}

// Event positions follow the same spline during live playback, seeking and export.
export const CLASSIC_STEPS=SHOTS.flatMap(({start},i)=>Array.from({length:strides[i]},(_,k)=>{
  const time=start+(k+.46)*(shotEnd(i)-start)/strides[i];
  const {p,look}=classicTourAt(time,0);
  const y=floorAt(p[0],p[2],p[1]-EYE);
  const yaw=Math.atan2(p[0]-look[0],p[2]-look[2]);
  const side=k%2?-.114:.114;
  const x=p[0]+side*Math.cos(yaw),z=p[2]-side*Math.sin(yaw);
  return {time,x,y,z,idx:i,wet:inundated(x,y,z)};
}));

// Integrate only once, on a fixed timeline. Seeking and offline export read
// these samples in any order. Every cut starts with an unloaded mount.
const tracks=SHOTS.map(({start},idx)=>{
  const frames=[],steps=[],rig=new Bodycam();
  const count=Math.round((shotEnd(idx)-start)*rate);
  let prev;
  for(let j=0;j<=count;j++){
    const t=j/rate;
    const p=path(idx,t);
    if(prev){
      const dx=p.x-prev.x,dz=p.z-prev.z;
      const hit=advanceRig(rig,prev,p,1/rate);
      if(hit){
        const step=hit.side*.092;
        const x=p.x-dx*rate*hit.age+step*Math.cos(p.yaw),z=p.z-dz*rate*hit.age-step*Math.sin(p.yaw);
        const y=floorAt(x,z,p.floor);
        steps.push({time:start+t-hit.age,x,y,z,idx,side:hit.side,power:hit.power,wet:inundated(x,y,z)});
      }
    }
    frames.push({...p,mount:{...rig.sample()},air:rig.air,effort:rig.effort});
    prev=p;
  }
  return {frames,steps};
});
export const FOOTFALLS=tracks.flatMap(track=>track.steps);
export function tourAt(t,motion=1,calm=false,lateral=BODY.lateral) {
  const idx=SHOTS.findLastIndex(s=>s.start<=Math.max(0,t));
  const shot=SHOTS[idx],frames=tracks[idx].frames;
  const at=clamp((t-shot.start)*rate,0,frames.length-1);
  const a=Math.floor(at),b=Math.min(a+1,frames.length-1);
  const mix=k=>frames[a][k]+(frames[b][k]-frames[a][k])*(at-a);
  const yaw=calm?framing[idx].yaw:mix('viewYaw'),pitch=calm?framing[idx].pitch:mix('viewPitch');
  const mount={};
  for(const k in frames[a].mount){
    const v=frames[a].mount[k];
    mount[k]=v+(frames[b].mount[k]-v)*(at-a);
  }
  const pose=mountedPose(mix('x'),mix('y'),mix('z'),yaw,pitch,mount,motion,lateral);
  return {p:[pose.x,pose.y,pose.z],look:sight(pose),roll:pose.roll,fov:64,
    idx,stop:shot.stop,effort:mix('effort'),air:mix('air')};
}

// Rebuild only the current shot and only on takeover. Leave the animated
// camera offsets out of the collision capsule and carry the velocity into it.
export function resumeTour(walker,time,calm=false){
  const base=tourAt(time,0,calm);
  const frames=tracks[base.idx].frames;
  const at=clamp((time-SHOTS[base.idx].start)*rate,0,frames.length-1);
  const i=Math.floor(at),f=at-i;
  walker.place(base);
  for(let j=1;j<=i;j++)advanceRig(walker.rig,frames[j-1],frames[j],1/rate);
  if(f>1e-7){
    const a=frames[i],b=frames[i+1],p={};
    for(const key of ['x','z','floor','yaw','pitch'])p[key]=a[key]+(b[key]-a[key])*f;
    advanceRig(walker.rig,a,p,f/rate);
  }
  walker.rig.sample();
  const k=Math.max(1,Math.ceil(at));
  const dx=frames[k].x-frames[k-1].x,dz=frames[k].z-frames[k-1].z;
  const scale=Math.min(rate,BODY.run/Math.max(Math.hypot(dx,dz),1e-9));
  walker.vx=dx*scale;walker.vz=dz*scale;
  walker.speed=Math.hypot(walker.vx,walker.vz);
  return base.fov;
}
