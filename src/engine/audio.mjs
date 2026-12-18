import {DRIPS,inundated} from '../scene/bedding.mjs';
import {randomSource} from '../scene/mesh.mjs';

// All sound is synthesized locally. The same graph can render the 32 s film offline.
export function createAmbience(ctx,output=ctx.destination,seed=12911) {
  const r=randomSource(seed);
  const master=ctx.createGain();
  master.gain.value=2.16;
  master.connect(output);
  const dry=ctx.createGain(),tail=ctx.createGain();
  const reverb=ctx.createConvolver();
  const rate=ctx.sampleRate;
  const impulse=ctx.createBuffer(2,Math.ceil(rate*2.25),rate);
  for(let j=0;j<2;j++){
    const chan=impulse.getChannelData(j);
    for(let i=0;i<chan.length;i++){
      const t=i/rate;
      chan[i]=t<.032?0:r(-1,1)*Math.exp(-3.16*t);
    }
  }
  reverb.buffer=impulse;
  tail.gain.value=.59;
  dry.connect(master);
  dry.connect(reverb);reverb.connect(tail);tail.connect(master);
  const noise=ctx.createBuffer(1,rate*5,rate);
  const samples=noise.getChannelData(0);
  for(let i=0;i<samples.length;i++)samples[i]=r(-1,1);
  function filter(src,kind,frequency,Q) {
    const f=ctx.createBiquadFilter();f.type=kind;
    f.frequency.value=frequency;f.Q.value=Q;
    src.connect(f);return f;
  }
  function route(src,volume,pan=0){
    const p=ctx.createStereoPanner();p.pan.value=pan;
    const g=ctx.createGain();g.gain.value=volume;
    src.connect(g);g.connect(p);p.connect(dry);
    return g.gain;
  }
  function bed(hz,Q,amp,pan,frequency) {
    const s=ctx.createBufferSource();s.buffer=noise;s.loop=true;
    const n=filter(s,'bandpass',hz,Q);
    const g=route(n,amp,pan);
    const wave=ctx.createOscillator(),depth=ctx.createGain();
    wave.frequency.value=frequency;depth.gain.value=amp*.46;
    wave.connect(depth);depth.connect(g);wave.start();s.start(0,r(0,4.9));
  }
  bed(113,.72,.153,-.43,.083);
  bed(503,1.31,.033,.55,.113);
  bed(2130,1.15,.005,-.11,.167);
  const trickle=ctx.createBufferSource();trickle.buffer=noise;trickle.loop=true;
  const wash=route(filter(trickle,'bandpass',1614,.775),.007,.42);
  trickle.start();
  // Air through the mount is loudest between the two limits of chest travel.
  // Use the same effort and breathing cycle as the camera. No recorded voice.
  const air=ctx.createBufferSource();air.buffer=noise;air.loop=true;
  const wind=route(filter(air,'bandpass',720,.81),0,-.06);
  const edge=route(filter(air,'bandpass',1610,1.42),0,.09);
  air.start(0,1.7);
  function breath(effort=0,rise=0,at=ctx.currentTime){
    const flow=Math.sqrt(Math.max(0,effort*effort-rise*rise));
    wind.setTargetAtTime(.039*flow,at,.058);
    edge.setTargetAtTime(.011*flow*(1+.65*rise),at,.073);
  }
  function ping(t,start,end,amp,release,pan=0) {
    const s=ctx.createOscillator();
    s.frequency.setValueAtTime(start,t);
    s.frequency.exponentialRampToValueAtTime(end,t+Math.min(.036,.4*release));
    const g=route(s,0,pan);
    g.setValueAtTime(0,t);
    g.linearRampToValueAtTime(amp,t+.003);
    g.exponentialRampToValueAtTime(.00002,t+release);
    s.start(t);s.stop(t+release+.01);
  }
  function tick(t,frequency,amp,release,pan) {
    const s=ctx.createBufferSource();s.buffer=noise;
    const g=route(filter(s,'bandpass',frequency,.99),0,pan);
    g.setValueAtTime(0,t);
    g.linearRampToValueAtTime(amp,t+.008);
    g.exponentialRampToValueAtTime(.00002,t+release);
    s.start(t,r(0,3),release+.03);
  }
  function drop(t,pan=r(-.81,.77),amp=.048) {
    const hz=r(831,1820);
    ping(t,hz*.74,hz,amp*.48,.111,pan);
    ping(t+.011,hz*.85,hz*1.45,amp*.117,.128,pan);
    tick(t+.007,3523,amp*.63,.134,pan);
  }
  let side=.17;
  function step(wet,t=ctx.currentTime,volume=1,foot=0,power=1){
    side=foot ? .17*foot : -side;
    volume*=Math.min(1.18,.42+.58*power);
    volume*=r(.86,1.09);
    tick(t,r(92,143),.53*volume,.186,side);
    tick(t+.01,r(357,616),.096*volume,.192,side);
    tick(t+.058,r(1260,1581),.041*volume,.181,side);
    if(wet){
      tick(t+.009,2377,.063*volume,.16,side);
      for(let i=0;i<4;i++)drop(t+r(.011,.153),side,.006*volume);
    }else if(r()<.33){
      tick(t+.071,2584,.022*volume,.145,side);
      tick(t+.095,1849,.036*volume,.092,side);
    }
  }
  function shoreBird(t,frequency,pan){
    for(let i=0;i<3;i++){
      const wave=ctx.createOscillator(),start=t+i*.424;
      wave.type='triangle';
      wave.frequency.setValueAtTime(frequency*.79,start);
      wave.frequency.linearRampToValueAtTime(frequency*(1.23-i*.036),start+.116);
      wave.frequency.exponentialRampToValueAtTime(frequency*.68,start+.37);
      const gain=route(filter(wave,'lowpass',1570,.7),0,pan);
      gain.setValueAtTime(0,start);gain.linearRampToValueAtTime(.0055-i*.0013,start+.12);
      gain.exponentialRampToValueAtTime(.00001,start+.391);
      wave.start(start);wave.stop(start+.42);
    }
  }
  let next=ctx.currentTime+.565,bird=ctx.currentTime+3.15;
  function schedule(end,humidity=0){
    while(bird<end){
      if(humidity<.5)shoreBird(bird,r(736,827),r(-.91,-.48));
      bird+=r(18,29);
    }
    while(next<end) {
      drop(next,r(-.83,.87),r(.013,.033));
      if(r()<.41)drop(next+r(.12,.31),r(-.4,.54),.016);
      next+=r(.874,3.77)-humidity*.49;
    }
  }
  function room(x,z,t=ctx.currentTime){
    const damp=Math.min(1,Math.max(0,(x-10.38)*.38))*Math.min(1,Math.max(0,(-z-1.8)*.44));
    wash.setTargetAtTime(.0035+.039*damp,t,.49);
    tail.gain.setTargetAtTime(.613-.231*damp,t,.34);
    schedule(t+.89,damp);
  }
  // Only schedule a new impact as the animation crosses a drip phase.
  // Seeking, pausing or starting the tour must not replay old splashes.
  function impacts(prev,now,x,y,z,yaw,amount=1,at=ctx.currentTime){
    if(!(now>prev)||now-prev>.26||amount<=0)return;
    for(const [a,,b,floor,period,phase] of DRIPS){
      const age=(now+phase)%period;
      if(age>=now-prev)continue;
      const dx=a-x,dz=b-z;
      const distance=Math.hypot(dx,dz,y-floor);
      if(distance>7.5||!inundated(a,floor,b,amount))continue;
      const pan=(dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,distance);
      const strength=.184*(1-distance/7.5)/(1+.26*distance*distance);
      drop(Math.max(ctx.currentTime,at-age+distance/343),pan,strength);
    }
  }
  function stir(pan){
    const t=ctx.currentTime;
    tick(t,1537,.126,.153,pan);
    drop(t+.011,pan,.082);
    drop(t+.06,pan,.028);
  }
  return {step,room,schedule,impacts,stir,master,breath};
}

export class Sound {
  constructor(){this.enabled=false;}
  async enable(use=true){
    if(use){
      if(!this.ctx){
        this.ctx=new AudioContext();
        this.graph=createAmbience(this.ctx);
      }
      await this.ctx.resume();
    }else if(this.ctx) await this.ctx.suspend();
    this.enabled=use;
  }
  update(camera,t,amount,motion,cut=false){
    const prev=this.time;
    this.time=t;
    if(!this.enabled)return;
    const {x,y,z}=camera.position;
    if(!cut)this.graph.impacts(prev,t,x,y,z,camera.rotation.y,amount);
    if(motion?.effort||this.breathing){
      this.graph.breath(motion?.effort,motion?.air);
      this.breathing=!!motion?.effort;
    }
    if(this.ctx.currentTime>(this.next??-1)){
      this.graph.room(x,z);
      this.next=this.ctx.currentTime+.165;
    }
  }
  stir(pan){if(this.enabled)this.graph.stir(pan);}
  step(wet,hit){if(this.enabled)this.graph.step(wet,undefined,1,hit?.side,hit?.power);}
}
