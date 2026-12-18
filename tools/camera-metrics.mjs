// Optional argument is the directory of an earlier checkout, e.g. v1.1.1.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { buildWorld } from '../src/scene/world.mjs';
import { recordTake,resumeTake,takeAt,takeDuration,takeRate } from '../src/engine/walk-take.mjs';
import { PerspectiveCamera } from 'three';

const args=process.argv.slice(2);
const handoff=args.includes('--handoff'),original=args.includes('--original-run'),tempo=args.includes('--tempo');
const dir=args.find(arg=>!arg.startsWith('--'))||'.';
const classic=tempo||args.includes('--classic')||(!handoff&&!original&&!args.includes('--body')&&dir==='.');
const navigation=await import(pathToFileURL(resolve(dir,'src/engine/navigation.mjs')));
const tour=await import(pathToFileURL(resolve(dir,'src/engine/tour.mjs')));
const Walker=classic?navigation.ClassicWalker:navigation.Walker;
const {resumeTour,duration}=tour;
const tourAt=classic?tour.classicTourAt:tour.tourAt;
const FOOTFALLS=classic?tour.CLASSIC_STEPS:tour.FOOTFALLS;
const blocks=buildWorld(true).colliders;
const take=recordTake(blocks,Walker,original?0:1,tempo?navigation.ARCHIVE_RUN_RATE:undefined);
const {frames,steps}=take;
const degrees=180/Math.PI;
const round=v=>Number(v.toFixed(3));
const rms=a=>Math.sqrt(a.reduce((total,v)=>total+v*v,0)/a.length);
const absmax=a=>Math.max(...a.map(Math.abs));
const lateral=frames.map(f=>(f.p[0]-f.base[0])*Math.cos(f.rawYaw)-(f.p[2]-f.base[2])*Math.sin(f.rawYaw));
const yawOffset=frames.map(f=>Math.atan2(Math.sin(f.yaw-f.rawYaw),Math.cos(f.yaw-f.rawYaw)));
const number=(a,b)=>steps.filter(s=>s.time>=a&&s.time<b).length;
console.log('Time in s, rotation in degrees, offsets in mm.');
console.table([[0,18],[1,2.6],[2.6,4.3],[5.5,6.5],[8.9,10.5],[11.9,12.45],[17,18]].map(([a,b])=>{
  const section=frames.slice(Math.round(a*takeRate),Math.round(b*takeRate));
  const tilt=section.map(f=>f.roll*degrees),nod=section.map(f=>(f.pitch-f.rawPitch)*degrees);
  const height=section.map(f=>1000*(f.p[1]-f.base[1]));
  return {from:a,to:b,steps:number(a,b),rollRMS:round(rms(tilt)),rollMax:round(absmax(tilt)),
    pitchRMS:round(rms(nod)),pitchMax:round(absmax(nod)),liftRMS:round(rms(height)),liftMax:round(absmax(height))};
}));
// Exclude the acceleration and braking ramps, and keep the two axes in
// camera space so forward locomotion does not count as lateral movement.
const start=Math.round(8.9*takeRate),end=Math.round(10.5*takeRate);
const sprint={right:lateral.slice(start,end).map(v=>1000*v),
  up:frames.slice(start,end).map(f=>1000*(f.p[1]-f.base[1]))};
console.log('Steady run, 8.90 <= t < 10.50 s, camera offset from the capsule');
console.table(Object.entries(sprint).map(([axis,values])=>{
  const speed=values.slice(1).map((v,i)=>(v-values[i])*takeRate);
  return {axis,rmsMm:round(rms(values)),maxMm:round(absmax(values)),rmsMmPerSecond:round(rms(speed))};
}));
if(classic){
  // The two vertical offsets are a sine/cosine pair scaled by the same gain.
  const phase=f=>Math.atan2(f.mount.up/.024,f.mount.pitch/.0032);
  let angle=0;
  for(let i=start+1;i<=end;i++){
    const d=phase(frames[i])-phase(frames[i-1]);
    angle+=Math.atan2(Math.sin(d),Math.cos(d));
  }
  console.log('Classic vertical motion',{rate:take.runRate,hz:round(angle*takeRate/(end-start)/(2*Math.PI))});
}
let path=0;
for(let j=1;j<frames.length;j++){
  const p=frames[j].base,q=frames[j-1].base;
  path+=Math.hypot(p[0]-q[0],p[2]-q[2]);
}
console.log('Additional motion in camera space',{maxSideMm:round(absmax(lateral)*1000),
  maxYawDegrees:round(absmax(yawOffset)*degrees)});
const roll=Array.from({length:duration*takeRate},(_,j)=>tourAt(j/takeRate).roll*degrees);
console.log('Walking take',{horizontalMetres:round(path),steps:steps.length,wet:steps.filter(s=>s.wet).length});
console.log('Six-shot tour',{steps:FOOTFALLS.length,wet:FOOTFALLS.filter(s=>s.wet).length,rollRMS:round(rms(roll)),rollMax:round(absmax(roll))});

// Include the actual scripted heading. Roll alone misses fast automatic pans.
// Cuts between rooms are instantaneous edits and are counted separately.
function measuredView(seconds,at){
  let prior,peakYaw=0,peakPitch=0,sum=0,cuts=0;
  for(let j=0;j<seconds*takeRate;j++){
    const {p:[x,y,z],look:[a,b,c],idx}=at(j/takeRate);
    const yaw=Math.atan2(x-a,z-c),pitch=Math.atan2(b-y,Math.hypot(x-a,z-c));
    if(prior&&prior.idx===idx){
      const d=yaw-prior.yaw,turn=Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))*degrees;
      peakYaw=Math.max(peakYaw,turn*takeRate);
      peakPitch=Math.max(peakPitch,Math.abs(pitch-prior.pitch)*degrees*takeRate);
      sum+=turn;
    }else if(prior)cuts++;
    prior={yaw,pitch,idx};
  }
  return {seconds,cuts,totalYawDeg:round(sum),maxYawDegPerSec:round(peakYaw),maxPitchDegPerSec:round(peakPitch)};
}
console.table([measuredView(takeDuration,t=>takeAt(take,t)),measuredView(duration,tourAt)]);

// Inspect the middle of every interval, where piecewise interpolation is most
// likely to differ from restoring the mount and running a fractional step.
if(handoff&&!classic){
  const walker=new Walker(blocks),cam=new PerspectiveCamera();
  const goal=cam.position.clone(),eye=goal.clone(),dir=goal.clone();
  const report=[];
  for(const single of [true,false]){
    const n=(single?takeDuration:duration)*takeRate;
    let position=0,look=0,tilt=0;
    for(let j=0;j<n;j++){
      const t=(j+.5)/takeRate;
      const s=single?takeAt(take,t):tourAt(t);
      if(single)resumeTake(walker,t);
      else resumeTour(walker,t);
      walker.apply(cam);
      eye.fromArray(s.p);
      goal.fromArray(s.look).sub(eye).normalize();
      position=Math.max(position,cam.position.distanceTo(eye));
      look=Math.max(look,cam.getWorldDirection(dir).angleTo(goal));
      tilt=Math.max(tilt,Math.abs(cam.rotation.z-s.roll));
    }
    report.push({tour:single?'18 s':'32 s',samples:n,maxMm:round(position*1000),
      maxAimDegrees:round(look*degrees),maxRollDegrees:round(tilt*degrees)});
  }
  console.table(report);
}
