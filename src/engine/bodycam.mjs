// The rigid pose belongs to the controller. This module only measures accepted
// motion and returns the movement of the mount relative to that pose. SI units.
const pi=Math.PI;
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const follow=(x,y,k,dt)=>x+(y-x)*-Math.expm1(-k*dt);
const ease=x=>(x=clamp(x,0,1),x*x*(3-2*x));
export const angleDelta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
export const BODY={
  walk:2.34,run:4.07,crouch:1.47,
  lateral:0, // Optional 1.2.0 bank, turn lag and fore/aft movement.
  runMix:1,runSide:.018,runLift:.20,runBreath:.70,
  shortStep:.57,walkStep:.91,runStep:1.28,stairStep:.72,
  turnBank:.148,turnLag:.024,stepBank:.038,sway:.033,lift:.026,
  nod:.021,compress:.021,breathTime:1.82
};

// Under-damped rotation of a chest strap. The analytic solution avoids timestep
// dependent spring stiffness, even when pointer packets arrive in bursts.
class Spring{
  constructor(){this.x=0;this.v=0;}
  move(goal,hz,damping,dt){
    const w=2*pi*hz,d=w*damping,wd=w*Math.sqrt(1-damping*damping);
    const a=this.x-goal,c=Math.cos(wd*dt),s=Math.sin(wd*dt)/wd,e=Math.exp(-d*dt);
    this.x=goal+e*(a*c+(this.v+d*a)*s);
    this.v=e*(this.v*c-(d*this.v+w*w*a)*s);
    if(Math.abs(this.x-goal)+Math.abs(this.v)<1e-7){this.x=goal;this.v=0;}
    return this.x;
  }
}

export class Bodycam {
  constructor(){this.reset();}
  reset(){
    this.turn=new Spring();
    this.tilt=new Spring();
    this.gait=.56;
    this.gain=this.pace=this.run=this.grade=this.low=this.sprint=0;
    this.fwd=this.side=this.fast=this.slide=0;
    this.effort=this.breath=this.air=0;
    this.hit=null;
    this.offset={right:0,up:0,forward:0,pitch:0,yaw:0,roll:0};
  }
  // dx/dz are measured AFTER collision. dy is the ground slope, not eye bob.
  // Advance at most 1/120 s per call. Return the crossing inside this interval.
  advance(dt,dx,dz,dy,yaw,dyaw,dpitch,crouch=false,running=false){
    if(!(dt>0))return;
    const distance=Math.hypot(dx,dz),speed=distance/dt;
    const c=Math.cos(yaw),s=Math.sin(yaw);
    const fwd=(-dx*s-dz*c)/dt,side=(dx*c-dz*s)/dt;
    this.fast=follow(this.fast,fwd,23,dt);
    this.fwd=follow(this.fwd,fwd,5.8,dt);
    this.slide=follow(this.slide,side,19,dt);
    this.side=follow(this.side,side,5.9,dt);
    this.pace=follow(this.pace,speed,19,dt);
    const fast=ease((speed-2.45)/1.46);
    this.run=follow(this.run,fast,8,dt);
    // Only an actual sprint can shift weight. The six-shot tour moves a
    // virtual camera at varying speeds but never supplies the sprint input.
    this.sprint=follow(this.sprint,running&&!crouch?fast:0,12,dt);
    if(this.sprint<1e-5)this.sprint=0;
    this.grade=follow(this.grade,ease(Math.abs(dy)/Math.max(.00001,distance)*2.2),16,dt);
    this.low=follow(this.low,+crouch,10,dt);
    this.gain=follow(this.gain,Math.min(1,Math.pow(speed/BODY.walk,.64)),speed>.2?10:13,dt);
    // A bounded load on the strap keeps a fast pan from throwing the aim off.
    this.turn.move(Math.tanh(dyaw/(dt*2.55)),3.35,.704,dt);
    this.tilt.move(Math.tanh(dpitch/(dt*2.18)),4.6,.79,dt);
    if(this.gain<1e-6&&speed<1e-6)this.gain=0;

    const exertion=ease((speed-2.6)/1.23);
    this.effort=follow(this.effort,exertion,exertion>this.effort ? .96 : 1/BODY.breathTime,dt);
    if(this.effort<.002)this.effort=0;
    if(this.effort>0)this.breath+=dt*2*pi*(.31+.56*this.effort);
    else this.breath=0;
    this.air=this.effort*Math.sin(this.breath);

    if(this.hit){
      this.hit.age+=dt;
      if(this.hit.age>.37)this.hit=null;
    }
    if(distance<1e-9)return;
    const walk=ease(this.pace/BODY.walk);
    const normal=BODY.shortStep+(BODY.walkStep-BODY.shortStep)*walk+(BODY.runStep-BODY.walkStep)*this.run;
    const stride=normal+(Math.min(normal,BODY.stairStep)-normal)*this.grade;
    const k=Math.floor(this.gait);
    // Modest, deterministic left/right differences. Vary length at footfalls,
    // never by randomising a frame or the direction of view.
    const length=stride*(1+.024*Math.cos(1.96*k)+.013*Math.sin(2.71*k)-.074*this.low);
    const advance=distance/length;
    this.gait+=advance;
    if(this.gait<k+1)return;
    const age=(this.gait-k-1)/advance*dt;
    const power=(.45+.55*walk+.44*this.run+.23*this.grade)*(.99+.075*Math.sin(2.17*k))*(1-.4*this.low);
    this.hit={age,power,side:k%2?-1:1};
    // Callers may retain the event. Its age must not change after delivery.
    return {...this.hit};
  }
  sample(){
    const out=this.offset;
    const g=(this.gait-1)*pi,leg=2*g,walk=this.gain*(1-.36*this.low);
    const weight=walk*(1+.39*this.run);
    const load=clamp((this.fast-this.fwd)*.6,-1,1);
    const lateral=clamp(this.slide/BODY.walk,-1,1);
    const slip=clamp((this.slide-this.side)*.6,-1,1);
    const turn=this.turn.x,tilt=this.tilt.x;
    const hit=this.hit;
    // Single damped impact. Maximum compression falls about 34 ms after contact.
    const shock=hit?hit.power*Math.exp(-18*hit.age)*Math.sin(30*hit.age):0;
    const twist=hit?shock*hit.side:0;
    const transfer=Math.sin(g+.27);
    const heave=-Math.cos(leg-.46)+.15*Math.sin(2*leg-.25);
    const uneven=.055*weight*Math.sin(g*.73);
    const breath=this.air;
    const swing=Math.tanh(this.turn.v*.13)*ease(Math.abs(this.turn.x)/.28);
    // Counter-rotation between waist and shoulders. The phase of the shorter
    // oscillation drifts only as the accepted stride count advances.
    const shoulder=Math.sin(g-.43+.14*Math.sin(.64*g));
    const recoil=walk*Math.sin(leg+.84+.36*shoulder);
    const reach=walk*(1+.18*this.run);
    out.right=BODY.sway*transfer*walk+.038*turn-.025*slip+.005*twist;
    const landing=BODY.lift*(weight+uneven)*heave-BODY.compress*shock;
    out.up=landing+.015*breath-.008*Math.abs(load);
    // Use A's cosine and its .64 rad foot-contact phase on B's own steps.
    // Store only the difference so a zero mix reproduces the old camera.
    const sprint=ease(this.sprint);
    out.runSide=BODY.runSide*walk*sprint*Math.cos(g+.64);
    out.runLift=sprint*((BODY.runLift-1)*landing+(BODY.runBreath-1)*.015*breath);
    out.forward=-.013*weight*Math.sin(leg+.34)-.034*load-.013*tilt;
    out.yaw=-BODY.turnLag*turn+reach*(.019*Math.cos(g+.17)+.005*Math.sin(leg-.74))+.007*twist+.0024*breath-.006*swing;
    out.pitch=clamp(.0101*heave*weight-BODY.nod*shock+.021*load-.014*tilt+.009*breath-.006*this.run,-.055,.055);
    const bank=BODY.turnBank*turn+.029*swing+BODY.stepBank*reach*shoulder-.032*lateral-.019*slip+
      .023*twist+.010*recoil+.005*breath;
    out.roll=Math.abs(bank)<.105?bank:Math.sign(bank)*(.105+.053*Math.tanh((Math.abs(bank)-.105)/.053));
    // Reach exact rest so a stopped camera can resume static shadow integration.
    for(const k in out)if(Math.abs(out[k])<1e-7)out[k]=0;
    return out;
  }
}

// Apply the local offset once. No component feeds back into the next input.
export function mountedPose(x,y,z,yaw,pitch,mount,strength=1,lateral=BODY.lateral,runMix=BODY.runMix){
  const bank=clamp(lateral,0,1),gain=strength*bank;
  const mix=clamp(runMix,0,1);
  // Lateral-only sprint movement follows the displayed right vector. Suppress
  // it as the optional mount supplies its own sideways motion.
  const side=(mount.runSide??0)*mix*strength*(1-bank);
  const height=y+(mount.up+(mount.runLift??0)*mix)*strength;
  if(!gain){
    if(!side)return {x,y:height,z,yaw,pitch,roll:0};
    return {x:x+side*Math.cos(yaw),y:height,z:z-side*Math.sin(yaw),yaw,pitch,roll:0};
  }
  const s=Math.sin(yaw),c=Math.cos(yaw);
  return {
    x:x+(mount.right*c-mount.forward*s)*gain+side*c,y:height,
    z:z-(mount.right*s+mount.forward*c)*gain-side*s,
    yaw:yaw+mount.yaw*gain,pitch:clamp(pitch+mount.pitch*gain,-1.55,1.55),
    roll:mount.roll*gain
  };
}

export function sight({x,y,z,yaw,pitch},range=5){
  const r=range*Math.cos(pitch);
  return [x-r*Math.sin(yaw),y+range*Math.sin(pitch),z-r*Math.cos(yaw)];
}
