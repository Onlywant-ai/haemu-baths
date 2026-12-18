import { mkdirSync,writeFileSync } from 'node:fs';
import { tourAt,duration,FOOTFALLS } from '../src/engine/tour.mjs';

// Render the same local Web Audio graph as the interactive project, on the tour clock.
export async function soundtrack(page,{seconds=duration,pose=tourAt,steps=FOOTFALLS,output='.work/room.pcm'}={}){
  const path=[];
  for(let i=0;i<seconds*10;i++){
    const {p,look,time=i/10,effort=0,air=0}=pose(i/10);
    path.push([...p,Math.atan2(p[0]-look[0],p[2]-look[2]),time,effort,air]);
  }
  const pcm=await page.evaluate(async ({seconds,path,steps})=>{
    const rate=48000;
    const ctx=new OfflineAudioContext(2,rate*seconds,rate);
    const {createAmbience}=window.study;
    const mix=createAmbience(ctx);
    for(let i=0;i<path.length;i++){
      const [x,y,z,yaw,time,effort,air]=path[i];
      mix.breath?.(effort,air,i*.1);
      mix.room(x,z,i*.1);
      if(i)mix.impacts(path[i-1][4],time,x,y,z,yaw,1,i*.1);
    }
    for(const {wet,time,side,power} of steps)mix.step(wet,time,.78,side,power);
    mix.master.gain.setValueAtTime(0,0);
    mix.master.gain.linearRampToValueAtTime(.817,.47);
    mix.master.gain.setValueAtTime(.817,seconds-.85);
    mix.master.gain.linearRampToValueAtTime(0,seconds);
    const track=await ctx.startRendering();
    const L=track.getChannelData(0),R=track.getChannelData(1);
    const interleaved=new Int16Array(track.length*2);
    for(let i=0;i<track.length;i++) {
      interleaved[i*2]=Math.round(Math.tanh(L[i]*2.31)*32767);
      interleaved[i*2+1]=Math.round(Math.tanh(R[i]*2.31)*32767);
    }
    const bytes=new Uint8Array(interleaved.buffer);
    const parts=[];
    for(let i=0;i<bytes.length;i+=32768)parts.push(String.fromCharCode(...bytes.subarray(i,i+32768)));
    return btoa(parts.join(''));
  },{seconds,path,steps});
  mkdirSync('.work',{recursive:true});
  const bytes=Buffer.from(pcm,'base64');
  if(bytes.length!==seconds*48000*4)throw new Error('Failed to render complete soundtrack');
  writeFileSync(output,bytes);
}
