// Physical heights in metres; local survey datum is the nominal walking plane.
// The low-frequency sag, local repairs and trickle paths are fixed in the bed.
// Moving the waterline then floods the lowest areas first.
import { POOL,UPSTAIRS } from './palette.mjs';

// Ceiling leaks drive the falling streaks, expanding rings and spatial sound
// on a shared clock. Each entry is x, y, z, floor, period, phase in SI units.
export const DRIPS=[
  [-2.13,11.69,3.8,POOL.bottom,3.7,.3],
  [2.7,12.1,-6.3,POOL.bottom,4.3,2.1],
  [14.5,4.74,-8.2,0,2.7,1.]
];
const saturate=x=>Math.min(Math.max(x,0),1);
const smooth=x=>x*x*(3-2*x);
function noise(ix,iz){
  let n=Math.imul(ix,0x1f1f1f1f)^Math.imul(iz,0x5afea3ef);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/2147483648-1;
}
export function terrainNoise(x,z){
  const a=Math.floor(x),b=Math.floor(z),s=smooth(x-a),t=smooth(z-b);
  return (noise(a,b)*(1-s)+noise(a+1,b)*s)*(1-t)+(noise(a,b+1)*(1-s)+noise(a+1,b+1)*s)*t;
}
const bulge=(x,z,w,d)=>Math.exp(-((x*x)/(w*w)+(z*z)/(d*d)));
export function floorType(x,y,z){
  if(Math.abs(y-POOL.bottom)<.06 && Math.abs(x)<POOL.wall && Math.abs(z)<POOL.end)return 3;
  if(Math.abs(y-UPSTAIRS.y)<.05)return 31;
  if(Math.abs(y)>.06 || (Math.abs(x)<POOL.wall&&Math.abs(z)<POOL.end))return 0;
  if(x>=11.54&&z< -2.26)return 18;
  return 2;
}
export function waterline(amount=1){
  return -.0006+(amount-1)*.00695-.0088*Math.pow(Math.max(0,1-amount),8);
}
export function bedHeight(x,z,zone){
  if(zone===0||zone===31)return 0;
  const floor=zone===3,shower=zone===18;
  const edge=Math.min(POOL.wall-Math.abs(x),POOL.end-Math.abs(z));
  const A=terrainNoise(x*.58+53.126,z*.58-8.78);
  const B=terrainNoise(x*1.26+.36,z*1.26-31.1);
  const C=terrainNoise(x*3.24-21.,z*3.24+8.91);
  const small=.00062*terrainNoise(x*6.75+2.14,z*6.75);
  const irregular=.00334*A+.00223*B+.00125*C+small;
  let y;
  if(floor){
    y=.00265+.00133*saturate(.74-edge);
    y-=.0074*bulge(x+1.12,z-3.66,2.78,2.12);
    y-=.0069*bulge(x-1.608,z+5.71,2.18,2.72);
    y-=.00684*bulge(x+2.6,z+5.44,1.66,3.21);
    y-=.0048*bulge(x-2.59,z-.438,1.755,3.1);
    y-=.0041*bulge(x+.52,z+.84,3.6,1.54);
    y-=.0035*bulge(x+3.49,z-4.69,1.11,2.918);
    y-=.0028*bulge(x+2.13,z-3.8,.63,.66);
    y-=.0038*bulge(x-2.7,z+6.3,.68,.74);
    y-=.00453*bulge(x,z+9.79,4.3,.91);
  }else if(shower){
    y=.0027-.0082*bulge(x-14.89,z+8.652,1.247,5.197);
    y-=.0059*bulge(x-17.3,z+9.384,.686,7.326);
    y-=.0042*bulge(x-14.,z+13.735,1.964,1.8);
    y-=.0036*bulge(x-17.309,z+8.527,.65,.85);
  }else{
    y=.00367-.00512*bulge(x+6.63,z+1.22,.869,11.69);
    y-=.0046*bulge(x-6.227,z-4.441,.804,4.15);
    y-=.0059*bulge(x-4.188,z+12.423,2.47,1.3);
    y-=.00644*bulge(x-10.995,z+4.373,3.025,1.206);
    y-=.0056*bulge(x+.01,z-12.255,2.512,.802);
    y-=.0047*bulge(x-8.57,z+10.25,2.092,1.391);
  }
  return Math.min(.00635,Math.max(-.01248,y+irregular));
}
export function inundated(x,y,z,amount=1){
  const zone=floorType(x,y,z);
  return zone!==0 && zone!==31 && amount>0 && bedHeight(x,z,zone)<waterline(amount)-.00033;
}

// Long-lived contact stains and crumbled screed collect under the falling
// plaster, at the bottom of steps and against the outer wall.
export function deposit(x,z,zone){
  const a=Math.abs(x),b=Math.abs(z);
  let s;
  if(zone===3) {
    const edge=Math.min(POOL.wall-a,POOL.end-b,a<3?Math.abs(z-7.76):3);
    s=.935*Math.exp(-1.73*Math.max(0,edge));
    s+=.64*bulge(x-4.18,z-4.676,1.184,2.42)+.55*bulge(x+4.38,z+8.522,1.333,2.445);
    s+=.52*bulge(x+4.177,z-5.12,1.181,2.422)+.46*bulge(x-4.14,z+5.1,1.211,3.26);
    s+=.452*bulge(x+1.05,z+1.58,1.076,1.19)+.378*bulge(x-.28,z+5.69,1.172,1.286);
    s+=.45*bulge(x-1.65,z-7.33,2.9,.669);
  } else if(zone===18){
    const edge=Math.min(18.29-x,x-11.64,15.343+z,-2.36-z);
    s=.77*Math.exp(-2.45*Math.max(0,edge));
    s+=.44*bulge(x-17.59,z+8.443,.68,5.234);
  } else {
    const edge=Math.min(x+8.325,11.36-x,15.21-b,Math.abs(x-6.94)+.17);
    s=.882*Math.exp(-1.85*Math.max(0,edge));
    s+=.517*bulge(x+6.868,z-10.7,1.185,1.296)+.479*bulge(x-6.474,z+7.293,.955,1.571);
    s+=.37*bulge(x-4.93,z-12.544,1.52,1.22);
  }
  return saturate(s+.137*terrainNoise(x*.963+19.16,z*.963+4.54)+.097*terrainNoise(x*3.473,z*3.473));
}

// Height of small objects resting on the tiles. The active water plane can
// cut through the base of a shard without causing the object to float.
export function landAt(x,y,z){
  return y+bedHeight(x,z,floorType(x,y,z));
}
