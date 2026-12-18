// A repeatable take on the real walking controller. Directions are world space
// so the same stick path can be compared across different camera treatments.
import { BODY, mountedPose } from './bodycam.mjs';
import { Walker, ClassicWalker, CLASSIC_RUN_RATE, EYE, clamp } from './navigation.mjs';
import { inundated } from '../scene/bedding.mjs';

export const takeDuration=18;
export const takeRate=120;
export const takeStart={p:[.65,EYE,13.52],look:[-2,EYE-1.64,4.]};
const arc=Math.PI/180;
const ease=t=>t*t*t*(10+t*(-15+6*t));
const ramp=(t,a,b)=>ease(clamp((t-a)/(b-a),0,1));
// Keep the recorded stick/torso inputs for exact foot positions and historical
// comparisons. The stabilised camera is aimed independently of the torso.
function aimAt(t,locked=false){
  const pan=locked?0:ramp(t,10.9,17.95);
  const pitch=locked?-9.42:-9.42-8*ramp(t,.4,4.6)+13.42*ramp(t,5.6,10.9)+11*pan;
  return {yaw:(6+58*pan)*arc,pitch:pitch*arc};
}
const headings=[
  [0,15.56,-9.42,.4],[.33,9.1,-12.3,.9],[1.11,2.15,-25.,.94],
  [2.16,7.8,-19.2,.7],[2.58,56.,4.1,1.12],[3.83,45.,-3.1,.71],
  [4.44,18.5,-30.8,.94],[5.46,25.,-26.,.73],[6.42,-9.,3.24,1.06],
  [7.68,2.72,-6.82,.79],[8.69,10.,-3.,.95],[9.57,3.,-1.48,.86],
  [10.48,64.,13.2,.84],[11.32,60.8,11.3,.46],[12.45,79.,8.2,1.11],
  [13.68,152.,-14.82,.94],[15.03,166.,-10.4,.85],[15.86,177.4,2.9,1.1],
  [17.11,175.,.22,.73]
];
export function takeInput(t){
  let yaw=15.56,pitch=-9.42;
  for(const [start,heading,tilt,length] of headings){
    if(t<=start)break;
    const f=ramp(t,start,start+length);
    yaw+=(heading-yaw)*f;
    pitch+=(tilt-pitch)*f;
  }
  const walk=ramp(t,.28,.88)*(1-ramp(t,4.64,5.39));
  const run=ramp(t,6.75,7.46)*(1-ramp(t,10.682,11.272));
  const direction=(3.8*walk+1.69*run)*arc;
  const turn=yaw*arc-direction;
  return {yaw:yaw*arc,pitch:pitch*arc,forward:Math.cos(turn)*(walk+run),side:Math.sin(turn)*(walk+run),
    running:t>8.6&&t<11.35,crouch:t>5.26&&t<6.58};
}

// The bake and the live handoff must run exactly the same inputs, including
// the partial time left since the last 120 Hz tick. A silent replay restores
// spring velocity, breath phase and foot parity without replaying any sound.
function drive(walker,t,dt,contact,endTime=t){
  // Stick and button values apply to the whole interval. View angles
  // interpolate within it, including when a crouch starts or ends.
  const input=takeInput(endTime);
  const look=endTime===t?input:takeInput(t);
  walker.turn(walker.yaw-look.yaw,walker.pitch-look.pitch);
  if(dt>0)walker.update(dt,input.forward,input.side,input.running,input.crouch,1,contact);
}
export function resumeTake(walker,time,locked=false){
  const t=clamp(time,0,takeDuration),end=Math.floor(t*takeRate);
  if(walker instanceof ClassicWalker)walker.phase=walker.step=0;
  walker.place(takeStart);
  for(let i=0;i<=end;i++)drive(walker,i/takeRate,i?1/takeRate:0);
  if(t-end/takeRate>1e-9)drive(walker,t,t-end/takeRate,undefined,(end+1)/takeRate);
  // Do not report the difference between torso and camera as a mouse turn.
  const aim=aimAt(t,locked);
  walker.yaw=walker.lastYaw=aim.yaw;
  walker.pitch=walker.lastPitch=aim.pitch;
}

export function recordTake(blocks,Controller=ClassicWalker,runMix=BODY.runMix,runRate=CLASSIC_RUN_RATE){
  const classic=Controller===ClassicWalker,live=classic||Controller===Walker;
  const walker=classic?new Controller(blocks,runRate):new Controller(blocks);
  const steps=[],frames=[];
  const lateral=classic?1:BODY.lateral;
  walker.place(takeStart);
  const camera={position:{set(x,y,z){this.p=[x,y,z];}},rotation:{set(pitch,yaw,roll){Object.assign(this,{pitch,yaw,roll});}}};
  for(let i=0;i<=takeDuration*takeRate;i++){
    const t=i/takeRate;
    drive(walker,t,i?1/takeRate:0,(x,y,z,impact={})=>{
      steps.push({time:t-(impact.age??0),x,y,z,idx:0,wet:inundated(x,y,z),power:impact.power,side:impact.side});
    });
    const aim=live?aimAt(t):walker;
    if(live)walker.apply(camera,1,lateral,aim,runMix);
    else walker.apply(camera,1);
    const {yaw,pitch,roll}=camera.rotation;
    frames.push({p:camera.position.p,base:[walker.x,walker.eyeY,walker.z],yaw,pitch,roll,
      // Keep archived controllers' own camera outputs when measuring a prior version.
      mount:classic?walker.mount():live?{...walker.rig.offset}:null,
      rawYaw:aim.yaw,rawPitch:aim.pitch,speed:walker.speed,effort:walker.rig?.effort??0,air:walker.rig?.air??0});
  }
  return {frames,steps,lateral,runMix,runRate:walker.runRate};
}

// Scrub a cached take without integrating the springs a second time.
function viewAt(frame,lateral,locked,runMix,take){
  if(!frame.mount||(!locked&&lateral===take.lateral&&runMix===take.runMix))return frame;
  const {yaw:rawYaw,pitch:rawPitch}=locked?aimAt(0,true):{yaw:frame.rawYaw,pitch:frame.rawPitch};
  const {x,y,z,yaw,pitch,roll}=mountedPose(...frame.base,rawYaw,rawPitch,frame.mount,1,lateral,runMix);
  return {...frame,p:[x,y,z],rawYaw,rawPitch,yaw,pitch,roll};
}
export function takeAt(take,time,strength=1,lateral=take.lateral,locked=false,runMix=take.runMix){
  const frame=clamp(time,0,takeDuration)*takeRate,i=Math.floor(frame),f=frame-i;
  const a=viewAt(take.frames[i],lateral,locked,runMix,take);
  const b=f?viewAt(take.frames[i+1],lateral,locked,runMix,take):a;
  const mix=(p,q,k=f)=>p+(q-p)*k;
  const get=prop=>mix(a[prop],b[prop]);
  const p=a.p.map((x,j)=>mix(mix(a.base[j],b.base[j]),mix(x,b.p[j]),strength));
  const yaw=mix(get('rawYaw'),get('yaw'),strength);
  const pitch=mix(get('rawPitch'),get('pitch'),strength);
  const look=[p[0]-Math.sin(yaw)*Math.cos(pitch),p[1]+Math.sin(pitch),p[2]-Math.cos(yaw)*Math.cos(pitch)];
  return {p,look,fov:64,roll:get('roll')*strength,idx:0,stop:time<3?0:time<7?8:time<11||locked?3:16,
    effort:get('effort'),air:get('air'),time};
}
