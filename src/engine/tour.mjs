import { clamp, floorAt, EYE } from './navigation.mjs';
import { inundated } from '../scene/bedding.mjs';

// Each shot is a separate dolly move. Coordinates are eye, target, vertical field of view.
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
// One footfall per half-cycle. Each shot has its own walking speed and stride.
const strides=[10,12,10,8,11,9];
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
export function tourAt(t,motion=1) {
  const idx=SHOTS.findLastIndex(s=>s.start<=Math.max(0,t));
  const shot=SHOTS[idx];
  const progress=clamp((t-shot.start)/(shotEnd(idx)-shot.start),0,1);
  const pose=interpolate(shot.keys,progress);
  const p=pose.slice(0,3);
  const look=pose.slice(3,6);
  const fov=pose[6];
  const gait=Math.PI*(progress*strides[idx]-.46);
  const yaw=Math.atan2(p[0]-look[0],p[2]-look[2]);
  const lateral=.016*motion*Math.cos(gait);
  p[0]+=lateral*Math.cos(yaw);
  p[2]-=lateral*Math.sin(yaw);
  p[1]-=.017*motion*Math.cos(gait*2-.55);
  const roll=(.009*Math.sin(t*1.836)+.006*Math.cos(gait))*motion;
  return {p,look,fov,roll,idx,stop:shot.stop};
}

// Event positions follow the same spline during live playback, seeking and export.
export const FOOTFALLS=SHOTS.flatMap(({start},i)=>Array.from({length:strides[i]},(_,k)=>{
  const time=start+(k+.46)*(shotEnd(i)-start)/strides[i];
  const {p,look}=tourAt(time,0);
  const y=floorAt(p[0],p[2],p[1]-EYE);
  const yaw=Math.atan2(p[0]-look[0],p[2]-look[2]);
  const side=k%2?-.114:.114;
  const x=p[0]+side*Math.cos(yaw),z=p[2]-side*Math.sin(yaw);
  return {time,x,y,z,idx:i,wet:inundated(x,y,z)};
}));
